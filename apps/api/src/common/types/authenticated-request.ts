import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  /** Stellar account (G...) taken from a verified JWT. */
  account: string;
  /** SEP-10 challenge id the session was issued for. */
  sessionId?: string;
}
