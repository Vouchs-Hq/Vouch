import { NotFoundException } from '@nestjs/common';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STELLAR_ACCOUNT_RE = /^G[A-Z2-7]{55}$/;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isStellarAccount(value: string): boolean {
  return STELLAR_ACCOUNT_RE.test(value);
}

/** Accepts either the API uuid or the on-chain numeric id for a resource. */
export function isNumericId(value: string): boolean {
  return /^\d{1,20}$/.test(value);
}

export function assertFound<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) {
    throw new NotFoundException(message);
  }
  return value;
}
