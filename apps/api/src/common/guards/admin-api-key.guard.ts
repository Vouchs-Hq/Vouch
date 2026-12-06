import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

/** Protects moderation and indexer operations behind x-admin-key. */
@Injectable()
export class AdminApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = String(request.headers['x-admin-key'] ?? '');
    const expected = this.config.get<string>('adminApiKey') ?? '';

    if (!expected || provided.length !== expected.length) {
      throw new UnauthorizedException('Admin API key is required');
    }
    if (!timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
      throw new UnauthorizedException('Admin API key is invalid');
    }
    return true;
  }
}
