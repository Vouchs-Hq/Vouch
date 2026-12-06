import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { localContentRef, sha256Hex } from '../common/utils/crypto.util';

export interface StoredContent {
  /** sha256 hex of the UTF-8 content. This is the value written on-chain. */
  hash: string;
  /** IPFS CID when a pinning service is configured, else a local reference. */
  cid: string;
  pinned: boolean;
}

/**
 * Review and reply bodies live off-chain; only their hash goes into the
 * contract. When IPFS_API_URL is configured the body is pinned, otherwise it is
 * kept in Postgres and addressed by its sha256 so the flow still works locally.
 */
@Injectable()
export class IpfsService {
  private readonly logger = new Logger(IpfsService.name);
  private readonly apiUrl: string | null;

  constructor(config: ConfigService) {
    this.apiUrl = config.get<string | null>('ipfsApiUrl') ?? null;
  }

  get enabled(): boolean {
    return Boolean(this.apiUrl);
  }

  async store(content: string): Promise<StoredContent> {
    const hash = sha256Hex(content);

    if (!this.apiUrl) {
      return { hash, cid: localContentRef(hash), pinned: false };
    }

    try {
      const form = new FormData();
      form.append('file', new Blob([content], { type: 'text/plain;charset=utf-8' }), `${hash}.txt`);
      const response = await fetch(`${this.apiUrl.replace(/\/$/, '')}/api/v0/add?pin=true&cid-version=1`, {
        method: 'POST',
        body: form,
      });

      if (!response.ok) {
        throw new Error(`IPFS responded ${response.status}`);
      }

      const payload = (await response.json()) as { Hash?: string };
      if (!payload.Hash) {
        throw new Error('IPFS response did not include a CID');
      }

      return { hash, cid: payload.Hash, pinned: true };
    } catch (error) {
      this.logger.warn(`Pinning failed, falling back to local storage: ${(error as Error).message}`);
      return { hash, cid: localContentRef(hash), pinned: false };
    }
  }
}
