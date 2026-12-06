import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate } from '../common/dto/pagination.dto';
import { isNumericId, isUuid } from '../common/utils/identifiers.util';
import { Merchant, Receipt, Review } from '../database/entities';
import { StellarService } from '../stellar/stellar.service';
import type { CreateReceiptDto, ListReceiptsQueryDto } from './dto/receipt.dto';

interface IngestReceiptInput {
  onChainId: string;
  merchantAddress: string;
  buyerAddress: string;
  amount: string;
  orderRef: string | null;
  txHash: string;
  ledger: number | null;
}

@Injectable()
export class ReceiptsService {
  constructor(
    @InjectRepository(Receipt) private readonly receipts: Repository<Receipt>,
    @InjectRepository(Merchant) private readonly merchants: Repository<Merchant>,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    private readonly stellar: StellarService,
  ) {}

  /** Buyer records a payment they just signed through Vouch Checkout. */
  async create(dto: CreateReceiptDto, account: string) {
    return this.toResponse(await this.ingest({ ...dto, buyerAddress: account, orderRef: dto.orderRef ?? null, ledger: dto.ledger ?? null }));
  }

  /** Idempotent write shared by the REST endpoint and the event indexer. */
  async ingest(input: IngestReceiptInput): Promise<Receipt> {
    const existing = await this.receipts.findOne({
      where: [{ txHash: input.txHash }, { onChainId: input.onChainId }],
    });
    if (existing) {
      return existing;
    }

    const merchant = await this.ensureMerchant(input.merchantAddress);

    try {
      return await this.receipts.save(
        this.receipts.create({
          onChainId: input.onChainId,
          merchantId: merchant.id,
          buyerAddress: input.buyerAddress,
          amount: input.amount,
          orderRef: input.orderRef,
          txHash: input.txHash,
          ledger: input.ledger,
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        const duplicate = await this.receipts.findOne({
          where: [{ txHash: input.txHash }, { onChainId: input.onChainId }],
        });
        if (duplicate) {
          return duplicate;
        }
      }
      throw error;
    }
  }

  async findByOnChainId(onChainId: string): Promise<Receipt | null> {
    return this.receipts.findOne({ where: { onChainId } });
  }

  /** Receipt details plus the review it unlocked and optional RPC verification. */
  async findOne(idOrChainId: string, verify = false) {
    const qb = this.receipts.createQueryBuilder('receipt').leftJoinAndSelect('receipt.merchant', 'merchant');

    if (isUuid(idOrChainId)) {
      qb.where('receipt.id = :id', { id: idOrChainId });
    } else if (isNumericId(idOrChainId)) {
      qb.where('receipt.onChainId = :id', { id: idOrChainId });
    } else {
      throw new BadRequestException('Receipt id must be a uuid or an on-chain id');
    }

    const receipt = await qb.getOne();
    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }

    const review = await this.reviews.findOne({ where: { receiptId: receipt.id } });
    const chain = verify ? await this.stellar.getTransaction(receipt.txHash) : null;

    return { ...this.toResponse(receipt, review), chain };
  }

  async list(query: ListReceiptsQueryDto, account: string) {
    const qb = this.receipts
      .createQueryBuilder('receipt')
      .leftJoinAndSelect('receipt.merchant', 'merchant')
      .orderBy('receipt.createdAt', 'DESC');

    if (query.merchantId) {
      const merchant = await this.merchants.findOne({
        where: isUuid(query.merchantId) ? { id: query.merchantId } : { address: query.merchantId },
      });
      if (!merchant) {
        throw new NotFoundException('Merchant not found');
      }
      if (merchant.address !== account) {
        throw new ForbiddenException('You can only list receipts for your own merchant profile');
      }
      qb.where('receipt.merchantId = :merchantId', { merchantId: merchant.id });
    } else {
      qb.where('receipt.buyerAddress = :account', { account });
    }

    qb.skip(query.skip).take(query.limit);
    const [items, total] = await qb.getManyAndCount();

    const reviews = items.length
      ? await this.reviews.find({ where: items.map((item) => ({ receiptId: item.id })) })
      : [];
    const reviewByReceipt = new Map(reviews.map((review) => [review.receiptId, review]));

    return paginate(
      items.map((item) => this.toResponse(item, reviewByReceipt.get(item.id))),
      query.page,
      query.limit,
      total,
    );
  }

  toResponse(receipt: Receipt, review?: Review | null) {
    return {
      id: receipt.id,
      onChainId: receipt.onChainId,
      buyer: receipt.buyerAddress,
      amount: receipt.amount,
      orderRef: receipt.orderRef,
      txHash: receipt.txHash,
      ledger: receipt.ledger,
      paidAt: receipt.createdAt,
      merchant: receipt.merchant
        ? { id: receipt.merchant.id, name: receipt.merchant.name, address: receipt.merchant.address }
        : { id: receipt.merchantId },
      reviewed: Boolean(review),
      review: review
        ? { id: review.id, rating: review.rating, status: review.status, createdAt: review.createdAt }
        : null,
    };
  }

  /**
   * The contract emits `pay` before the merchant profile may be indexed, so a
   * payment can arrive first. Create a placeholder the merchant can claim by
   * updating their profile later.
   */
  private async ensureMerchant(address: string): Promise<Merchant> {
    const existing = await this.merchants.findOne({ where: { address } });
    if (existing) {
      return existing;
    }
    return this.merchants.save(
      this.merchants.create({
        address,
        name: `${address.slice(0, 6)}…${address.slice(-4)}`,
        active: true,
      }),
    );
  }
}
