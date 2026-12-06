import { Networks } from '@stellar/stellar-sdk';

export type StellarNetworkName = 'testnet' | 'mainnet';

const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toOptional = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export default () => {
  const network = (process.env.STELLAR_NETWORK === 'mainnet' ? 'mainnet' : 'testnet') as StellarNetworkName;
  const startLedger = toInt(process.env.INDEXER_START_LEDGER, 0);

  return {
    port: toInt(process.env.PORT, 4000),
    host: process.env.HOST ?? '127.0.0.1',
    corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://vouch:vouch@localhost:5432/vouch',
    stellar: {
      network,
      passphrase: network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET,
      rpcUrl:
        toOptional(process.env.SOROBAN_RPC_URL) ??
        (network === 'mainnet'
          ? 'https://soroban-mainnet.stellar.org'
          : 'https://soroban-testnet.stellar.org'),
      horizonUrl:
        toOptional(process.env.HORIZON_URL) ??
        (network === 'mainnet' ? 'https://horizon.stellar.org' : 'https://horizon-testnet.stellar.org'),
      homeDomain: process.env.SEP10_HOME_DOMAIN ?? 'localhost:4000',
      merchantRegistryId: toOptional(process.env.MERCHANT_REGISTRY_ID),
      checkoutContractId: toOptional(process.env.CHECKOUT_CONTRACT_ID),
      reviewRegistryId: toOptional(process.env.REVIEW_REGISTRY_ID),
      rewardPoolId: toOptional(process.env.REWARD_POOL_ID),
      usdcAsset: toOptional(process.env.USDC_ASSET),
    },
    ipfsApiUrl: toOptional(process.env.IPFS_API_URL),
    auth: {
      serverSigningKey: toOptional(process.env.SEP10_SIGNING_KEY),
      jwtSecret: process.env.JWT_SECRET ?? 'vouch-development-secret-change-me',
      jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    },
    adminApiKey: process.env.ADMIN_API_KEY ?? 'vouch-development-admin-key',
    indexer: {
      enabled: (process.env.INDEXER_ENABLED ?? 'true') !== 'false',
      pollMs: toInt(process.env.INDEXER_POLL_MS, 15_000),
      startLedger: startLedger > 0 ? startLedger : null,
    },
  };
};
