import { createHash, createHmac, randomBytes } from 'node:crypto';

/** sha256 hex digest: the `body_hash` / `response_hash` carried on-chain. */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Deterministic bytes32 value used when review text is stored locally instead
 * of on IPFS. Contracts compare the hash, not the CID, so this keeps flows
 * working without a pinning service.
 */
export function localContentRef(hash: string): string {
  return `local:sha256:${hash}`;
}

export function randomSecret(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}

export function signWebhookPayload(secret: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(body, 'utf8').digest('hex')}`;
}
