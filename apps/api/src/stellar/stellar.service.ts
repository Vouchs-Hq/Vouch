import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Account,
  BASE_FEE,
  Keypair,
  Memo,
  Operation,
  Transaction,
  TransactionBuilder,
} from '@stellar/stellar-sdk';
import { randomBytes } from 'node:crypto';

export const CHALLENGE_TTL_SECONDS = 300;

export interface ChallengeResult {
  transaction: string;
  networkPassphrase: string;
  homeDomain: string;
}

export interface VerifiedChallenge {
  account: string;
  txHash: string;
  memo: string;
  maxTime: number;
}

/**
 * SEP-10 wallet authentication on Stellar. The server signs a challenge
 * transaction whose source is the client account; the client signs it back and
 * `verify` proves possession of the account's secret key.
 */
@Injectable()
export class StellarService {
  private readonly logger = new Logger(StellarService.name);
  private readonly keypair: Keypair | null;

  constructor(private readonly config: ConfigService) {
    const secret = this.config.get<string>('auth.serverSigningKey');
    if (secret) {
      try {
        this.keypair = Keypair.fromSecret(secret);
      } catch {
        throw new Error('SEP10_SIGNING_KEY is not a valid Stellar secret key (S...)');
      }
    } else {
      this.keypair = null;
      this.logger.warn('SEP10_SIGNING_KEY is not set; wallet login is disabled until it is configured.');
    }
  }

  get passphrase(): string {
    return this.config.get<string>('stellar.passphrase') ?? '';
  }

  get homeDomain(): string {
    return this.config.get<string>('stellar.homeDomain') ?? 'localhost:4000';
  }

  get network(): string {
    return this.config.get<string>('stellar.network') ?? 'testnet';
  }

  get rpcUrl(): string {
    return this.config.get<string>('stellar.rpcUrl') ?? '';
  }

  get serverAccount(): string | null {
    return this.keypair?.publicKey() ?? null;
  }

  get enabled(): boolean {
    return this.keypair !== null;
  }

  /** Builds and signs a SEP-10 challenge for the given client account. */
  buildChallenge(account: string): ChallengeResult {
    const keypair = this.requireKeypair();
    const now = Math.floor(Date.now() / 1000);
    const nonce = randomBytes(32).toString('hex');
    const memo = randomBytes(8).readBigUInt64BE().toString();

    const transaction = new TransactionBuilder(new Account(account, '0'), {
      fee: String(BASE_FEE),
      networkPassphrase: this.passphrase,
      timebounds: { minTime: now, maxTime: now + CHALLENGE_TTL_SECONDS },
    })
      .addMemo(Memo.id(memo))
      .addOperation(
        Operation.manageData({
          source: keypair.publicKey(),
          name: `${this.homeDomain} auth`,
          value: nonce,
        }),
      )
      .build();

    transaction.sign(keypair);

    return {
      transaction: transaction.toXDR(),
      networkPassphrase: this.passphrase,
      homeDomain: this.homeDomain,
    };
  }

  /**
   * Parses a signed challenge and proves it came from this server and from the
   * wallet that owns the source account. Throws on any mismatch.
   */
  verifyChallenge(transactionXdr: string, expectedAccount?: string): VerifiedChallenge {
    const keypair = this.requireKeypair();

    let parsed: Transaction;
    try {
      const fromXdr = TransactionBuilder.fromXDR(transactionXdr, this.passphrase);
      parsed = fromXdr as Transaction;
    } catch {
      throw new BadRequestException('Challenge is not a valid Stellar transaction envelope');
    }

    if (!(parsed instanceof Transaction)) {
      throw new BadRequestException('Challenge must be a single Stellar transaction, not a fee-bump');
    }

    const account = parsed.source;
    if (expectedAccount && expectedAccount !== account) {
      throw new BadRequestException('Challenge source does not match the requested account');
    }

    if (parsed.memo.type !== 'id') {
      throw new BadRequestException('Challenge is missing its memo id');
    }

    const now = Math.floor(Date.now() / 1000);
    const maxTime = Number(parsed.timeBounds?.maxTime ?? 0);
    if (!maxTime || maxTime < now) {
      throw new BadRequestException('Challenge has expired');
    }

    const hasAuthData = parsed.operations.some(
      (operation) =>
        operation.type === 'manageData' &&
        operation.name === `${this.homeDomain} auth` &&
        Boolean(operation.value) &&
        operation.source === keypair.publicKey(),
    );
    if (!hasAuthData) {
      throw new BadRequestException('Challenge is missing the authentication data entry');
    }

    const hash = parsed.hash();

    if (!this.hasSignature(parsed, hash, keypair.publicKey())) {
      throw new BadRequestException('Challenge was not signed by the Vouch auth server');
    }
    if (!this.hasSignature(parsed, hash, account)) {
      throw new BadRequestException('Challenge was not signed by the wallet account');
    }

    return {
      account,
      txHash: hash.toString('hex'),
      memo: String(parsed.memo.value),
      maxTime,
    };
  }

  /** Verifies a signed transaction hash with the Stellar RPC node. */
  async getTransaction(txHash: string): Promise<{ found: boolean; successful: boolean; ledger: number | null }> {
    const { rpc } = await import('@stellar/stellar-sdk');
    const server = new rpc.Server(this.rpcUrl, { allowHttp: this.rpcUrl.startsWith('http://') });
    try {
      const response = await server.getTransaction(txHash);
      if (response.status === 'NOT_FOUND') {
        return { found: false, successful: false, ledger: null };
      }
      return {
        found: true,
        successful: response.status === 'SUCCESS',
        ledger: response.ledger ?? null,
      };
    } catch (error) {
      this.logger.warn(`RPC lookup failed for ${txHash}: ${(error as Error).message}`);
      return { found: false, successful: false, ledger: null };
    }
  }

  private hasSignature(transaction: Transaction, hash: Buffer, publicKey: string): boolean {
    const keypair = Keypair.fromPublicKey(publicKey);
    const expectedHint = keypair.signatureHint();
    return transaction.signatures.some(
      (signature) => signature.hint().equals(expectedHint) && keypair.verify(hash, signature.signature()),
    );
  }

  private requireKeypair(): Keypair {
    if (!this.keypair) {
      throw new ServiceUnavailableException('Wallet login is not configured on this server');
    }
    return this.keypair;
  }
}
