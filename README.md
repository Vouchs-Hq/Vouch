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

[![CI](https://github.com/AyinkxLab/soroban-security-scanner/actions/workflows/ci.yml/badge.svg)](https://github.com/AyinkxLab/soroban-security-scanner/actions/workflows/ci.yml)
[![Examples](https://github.com/AyinkxLab/soroban-security-scanner/actions/workflows/examples.yml/badge.svg)](https://github.com/AyinkxLab/soroban-security-scanner/actions/workflows/examples.yml)
[![Security Scan](https://github.com/AyinkxLab/soroban-security-scanner/actions/workflows/security-scan.yml/badge.svg)](https://github.com/AyinkxLab/soroban-security-scanner/actions/workflows/security-scan.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Rust](https://img.shields.io/badge/rust-stable-orange.svg)](https://www.rust-lang.org/)
[![Status: early development](https://img.shields.io/badge/status-early%20development-yellow.svg)](docs/PROJECT_STATUS.md)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

`soroban-scan` statically analyzes Soroban/Rust source code and reports security
findings with stable rule identifiers, severity and confidence ratings, precise
source locations, evidence, and remediation guidance.

The core scanner is **deterministic** and **AI-independent**. It never executes,
deploys, signs, or mutates the code it analyzes.

> **Project status:** early development. See [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md)
> for an honest, continuously updated description of what exists today.

---

## Why

Soroban smart contracts handle real value, and security review is still largely
manual and ad hoc. Generic Rust linters (`clippy`) do not understand Soroban
semantics, and general-purpose static analyzers do not model Soroban's
authorization, storage, and resource model.

`soroban-scan` fills that gap with focused, Soroban-aware detectors, a
deterministic rule engine, and CI-friendly machine-readable output (JSON, SARIF).

## Quickstart

```bash
git clone https://github.com/StellarFoundry/soroban-security-scanner
cd soroban-security-scanner
cargo build --release
./target/release/soroban-scan scan ./examples/vulnerable-contract --fail-on none
```

Requires a stable Rust toolchain. See [Getting Started](docs/getting-started.md)
for installation, machine-readable output, and CI usage. To run the scanner
without a local toolchain, build the opt-in [Docker image](docs/docker.md).

## What it detects

Thirty-nine Soroban-aware detectors ship today (from `SS-001` through `SS-044`).
Severity and confidence are independent and always reported honestly.

| Rule | Title | Severity | Confidence | Category |
| ---- | ----- | -------- | ---------- | -------- |
| [SS-001](docs/rules/detectors/SS-001.md) | State-changing entry point without caller authorization | high | medium | authorization |
| [SS-002](docs/rules/detectors/SS-002.md) | Cross-contract call without caller authorization | high | low | cross-contract |
| [SS-003](docs/rules/detectors/SS-003.md) | Unbounded storage iteration in an entry point | medium | low | resource-usage |
| [SS-004](docs/rules/detectors/SS-004.md) | Panic-prone construct in a contract entry point | low | medium | error-handling |
| [SS-005](docs/rules/detectors/SS-005.md) | Unsafe code in a Soroban contract | medium | high | unsafe |
| [SS-006](docs/rules/detectors/SS-006.md) | Persistent storage write without TTL management | low | low | storage |
| [SS-007](docs/rules/detectors/SS-007.md) | Hardcoded Stellar account or contract address | medium | low | configuration |
| [SS-008](docs/rules/detectors/SS-008.md) | Unchecked arithmetic in a contract entry point | medium | low | arithmetic |
| [SS-009](docs/rules/detectors/SS-009.md) | Insecure randomness derived from ledger state | medium | low | arithmetic |
| [SS-010](docs/rules/detectors/SS-010.md) | Privileged state change without an event | low | low | events |
| [SS-011](docs/rules/detectors/SS-011.md) | Initialization entry point without a re-initialization guard | high | low | access-control |
| [SS-012](docs/rules/detectors/SS-012.md) | Unbounded collection growth in an entry point | medium | low | resource-usage |
| [SS-013](docs/rules/detectors/SS-013.md) | Cross-contract call before state update | high | low | cross-contract |
| [SS-014](docs/rules/detectors/SS-014.md) | Token transfer amount without validation | medium | low | token |
| [SS-015](docs/rules/detectors/SS-015.md) | Deprecated Soroban SDK version | low | medium | dependencies |
| [SS-016](docs/rules/detectors/SS-016.md) | Unbounded data stored in instance storage | medium | low | storage |
| [SS-017](docs/rules/detectors/SS-017.md) | Authorization after state mutation | medium | medium | authorization |
| [SS-018](docs/rules/detectors/SS-018.md) | Unchecked integer cast | medium | low | arithmetic |
| [SS-019](docs/rules/detectors/SS-019.md) | Ignored cross-contract call result | medium | medium | cross-contract |
| [SS-020](docs/rules/detectors/SS-020.md) | Unvalidated XDR or bytes deserialization | medium | low | error-handling |
| [SS-021](docs/rules/detectors/SS-021.md) | Durable data written to temporary storage | medium | low | storage |
| [SS-022](docs/rules/detectors/SS-022.md) | Unsafe symbol_short key | medium | medium | storage |
| [SS-023](docs/rules/detectors/SS-023.md) | Sensitive-looking data published in events | medium | low | events |
| [SS-025](docs/rules/detectors/SS-025.md) | Unbounded string/bytes persisted from caller input | medium | medium | storage |
| [SS-026](docs/rules/detectors/SS-026.md) | TTL constant outside the expected range | low | low | resource-usage |
| [SS-027](docs/rules/detectors/SS-027.md) | Contract's own address used as an authorization subject | high | medium | authorization |
| [SS-028](docs/rules/detectors/SS-028.md) | Cross-contract call without a reentrancy guard | high | low | cross-contract |
| [SS-029](docs/rules/detectors/SS-029.md) | Public test or debug hook in a contract entry point | medium | medium | access-control |
| [SS-030](docs/rules/detectors/SS-030.md) | Token client built from an unvalidated caller address | high | low | token |
| [SS-031](docs/rules/detectors/SS-031.md) | Event topic derived from a caller-controlled parameter | medium | low | events |
| [SS-032](docs/rules/detectors/SS-032.md) | Redundant require_auth in loop | low | medium | authorization |
| [SS-033](docs/rules/detectors/SS-033.md) | Wildcard import from the Soroban SDK | low | high | dependencies |
| [SS-034](docs/rules/detectors/SS-034.md) | Unvalidated deployer usage | high | low | access-control |
| [SS-035](docs/rules/detectors/SS-035.md) | Ignored checked-arithmetic result | high | medium | arithmetic |
| [SS-037](docs/rules/detectors/SS-037.md) | Competing authorization calls | medium | low | authorization |
| [SS-039](docs/rules/detectors/SS-039.md) | Persistent storage read without TTL management | medium | low | storage |
| [SS-041](docs/rules/detectors/SS-041.md) | Authorization check inside a loop | medium | low | authorization |
| [SS-042](docs/rules/detectors/SS-042.md) | Security check unreachable on every path | low | medium | authorization |
| [SS-044](docs/rules/detectors/SS-044.md) | Cross-contract call with an unvalidated address argument | medium | low | cross-contract |

Rule identifiers are stable (never reused or renumbered). See
[`docs/rules/README.md`](docs/rules/README.md) for the full rule system.

## Goals

- Detect real Soroban security problems (authorization, arithmetic, storage,
  resource usage, unsafe patterns, and more).
- Produce reproducible, evidence-based findings — never fabricated ones.
- Integrate cleanly with CI and GitHub code scanning via SARIF.
- Stay useful with no network access and no AI.
- Be safe to run on untrusted repositories.

## Non-goals

- The scanner does not replace professional security audits.
- The scanner does not execute or deploy contracts.
- The scanner does not require private keys, wallets, or network access.
- AI is never the authoritative security engine.

## Implemented today

- Deterministic project discovery and Soroban classification.
- `syn`-based Rust parsing with source locations.
- Thirty-nine security detectors (from `SS-001` through `SS-044`) with fixtures and documentation.
- CLI: `scan`, `rules`, `explain`, `version`, `init`, `config`.
- Output formats: terminal, JSON, SARIF 2.1.0, Markdown, and GitHub workflow annotations.
- Configurable rule selection, thresholds, and excludes.
- Baselines and incremental scanning (`--baseline`, `--write-baseline`,
  `--new-only`, `--incremental`).
- GitHub Actions security-scan workflow with SARIF upload.
- Composite GitHub Action and changed-file pull-request scanning.
- Opt-in sticky PR comments (one updated comment per PR) and check runs with
  structured inline annotations.
- Scheduled baseline refresh workflow that opens a reviewable pull request.
- CI compatibility matrix over pinned Soroban SDK 20.5.0, 21.7.7, and 29.0.1
  fixtures.
- Optional, clearly labeled assistance (`--guidance`); off by default and never
  authoritative.
- A compilable example suite: clean and intentionally vulnerable Soroban
  contracts (token, escrow, vault) plus a classic Stellar address example,
  built in CI.

## Usage

```bash
# Scan a project
soroban-scan scan ./contracts

# Machine-readable output
soroban-scan scan ./contracts --format json --output report.json --fail-on none
soroban-scan scan ./contracts --format sarif --output results.sarif

# Explore rules
soroban-scan rules
soroban-scan explain SS-001

# Configuration
soroban-scan init
soroban-scan config validate

# Compare runs and track trends
soroban-scan compare old.json new.json
soroban-scan dashboard scans/*.json --output trend.html
```

See [`docs/cli.md`](docs/cli.md) for the full reference, including configuration
and stable exit codes. For in-editor diagnostics, see the
[editor setup guide](docs/integration/editor-setup.md) (VS Code and Neovim).

## Demo

Scanning the intentionally vulnerable example (real output):

```console
$ soroban-scan scan examples/vulnerable-contract --fail-on none --quiet
high SS-001 src/lib.rs:23:9
low SS-006 src/lib.rs:23:9
low SS-004 src/lib.rs:30:9
medium SS-007 src/lib.rs:40:13
high SS-002 src/lib.rs:46:22
5 finding(s) — critical: 0, high: 2, medium: 1, low: 2, info: 0
```

Explore what a finding means:

```console
$ soroban-scan explain SS-001
SS-001 — State-changing entry point without caller authorization

Severity:   high
Confidence: medium
Category:   authorization
...
```

## Continuous integration & GitHub code scanning

Emit SARIF and upload it to GitHub code scanning, or use the bundled composite
Action to scan only the files changed in a pull request. See the
[GitHub Action reference](docs/github-action.md) for inputs, outputs and
examples, [`docs/github-integration.md`](docs/github-integration.md) for SARIF,
annotations and baselines, and [`action.yml`](action.yml) for the metadata.

```yaml
- uses: AyinkxLab/soroban-security-scanner@main
  with:
    fail-on: high
```

## Architecture

```
crates/
  soroban-scan-core   # deterministic analysis engine (library)
  soroban-scan-cli    # `soroban-scan` binary
tools/                # supporting tooling (Python)
fixtures/             # positive/negative security fixtures and corpus
examples/             # compilable clean + vulnerable Soroban contracts
docs/                 # architecture, development, security, rules, contributors
```

See [`docs/architecture/overview.md`](docs/architecture/overview.md) and the
[architecture decision records](docs/architecture/adr/).

## Security model

The scanner treats every scanned repository as **hostile input**. It does not
require or store keys, does not sign or submit transactions, does not execute
scanned code, and makes no network requests by default. See
[`SECURITY.md`](SECURITY.md) and [`docs/security/threat-model.md`](docs/security/threat-model.md).

The scanner is not an audit replacement. [Analysis
Methodology](docs/analysis-methodology.md) explains what the detectors can and
cannot prove, and how severity and confidence are assigned.

## Ecosystem

`soroban-scan` is built for the Stellar/Soroban ecosystem and is designed to sit
alongside the official toolchain:

- Stellar developer docs — <https://developers.stellar.org/>
- Soroban smart contracts guide — <https://developers.stellar.org/docs/smart-contracts>
- Stellar — <https://stellar.org/>

We aim to be listed among the community's Soroban developer tooling. If your
project would benefit from Soroban-aware static analysis in CI, open an issue and
we'll help wire it up.

## How this project is run

- **Maintainer:** [@Ayinkx](https://github.com/Ayinkx) (AyinkxLab).
- **Contribution flow:** issues are scoped with difficulty labels and clear
  acceptance criteria; PRs are reviewed before merge. This project participates
  in open-source contribution waves via [Drips Wave](docs/WAVE.md).
- **Releases:** tagged releases with a maintained [`CHANGELOG.md`](CHANGELOG.md).
  Cadence, support windows, and security response targets are in
  [Releases and support](docs/releases.md).
- **Security:** please follow [`SECURITY.md`](SECURITY.md) for responsible
  disclosure.

## Documentation

- [Documentation index](docs/README.md)
- [Getting Started](docs/getting-started.md) · [Installation](docs/installation.md)
- [CLI Reference](docs/cli.md) · [Configuration](docs/configuration.md)
- [Upgrading](docs/upgrading.md)
- [Supply-chain verification](docs/supply-chain.md)
- [Kubernetes manifests](docs/kubernetes.md) — scheduled and one-off scans
- [Docker image](docs/docker.md) — build, run, and verify the CLI container
- [Rules](docs/rules/README.md) · [Baselines](docs/baselines.md)
- [Evaluation methodology](docs/evaluation-methodology.md) · [Benchmarks](docs/development/benchmarks.md)
- [Adding a language frontend](docs/contributors/adding-a-frontend.md) - experimental; trait, skeleton, and conformance suite
- [Policy and Reporting](docs/policy.md) — policy schema, precedence, waivers, formats
- [Report Retention](docs/retention.md) — artifact naming and retention guidance
- [GitHub Integration](docs/github-integration.md)
- [Observatory Integration](docs/integration/observatory.md) — the stable, versioned JSON/SARIF contract for downstream consumers such as the Stellar Contract Observatory.
- [OpenAPI Contract](docs/integration/openapi.md) — route-driven OpenAPI 3.1.0 specification (`docs/integration/openapi.json`) validated and published in CI.
- [Security Model](docs/security/security-model.md) · [Threat Model](docs/security/threat-model.md)
- [Architecture](docs/architecture/overview.md) · [Project Status](docs/PROJECT_STATUS.md)
- [Roadmap](docs/ROADMAP.md) · [Issue Backlog](docs/ISSUE_BACKLOG.md) · [Wave Board](docs/WAVE_BOARD.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Contributors](CONTRIBUTORS.md)

## Contributing

Contributions are welcome. Start with [`CONTRIBUTING.md`](CONTRIBUTING.md) and the
[contributor roadmap](docs/contributors/roadmap.md). Issues labelled
`good first issue` and `help wanted` are a good place to begin.

How the project is run, how decisions are recorded as ADRs, and how contentious
changes are decided is described in [`GOVERNANCE.md`](GOVERNANCE.md).

## Editor integration

Use the scanner inside your editor via the language server.
See [Editor setup (VS Code and Neovim)](docs/editors.md).

## License

[MIT](LICENSE) © 2026 AyinkxLab
