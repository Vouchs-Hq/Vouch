import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'vouch:isPublic';
/** Marks a route as reachable without a wallet session. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
