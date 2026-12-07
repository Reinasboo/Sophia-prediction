# Agent starting point

This repository is Sophia, a Solana devnet prediction-market product organized around **one event and its connected opportunity network**. Read this file before changing code. The goal is to preserve financial correctness, privacy, reviewability and a calm, human interface—not merely to make a screen look complete.

## Read in this order

1. [README](README.md) for the product promise, current release status and local commands.
2. [Why Sophia](docs/why-sophia.md) for the product thesis and boundaries.
3. [Architecture](docs/architecture.md) for runtime authority, persistence and lifecycle.
4. The focused implementation document: [technical guide](docs/technical-guide.md), [market networks](docs/market-networks.md), [integrations](docs/integrations.md), [event desk](docs/trading-desk.md), [developer API](docs/developer-api.md), or [security](docs/security.md).
5. [Testing and verification](docs/testing.md) and [mainnet readiness](docs/mainnet-readiness.md) before describing a capability as live.

## Where to start in code

| Concern | Start here |
| --- | --- |
| Application shell, navigation and screen composition | `components/sophia.tsx` |
| Network visualization and selection | `components/opportunity-map.tsx`, `components/market-network.tsx` |
| Strategies, exposure, catalysts, following and acceptance view | `components/network-desk.tsx`, `components/network-desk.module.css` |
| Network relationship review UI | `components/relationship-panel.tsx` |
| Domain models and invariants | `lib/domain.ts`, `lib/market-network.ts`, `lib/relationship-types.ts`, `lib/desk-types.ts` |
| Validated mutations and lifecycle rules | `lib/services.ts`, `lib/relationships.ts`, `lib/trading-desk.ts` |
| Wallet discovery and ownership | `lib/wallet.ts` |
| Transaction construction and user approval | `lib/transaction-builder.ts`, `lib/transaction-client.ts`, `lib/transactions.ts` |
| Protocol reads, settlement checks and lifecycle evidence | `lib/chain.ts`, `lib/pool-lifecycle.ts`, `lib/lifecycle-proof.ts` |
| Provider and platform trust boundaries | `lib/integrations.ts`, `lib/platform.ts`, `lib/research.ts` |
| Persistence selection and hosted runtime | `lib/database.ts`, `lib/store.ts`, `lib/database-config.ts` |
| Public HTTP API and agent scopes | `lib/agent-api.ts`, `lib/developer-api.ts`, `app/api/` |
| Database migrations | `supabase/migrations/` |
| Service, database and browser acceptance | `tests/`, `tests/e2e/` |

## Non-negotiable product invariants

- All participation is USDC-based. Do not reintroduce points, app balances, rewards, or simulated financial activity.
- Each market has independent rules, collateral, membership, deadline and resolution. A relationship or strategy does not combine pools, promise a hedge, or guarantee atomic execution.
- Preserve the four dimensions: **event**, **action**, **consequence**, and **combination**. A network is a set of connected opportunities, not a claim that one outcome caused another.
- Preserve the original forecast and its timestamp. Mindshift and later evidence append history; they never rewrite the initial conviction or its score.
- Sealed reasoning stays private until the reveal rules allow it. Public chain proofs contain hashes, not private reasoning.
- The server never requests or stores a participant's secret key. Every financial action requires explicit external-wallet approval and chain verification.
  - Exception, devnet only: the **instant test wallet** (`lib/burner-wallet.ts`) is generated in the participant's browser and stored only there. Sophia's server still never receives the key. It signs only on devnet, only transactions whose fee payer is that wallet, and only after Sophia's in-app review dialog and the server's simulation and verification.
  - The **team wallet** (`TEAM_WALLET_SECRET`, `lib/team-wallet.ts`) is the team's own devnet operations key, never a participant's. It funds test top-ups when PREDICT's faucet is capped, and the keeper uses it only for steps PREDICT opens to anyone (settle, void) and for launching pools the team owns. It never resolves markets.
- Never label test fixtures, examples, unverified provider responses, or unfunded markets as live activity. Do not claim mainnet usage, trustless event resolution, wallet-wide exposure, or verified liquidity without direct evidence.
- Provider availability can change. Fail closed when prices, chain reads, signatures, evidence, authorization or transaction status are missing or ambiguous.
- Write for a person making a consequential decision. Prefer plain language, concise labels, explicit consequences and recoverable errors over internal jargon.
- Keep secrets in local environment files or secret stores. Never expose `.env.local`, credential values, signed payloads, or private user data in output or docs.

## Framework and change workflow

This repository uses a Next.js version with breaking changes. Before changing application code, read the relevant installed guide under `node_modules/next/dist/docs/` and honor the repository's generated upgrade guidance below. Do not rely on remembered APIs.

Use the smallest focused change that preserves the product's real workflow. Update the relevant docs, and `docs/testing.md` when what is verified changes, with each implementation change. Do not call a capability complete merely because a component renders.

Run relevant checks when asked to verify or when the change's acceptance requires them:

```sh
npm run typecheck
npm test
npm run build
npm run test:e2e
```

For money, identity, market resolution, privacy or chain changes, inspect the associated server-side service and test the failure paths as well as the happy path. Never send or sign a real transaction without explicit user approval.

## Documentation map

`README.md` is the reviewer entry point. `docs/why-sophia.md` explains differentiation. `docs/architecture.md` is the system design. `docs/technical-guide.md` guides implementation. `docs/integrations.md` covers PREDICT, Helius, wallets, chat bets and platforms. `docs/testing.md` states what is tested and what has been checked live. `docs/mainnet-readiness.md` lists what a real-money launch needs. `docs/demo-script.md` is the reviewer walkthrough. Verification scripts write their reports to `.data/`, which is not committed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
