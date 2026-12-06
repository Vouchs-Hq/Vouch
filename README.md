# Soroban Security Scanner
<div align="center">

# ✅ Vouch

**Reviews you can trust, because every one is backed by a real payment.**
Verified reviews for businesses, built on Stellar.

[![Built on Stellar](https://img.shields.io/badge/built%20on-Stellar-000000?logo=stellar)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/contracts-Soroban%20%7C%20Rust-orange)](https://soroban.stellar.org)
[![NestJS](https://img.shields.io/badge/api-NestJS-E0234E?logo=nestjs)](https://nestjs.com)
[![Next.js](https://img.shields.io/badge/web-Next.js-000000?logo=nextdotjs)](https://nextjs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

---

## What is Vouch?

Fake reviews are everywhere. Businesses buy them, competitors post them, and
honest customers can't tell the difference. In many markets, buyers also get
burned by sellers whose glowing online reviews turn out to be fiction.

**Vouch** fixes this at the source. A review can only be written by someone who
actually paid the business, because the review is tied to an on-chain receipt.
Reviews can't be deleted by the business, can't be bought in bulk, and can't be
written without a real purchase. Businesses can reply, and they can fund small
rewards that pay customers for leaving honest reviews, **whatever the rating**.

## Why Stellar?

- **Near-zero fees** make receipts and reviews cheap enough for everyday purchases.
- **USDC** payments create a clear, verifiable record of who paid whom.
- **Soroban** enforces "one purchase, one review" and makes reviews tamper-proof.
- Strong payment culture across emerging markets where trust between buyers and sellers matters most.

## How it works

1. A **merchant** registers a profile in the merchant registry.
2. A **customer** pays through Vouch Checkout (or a payment link). The contract moves the USDC and records a **receipt**.
3. The customer can then **leave one review** per receipt: a rating plus a text hash.
4. The **merchant can respond** publicly, but can never delete or edit the review.
5. If the merchant funded a **reward pool**, the reviewer claims a small reward for the verified review, whatever rating they gave.
6. Anyone can see a merchant's **verified score** and check each review against its receipt.

## Features

- 🧾 **On-chain receipts** created by every checkout payment
- ⭐ **One review per receipt**, with edit history preserved
- 🚫 **No deletion by merchants**, only public replies
- 🎁 **Rating-neutral review rewards** funded by merchants
- 🏪 **Merchant profiles** with verified score and response rate
- 🔎 **SEO-friendly public pages** with rich-result markup
- 🧩 **Embeddable widget** to show verified reviews on any website
- 🛡️ **Spam and abuse moderation queue** that hides but never erases on-chain data
- 🔔 **Webhooks** so merchants get notified of new reviews
- 🔐 **Wallet login** with Freighter, xBull and Albedo (SEP-10)

## Architecture

```mermaid
flowchart LR
    C[Customer] --> W[Next.js Web App]
    M[Merchant] --> W
    W -->|sign tx| FW[Stellar Wallet]
    FW --> RPC[Soroban RPC]
    RPC --> K[(Vouch Contracts - Rust/Soroban)]
    W -->|REST| API[NestJS API]
    API -->|index events| RPC
    API --> DB[(PostgreSQL)]
    API --> IPFS[(IPFS - review text)]
    K --- T[USDC / SEP-41 Token]
    X[Merchant Website] -->|embed| WG[Vouch Widget]
    WG -->|REST| API
```

## Repository layout

This is a monorepo. Contracts use a Cargo workspace, and the JS packages use npm
workspaces.

```
vouch/
├── contracts/                # Rust / Soroban workspace
│   ├── merchant-registry/    # Merchant profiles and running score stats
│   ├── receipt-checkout/     # Payments that create on-chain receipts
│   ├── review-registry/      # Reviews, replies, edit history
│   └── reward-pool/          # Merchant-funded, rating-neutral rewards
├── apps/
│   ├── api/                  # NestJS backend
│   │   └── src/
│   │       ├── auth/         # SEP-10 challenge and sessions
│   │       ├── merchants/    # Profiles, scores, response rate
│   │       ├── reviews/      # Review text, listing, ranking
│   │       ├── receipts/     # Receipt lookups and verification
│   │       ├── indexer/      # Soroban event ingestion
│   │       ├── moderation/   # Spam and abuse queue
│   │       ├── webhooks/     # Merchant notifications
│   │       └── widget/       # Public data for the embeddable widget
│   └── web/                  # Next.js (App Router) frontend
│       └── src/
│           ├── app/          # Routes
│           ├── components/   # ReviewCard, StarRating, ScoreBadge, PayButton
│           └── hooks/        # useWallet, useMerchant, useCheckout
├── packages/
│   ├── shared/               # Shared TypeScript types and contract bindings
│   └── widget/               # Embeddable review widget (script tag)
├── scripts/                  # Deploy and dev scripts
├── docs/                     # Design notes, threat model, review rules
├── docker-compose.yml
├── Cargo.toml                # Cargo workspace
├── package.json              # npm workspaces
└── README.md
```

## Smart contract interface (summary)

```rust
// merchant-registry
fn register(env, merchant, metadata_hash, category);
fn update_profile(env, merchant, metadata_hash);
fn stats(env, merchant) -> MerchantStats;              // count, sum, verified count

// receipt-checkout
fn pay(env, buyer, merchant, amount, order_ref) -> u64; // transfers token, creates receipt
fn get_receipt(env, receipt_id) -> Receipt;

// review-registry
fn submit_review(env, buyer, receipt_id, rating, body_hash) -> u64;  // one per receipt
fn edit_review(env, buyer, review_id, rating, body_hash);            // history preserved
fn respond(env, merchant, review_id, response_hash);                 // merchant only
fn get_review(env, review_id) -> Review;

// reward-pool
fn fund(env, merchant, amount);
fn claim(env, buyer, review_id);                        // rating-neutral reward
```

## API overview

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| POST | `/auth/challenge`, `/auth/verify` | SEP-10 wallet login |
| GET | `/merchants` | Search and browse merchants |
| GET | `/merchants/:id` | Profile, verified score, response rate |
| GET | `/merchants/:id/reviews` | Reviews with receipt proof |
| GET | `/receipts/:id` | Receipt details for verification |
| POST | `/reviews/text` | Store review text, returns the hash to put on-chain |
| GET | `/widget/:merchantId` | Public data for the embeddable widget |
| POST | `/webhooks` | Register a merchant webhook |

Swagger docs are served at `http://localhost:4000/docs`.

## Getting started

**Prerequisites:** Rust (stable) with the `wasm32v1-none` target, [`stellar-cli`](https://developers.stellar.org/docs/tools/cli), Node 20+ and Docker.

```bash
# 1. Clone
git clone https://github.com/vouch-hq/vouch.git && cd vouch

# 2. Build and test contracts
cargo test
stellar contract build

# 3. Deploy to testnet
stellar keys generate deployer --network testnet --fund
./scripts/deploy-testnet.sh

# 4. Install JS dependencies for the whole repo
npm install

# 5. Start the database and API
cp apps/api/.env.example apps/api/.env
docker compose up -d db
npm run db:migrate -w apps/api
npm run dev -w apps/api

# 6. Start the web app
cp apps/web/.env.example apps/web/.env.local
npm run dev -w apps/web
```

The API runs at `http://localhost:4000` and the web app at `http://localhost:3000`.

## Embed the widget

```html
<script src="https://cdn.example.com/vouch-widget.js" async></script>
<div data-vouch-merchant="MERCHANT_ID"></div>
```

## Environment variables

**API (`apps/api/.env`)**

| Variable | Description |
| -------- | ----------- |
| `PORT` | Server port (default `4000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `STELLAR_NETWORK` | `testnet` or `mainnet` |
| `SOROBAN_RPC_URL` | Soroban RPC endpoint |
| `MERCHANT_REGISTRY_ID` | Deployed merchant-registry contract ID |
| `CHECKOUT_CONTRACT_ID` | Deployed receipt-checkout contract ID |
| `REVIEW_REGISTRY_ID` | Deployed review-registry contract ID |
| `IPFS_API_URL` | IPFS node or pinning service URL |
| `SEP10_SIGNING_KEY` | Server key used to sign SEP-10 challenges |
| `JWT_SECRET` | Secret for session tokens |

**Web (`apps/web/.env.local`)**

| Variable | Description |
| -------- | ----------- |
| `NEXT_PUBLIC_API_URL` | Base URL of the API |
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` or `mainnet` |
| `NEXT_PUBLIC_SOROBAN_RPC_URL` | Soroban RPC endpoint |
| `NEXT_PUBLIC_CHECKOUT_CONTRACT_ID` | Deployed receipt-checkout contract ID |

## Useful commands

| Command | Description |
| ------- | ----------- |
| `cargo test` | Run all contract tests |
| `stellar contract build` | Build contracts to WASM |
| `npm run dev -w apps/api` | Start the API in watch mode |
| `npm run dev -w apps/web` | Start the web app |
| `npm run build -w packages/widget` | Build the embeddable widget |
| `npm test --workspaces` | Run JS tests |
| `npm run lint --workspaces` | Lint all JS packages |

## Roadmap

- [ ] Merchant registry and receipt checkout
- [ ] Review registry with one review per receipt
- [ ] Reward pool with rating-neutral payouts
- [ ] NestJS indexer and review text storage
- [ ] Next.js merchant pages and checkout flow
- [ ] Merchant dashboard with replies and reward funding
- [ ] Embeddable widget
- [ ] Merchant-signed receipts for payments made outside Vouch Checkout
- [ ] Spam and abuse moderation queue
- [ ] Mobile-friendly payment links and QR checkout

## Contributing

Vouch is built for the community. Contributions across the stack are welcome:

- **Contracts:** tests for one-review-per-receipt, reward edge cases and edit history
- **API:** indexer improvements, moderation tooling, webhooks and widget data
- **Web:** merchant pages, checkout flow, accessibility and mobile layouts
- **Widget:** the embeddable script, theming and framework wrappers
- **Docs and testing:** guides, integration tests and CI improvements

Look for the [`good first issue`](../../labels/good%20first%20issue) label, read
[CONTRIBUTING.md](CONTRIBUTING.md), and join the conversation in
[GitHub Discussions](../../discussions).

## Security

The contracts are **unaudited** and for testnet use only. Please report
vulnerabilities privately via [SECURITY.md](SECURITY.md). Never commit `.env`
files or signing keys.

## License

Released under the [MIT License](LICENSE).

<div align="center">
<sub>Every review earned. Every receipt real. ✅</sub>
</div>
**Deterministic, evidence-based security analysis for Stellar Soroban smart contracts and Soroban-related Rust projects.**

**Reviews you can trust, because every one is backed by a real payment.**
Verified reviews for businesses, built on Stellar.

[![Built on Stellar](https://img.shields.io/badge/built%20on-Stellar-000000?logo=stellar)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/contracts-Soroban%20%7C%20Rust-orange)](https://soroban.stellar.org)
[![NestJS](https://img.shields.io/badge/api-NestJS-E0234E?logo=nestjs)](https://nestjs.com)
[![Next.js](https://img.shields.io/badge/web-Next.js-000000?logo=nextdotjs)](https://nextjs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

---

## What is Vouch?

Fake reviews are everywhere. Businesses buy them, competitors post them, and
honest customers can't tell the difference. In many markets, buyers also get
burned by sellers whose glowing online reviews turn out to be fiction.

**Vouch** fixes this at the source. A review can only be written by someone who
actually paid the business, because the review is tied to an on-chain receipt.
Reviews can't be deleted by the business, can't be bought in bulk, and can't be
written without a real purchase. Businesses can reply, and they can fund small
rewards that pay customers for leaving honest reviews, **whatever the rating**.

## Why Stellar?

- **Near-zero fees** make receipts and reviews cheap enough for everyday purchases.
- **USDC** payments create a clear, verifiable record of who paid whom.
- **Soroban** enforces "one purchase, one review" and makes reviews tamper-proof.
- Strong payment culture across emerging markets where trust between buyers and sellers matters most.

## How it works

1. A **merchant** registers a profile in the merchant registry.
2. A **customer** pays through Vouch Checkout (or a payment link). The contract moves the USDC and records a **receipt**.
3. The customer can then **leave one review** per receipt: a rating plus a text hash.
4. The **merchant can respond** publicly, but can never delete or edit the review.
5. If the merchant funded a **reward pool**, the reviewer claims a small reward for the verified review, whatever rating they gave.
6. Anyone can see a merchant's **verified score** and check each review against its receipt.

## Features

- 🧾 **On-chain receipts** created by every checkout payment
- ⭐ **One review per receipt**, with edit history preserved
- 🚫 **No deletion by merchants**, only public replies
- 🎁 **Rating-neutral review rewards** funded by merchants
- 🏪 **Merchant profiles** with verified score and response rate
- 🔎 **SEO-friendly public pages** with rich-result markup
- 🧩 **Embeddable widget** to show verified reviews on any website
- 🛡️ **Spam and abuse moderation queue** that hides but never erases on-chain data
- 🔔 **Webhooks** so merchants get notified of new reviews
- 🔐 **Wallet login** with Freighter, xBull and Albedo (SEP-10)

## Architecture

```mermaid
flowchart LR
    C[Customer] --> W[Next.js Web App]
    M[Merchant] --> W
    W -->|sign tx| FW[Stellar Wallet]
    FW --> RPC[Soroban RPC]
    RPC --> K[(Vouch Contracts - Rust/Soroban)]
    W -->|REST| API[NestJS API]
    API -->|index events| RPC
    API --> DB[(PostgreSQL)]
    API --> IPFS[(IPFS - review text)]
    K --- T[USDC / SEP-41 Token]
    X[Merchant Website] -->|embed| WG[Vouch Widget]
    WG -->|REST| API
```

## Repository layout

This is a monorepo. Contracts use a Cargo workspace, and the JS packages use npm
workspaces.

```
vouch/
├── contracts/                # Rust / Soroban workspace
│   ├── merchant-registry/    # Merchant profiles and running score stats
│   ├── receipt-checkout/     # Payments that create on-chain receipts
│   ├── review-registry/      # Reviews, replies, edit history
│   └── reward-pool/          # Merchant-funded, rating-neutral rewards
├── apps/
│   ├── api/                  # NestJS backend
│   │   └── src/
│   │       ├── auth/         # SEP-10 challenge and sessions
│   │       ├── merchants/    # Profiles, scores, response rate
│   │       ├── reviews/      # Review text, listing, ranking
│   │       ├── receipts/     # Receipt lookups and verification
│   │       ├── indexer/      # Soroban event ingestion
│   │       ├── moderation/   # Spam and abuse queue
│   │       ├── webhooks/     # Merchant notifications
│   │       └── widget/       # Public data for the embeddable widget
│   └── web/                  # Next.js (App Router) frontend
│       └── src/
│           ├── app/          # Routes
│           ├── components/   # ReviewCard, StarRating, ScoreBadge, PayButton
│           └── hooks/        # useWallet, useMerchant, useCheckout
├── packages/
│   ├── shared/               # Shared TypeScript types and contract bindings
│   └── widget/               # Embeddable review widget (script tag)
├── scripts/                  # Deploy and dev scripts
├── docs/                     # Design notes, threat model, review rules
├── docker-compose.yml
├── Cargo.toml                # Cargo workspace
├── package.json              # npm workspaces
└── README.md
```

## Smart contract interface (summary)

```rust
// merchant-registry
fn register(env, merchant, metadata_hash, category);
fn update_profile(env, merchant, metadata_hash);
fn stats(env, merchant) -> MerchantStats;              // count, sum, verified count

// receipt-checkout
fn pay(env, buyer, merchant, amount, order_ref) -> u64; // transfers token, creates receipt
fn get_receipt(env, receipt_id) -> Receipt;

// review-registry
fn submit_review(env, buyer, receipt_id, rating, body_hash) -> u64;  // one per receipt
fn edit_review(env, buyer, review_id, rating, body_hash);            // history preserved
fn respond(env, merchant, review_id, response_hash);                 // merchant only
fn get_review(env, review_id) -> Review;

// reward-pool
fn fund(env, merchant, amount);
fn claim(env, buyer, review_id);                        // rating-neutral reward
```

## API overview

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| POST | `/auth/challenge`, `/auth/verify` | SEP-10 wallet login |
| GET | `/merchants` | Search and browse merchants |
| GET | `/merchants/:id` | Profile, verified score, response rate |
| GET | `/merchants/:id/reviews` | Reviews with receipt proof |
| GET | `/receipts/:id` | Receipt details for verification |
| POST | `/reviews/text` | Store review text, returns the hash to put on-chain |
| GET | `/widget/:merchantId` | Public data for the embeddable widget |
| POST | `/webhooks` | Register a merchant webhook |
| GET | `/auth/config`, `/auth/me` | Wallet setup values and the signed-in account |
| POST | `/merchants`, `PATCH /merchants/:id` | Create or update your profile after on-chain registration |
| POST | `/receipts`, `GET /receipts` | Record a checkout payment, list your receipts |
| GET | `/receipts/:id?verify=true` | Receipt proof, optionally confirmed against Soroban RPC |
| POST | `/reviews` | Record a review the buyer signed on-chain (one per receipt) |
| GET | `/reviews/:id`, `/reviews/:id/history` | One review with receipt proof, and its edit history |
| PATCH | `/reviews/:id` | Record a buyer edit, previous state kept as a revision |
| POST | `/reviews/:id/replies` | Record a merchant reply |
| POST | `/reviews/:id/report` | Flag a review for the moderation queue |
| POST | `/reviews/:id/reward-claims` | Record a rating-neutral reward claim |
| GET/PATCH/DELETE | `/webhooks/:id`, `/webhooks/:id/deliveries`, `/webhooks/:id/test` | Manage endpoints, inspect deliveries, send a test |
| GET | `/moderation/queue`, `/moderation/reviews` | Moderation queue and hidden reviews (`x-admin-key`) |
| PATCH | `/moderation/flags/:id`, `/moderation/reviews/:id` | Hide or restore a review (`x-admin-key`) |
| GET | `/moderation/rules` | Public review rules |
| GET/POST | `/indexer/status`, `/indexer/sync` | Indexer progress and a manual sync pass (`x-admin-key`) |
| GET | `/health` | Liveness, database and indexer status |

Swagger docs are served at `http://localhost:4000/docs`. Endpoints marked
`x-admin-key` take the key from `ADMIN_API_KEY`; everything else either is
public or takes a SEP-10 session token (`Authorization: Bearer …`).

## Getting started

**Prerequisites:** Rust (stable) with the `wasm32v1-none` target, [`stellar-cli`](https://developers.stellar.org/docs/tools/cli), Node 20+ and Docker.

```bash
# 1. Clone
git clone https://github.com/vouch-hq/vouch.git && cd vouch

# 2. Build and test contracts
cargo test
stellar contract build

# 3. Deploy to testnet
stellar keys generate deployer --network testnet --fund
./scripts/deploy-testnet.sh

# 4. Install JS dependencies for the whole repo
npm install

# 5. Start the database and API
cp apps/api/.env.example apps/api/.env
docker compose up -d db
npm run db:migrate -w apps/api
npm run dev -w apps/api

# 6. Start the web app
cp apps/web/.env.example apps/web/.env.local
npm run dev -w apps/web
```

The API runs at `http://localhost:4000` and the web app at `http://localhost:3000`.

## Embed the widget

```html
<script src="https://cdn.example.com/vouch-widget.js" async></script>
<div data-vouch-merchant="MERCHANT_ID"></div>
```

## Environment variables

**API (`apps/api/.env`)**

| Variable | Description |
| -------- | ----------- |
| `PORT` | Server port (default `4000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `STELLAR_NETWORK` | `testnet` or `mainnet` |
| `SOROBAN_RPC_URL` | Soroban RPC endpoint |
| `MERCHANT_REGISTRY_ID` | Deployed merchant-registry contract ID |
| `CHECKOUT_CONTRACT_ID` | Deployed receipt-checkout contract ID |
| `REVIEW_REGISTRY_ID` | Deployed review-registry contract ID |
| `IPFS_API_URL` | IPFS node or pinning service URL |
| `SEP10_SIGNING_KEY` | Server key used to sign SEP-10 challenges |
| `JWT_SECRET` | Secret for session tokens |

**Web (`apps/web/.env.local`)**

| Variable | Description |
| -------- | ----------- |
| `NEXT_PUBLIC_API_URL` | Base URL of the API |
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` or `mainnet` |
| `NEXT_PUBLIC_SOROBAN_RPC_URL` | Soroban RPC endpoint |
| `NEXT_PUBLIC_CHECKOUT_CONTRACT_ID` | Deployed receipt-checkout contract ID |

## Useful commands

| Command | Description |
| ------- | ----------- |
| `cargo test` | Run all contract tests |
| `stellar contract build` | Build contracts to WASM |
| `npm run dev -w apps/api` | Start the API in watch mode |
| `npm run dev -w apps/web` | Start the web app |
| `npm run build -w packages/widget` | Build the embeddable widget |
| `npm test --workspaces` | Run JS tests |
| `npm run lint --workspaces` | Lint all JS packages |

## Roadmap

- [ ] Merchant registry and receipt checkout
- [ ] Review registry with one review per receipt
- [ ] Reward pool with rating-neutral payouts
- [ ] NestJS indexer and review text storage
- [ ] Next.js merchant pages and checkout flow
- [ ] Merchant dashboard with replies and reward funding
- [ ] Embeddable widget
- [ ] Merchant-signed receipts for payments made outside Vouch Checkout
- [ ] Spam and abuse moderation queue
- [ ] Mobile-friendly payment links and QR checkout

## Contributing

Vouch is built for the community. Contributions across the stack are welcome:

- **Contracts:** tests for one-review-per-receipt, reward edge cases and edit history
- **API:** indexer improvements, moderation tooling, webhooks and widget data
- **Web:** merchant pages, checkout flow, accessibility and mobile layouts
- **Widget:** the embeddable script, theming and framework wrappers
- **Docs and testing:** guides, integration tests and CI improvements

Look for the [`good first issue`](../../labels/good%20first%20issue) label, read
[CONTRIBUTING.md](CONTRIBUTING.md), and join the conversation in
[GitHub Discussions](../../discussions).

## Security

The contracts are **unaudited** and for testnet use only. Please report
vulnerabilities privately via [SECURITY.md](SECURITY.md). Never commit `.env`
files or signing keys.

## License

Released under the [MIT License](LICENSE).

<div align="center">
<sub>Every review earned. Every receipt real. ✅</sub>
</div>
