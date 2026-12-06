import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { rpc, scValToNative, xdr } from '@stellar/stellar-sdk';

export interface IndexedEvent {
  contractId: string;
  ledger: number;
  txHash: string;
  kind: string;
  topics: unknown[];
  value: unknown;
  pagingToken: string;
}

/**
 * Thin, read-only wrapper over Soroban RPC. The API never signs contract calls:
 * customers and merchants sign in their own wallets, and this service only
 * reads events and transaction results.
 */
@Injectable()
export class SorobanService {
  private readonly logger = new Logger(SorobanService.name);
  private readonly server: rpc.Server;

  constructor(private readonly config: ConfigService) {
    const url = this.config.get<string>('stellar.rpcUrl') ?? '';
    this.server = new rpc.Server(url, { allowHttp: url.startsWith('http://') });
  }

  contractIds(): string[] {
    return [
      this.config.get<string | null>('stellar.merchantRegistryId'),
      this.config.get<string | null>('stellar.checkoutContractId'),
      this.config.get<string | null>('stellar.reviewRegistryId'),
      this.config.get<string | null>('stellar.rewardPoolId'),
    ].filter((id): id is string => Boolean(id));
  }

  async latestLedger(): Promise<number> {
    const { sequence } = await this.server.getLatestLedger();
    return sequence;
  }

  async isReachable(): Promise<boolean> {
    try {
      await this.latestLedger();
      return true;
    } catch (error) {
      this.logger.warn(`Soroban RPC unreachable: ${(error as Error).message}`);
      return false;
    }
  }

  /**
   * Pulls contract events from `startLedger` onwards. Returns an empty page
   * rather than throwing when RPC is unavailable so the API stays up.
   */
  async getEvents(contractIds: string[], startLedger: number, limit = 200): Promise<{ events: IndexedEvent[]; latestLedger: number }> {
    if (contractIds.length === 0) {
      return { events: [], latestLedger: 0 };
    }

    try {
      const page = await this.server.getEvents({
        startLedger,
        filters: [{ type: 'contract', contractIds }],
        limit,
      });

      const events = page.events.map((event) => this.decodeEvent(event));
      return { events, latestLedger: page.latestLedger };
    } catch (error) {
      this.logger.warn(`Event fetch failed: ${(error as Error).message}`);
      return { events: [], latestLedger: 0 };
    }
  }

  private decodeEvent(event: rpc.Api.EventResponse): IndexedEvent {
    const topics = event.topic.map((topic) => this.toNative(topic));
    const kind = typeof topics[0] === 'string' ? topics[0] : 'unknown';
    return {
      contractId: typeof event.contractId === 'string' ? event.contractId : (event.contractId?.contractId() ?? ''),
      ledger: event.ledger,
      txHash: event.txHash,
      kind,
      topics,
      value: this.toNative((event as unknown as { value: xdr.ScVal }).value),
      pagingToken: event.pagingToken,
    };
  }

  private toNative(value: xdr.ScVal | undefined): unknown {
    if (!value) {
      return null;
    }
    try {
      return scValToNative(value);
    } catch {
      return null;
    }
  }
}
