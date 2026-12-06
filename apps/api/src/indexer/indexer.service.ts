import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IndexerCursor } from '../database/entities';
import { MerchantsService } from '../merchants/merchants.service';
import { ReceiptsService } from '../receipts/receipts.service';
import { ReviewsService } from '../reviews/reviews.service';
import { SorobanService, type IndexedEvent } from '../stellar/soroban.service';

export interface IndexerRunResult {
  startedAt: string;
  finishedAt: string;
  contracts: number;
  processed: number;
  ignored: number;
  errors: string[];
  latestLedger: number | null;
}

type Payload = Record<string, unknown>;

@Injectable()
export class IndexerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IndexerService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private lastRunAt: string | null = null;
  private lastError: string | null = null;
  private lastResult: IndexerRunResult | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly soroban: SorobanService,
    private readonly merchants: MerchantsService,
    private readonly receipts: ReceiptsService,
    private readonly reviews: ReviewsService,
    @InjectRepository(IndexerCursor) private readonly cursors: Repository<IndexerCursor>,
  ) {}

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log('Indexer disabled (INDEXER_ENABLED=false)');
      return;
    }
    if (this.contractIds.length === 0) {
      this.logger.warn('Indexer enabled but no contract ids are configured; set MERCHANT_REGISTRY_ID, CHECKOUT_CONTRACT_ID, REVIEW_REGISTRY_ID or REWARD_POOL_ID');
      return;
    }

    const pollMs = this.config.get<number>('indexer.pollMs') ?? 15_000;
    this.timer = setInterval(() => void this.runOnce().catch((error: Error) => this.recordError(error)), pollMs);
    this.timer.unref();
    void this.runOnce().catch((error: Error) => this.recordError(error));
    this.logger.log(`Indexer polling ${this.contractIds.length} contract(s) every ${pollMs}ms`);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  get enabled(): boolean {
    return this.config.get<boolean>('indexer.enabled') ?? true;
  }

  get contractIds(): string[] {
    return this.soroban.contractIds();
  }

  status() {
    return {
      enabled: this.enabled,
      configured: this.contractIds.length > 0,
      contracts: this.contractIds,
      pollMs: this.config.get<number>('indexer.pollMs'),
      running: this.running,
      lastRunAt: this.lastRunAt,
      lastError: this.lastError,
      lastResult: this.lastResult,
    };
  }

  /** Pulls new contract events. Safe to call on demand from the admin endpoint. */
  async runOnce(): Promise<IndexerRunResult> {
    if (this.running) {
      return (
        this.lastResult ?? {
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
          contracts: 0,
          processed: 0,
          ignored: 0,
          errors: ['A sync is already running'],
          latestLedger: null,
        }
      );
    }

    if (this.contractIds.length === 0) {
      return {
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        contracts: 0,
        processed: 0,
        ignored: 0,
        errors: ['No contract ids configured'],
        latestLedger: null,
      };
    }

    this.running = true;
    const startedAt = new Date().toISOString();
    const errors: string[] = [];
    let processed = 0;
    let ignored = 0;
    let latestLedger: number | null = null;

    try {
      const configuredStart = this.config.get<number | null>('indexer.startLedger');
      const head = await this.soroban.latestLedger();
      latestLedger = head;

      for (const contractId of this.contractIds) {
        const cursor = await this.cursors.findOne({ where: { contractId } });
        const startLedger = cursor?.lastLedger ?? configuredStart ?? Math.max(head - 10, 1);

        const { events, latestLedger: pageHead } = await this.soroban.getEvents([contractId], startLedger);
        if (pageHead) {
          latestLedger = pageHead;
        }

        for (const event of events) {
          try {
            const handled = await this.processEvent(event);
            if (handled) {
              processed += 1;
            } else {
              ignored += 1;
            }
          } catch (error) {
            errors.push(`${event.kind}@${event.txHash}: ${(error as Error).message}`);
            this.logger.warn(`Failed to index ${event.kind} from ${event.txHash}: ${(error as Error).message}`);
          }
        }

        const nextLedger = Math.max(startLedger, ...events.map((event) => event.ledger), pageHead || startLedger);
        await this.cursors.save(this.cursors.create({ contractId, lastLedger: nextLedger }));
      }

      this.lastError = errors[0] ?? null;
      return {
        startedAt,
        finishedAt: new Date().toISOString(),
        contracts: this.contractIds.length,
        processed,
        ignored,
        errors,
        latestLedger,
      };
    } catch (error) {
      this.recordError(error as Error);
      throw error;
    } finally {
      this.running = false;
    }
  }

  private async processEvent(event: IndexedEvent): Promise<boolean> {
    const kind = event.kind.toLowerCase();
    const payload = this.payloadOf(event);

    if (this.isMerchantRegistration(kind)) {
      const address = this.text(payload, ['merchant', 'address', 'merchant_address']);
      if (!address) {
        return false;
      }
      await this.merchants.upsertFromChain({
        address,
        metadataHash: this.text(payload, ['metadata_hash', 'metadataHash', 'metadata']) ?? null,
        category: this.text(payload, ['category']) ?? null,
      });
      return true;
    }

    if (this.isPayment(kind)) {
      const merchant = this.text(payload, ['merchant', 'merchant_address', 'seller']);
      const buyer = this.text(payload, ['buyer', 'customer', 'payer']);
      const onChainId = this.text(payload, ['receipt_id', 'receiptId', 'receipt', 'id']);
      if (!merchant || !buyer || !onChainId) {
        return false;
      }
      await this.receipts.ingest({
        onChainId,
        merchantAddress: merchant,
        buyerAddress: buyer,
        amount: this.text(payload, ['amount']) ?? '0',
        orderRef: this.text(payload, ['order_ref', 'orderRef', 'order']) ?? null,
        txHash: event.txHash,
        ledger: event.ledger,
      });
      return true;
    }

    if (this.isReviewSubmission(kind)) {
      const buyer = this.text(payload, ['buyer', 'reviewer', 'author']);
      const receiptOnChainId = this.text(payload, ['receipt_id', 'receiptId', 'receipt']);
      const rating = this.number(payload, ['rating']);
      const bodyHash = this.text(payload, ['body_hash', 'bodyHash', 'hash']);
      if (!buyer || !receiptOnChainId || !rating || !bodyHash) {
        return false;
      }

      const receipt = await this.receipts.findByOnChainId(receiptOnChainId);
      if (!receipt) {
        this.logger.warn(`Review for unknown receipt ${receiptOnChainId}; will retry on next sync`);
        return false;
      }

      await this.reviews.ingestReview({
        onChainId: this.text(payload, ['review_id', 'reviewId', 'id']) ?? null,
        receipt,
        buyerAddress: buyer,
        rating,
        bodyHash,
        textCid: this.text(payload, ['text_cid', 'cid']) ?? null,
        txHash: event.txHash,
        ledger: event.ledger,
      });
      return true;
    }

    if (this.isReviewEdit(kind)) {
      const reviewOnChainId = this.text(payload, ['review_id', 'reviewId', 'review']);
      const rating = this.number(payload, ['rating']);
      const bodyHash = this.text(payload, ['body_hash', 'bodyHash', 'hash']);
      if (!reviewOnChainId || !rating || !bodyHash) {
        return false;
      }
      await this.reviews.ingestRevisionFromChain({
        reviewOnChainId,
        txHash: event.txHash,
        rating,
        bodyHash,
        textCid: this.text(payload, ['text_cid', 'cid']) ?? null,
      });
      return true;
    }

    if (this.isReply(kind)) {
      const reviewOnChainId = this.text(payload, ['review_id', 'reviewId', 'review']);
      const merchant = this.text(payload, ['merchant', 'merchant_address']);
      const responseHash = this.text(payload, ['response_hash', 'responseHash', 'hash']);
      if (!reviewOnChainId || !merchant || !responseHash) {
        return false;
      }
      await this.reviews.ingestReplyFromChain({
        reviewOnChainId,
        merchantAddress: merchant,
        responseHash,
        txHash: event.txHash,
      });
      return true;
    }

    if (this.isRewardClaim(kind)) {
      const reviewOnChainId = this.text(payload, ['review_id', 'reviewId', 'review']);
      const buyer = this.text(payload, ['buyer', 'reviewer', 'recipient']);
      if (!reviewOnChainId || !buyer) {
        return false;
      }
      await this.reviews.recordClaimFromChain({
        reviewOnChainId,
        buyerAddress: buyer,
        amount: this.text(payload, ['amount', 'reward']) ?? '0',
        txHash: event.txHash,
      });
      return true;
    }

    return false;
  }

  private payloadOf(event: IndexedEvent): Payload {
    if (event.value && typeof event.value === 'object' && !Array.isArray(event.value)) {
      return event.value as Payload;
    }
    // Contracts that publish tuples: fall back to the topic symbols after the name.
    return {};
  }

  private text(payload: Payload, keys: string[]): string | null {
    for (const key of keys) {
      const value = payload[key];
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
      if (typeof value === 'bigint' || typeof value === 'number') {
        return String(value);
      }
    }
    return null;
  }

  private number(payload: Payload, keys: string[]): number | null {
    const raw = this.text(payload, keys);
    if (raw === null) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private isMerchantRegistration(kind: string): boolean {
    return ['register', 'merchant_registered', 'register_merchant', 'profile_updated', 'update_profile'].includes(kind);
  }

  private isPayment(kind: string): boolean {
    return ['pay', 'payment', 'checkout', 'receipt_created', 'payment_received'].includes(kind);
  }

  private isReviewSubmission(kind: string): boolean {
    return ['review', 'submit_review', 'review_submitted', 'review_created'].includes(kind);
  }

  private isReviewEdit(kind: string): boolean {
    return ['edit_review', 'review_edited', 'review_updated', 'edit'].includes(kind);
  }

  private isReply(kind: string): boolean {
    return ['respond', 'reply', 'review_replied', 'merchant_response'].includes(kind);
  }

  private isRewardClaim(kind: string): boolean {
    return ['claim', 'reward_claimed', 'claim_reward'].includes(kind);
  }

  private recordError(error: Error): void {
    this.lastError = error.message;
    this.logger.error(`Indexer sync failed: ${error.message}`);
  }
}
