# Technical guide

A map of the code for reviewers and contributors. [Architecture](architecture.md) explains authority and trust boundaries. The focused documents cover [market networks](market-networks.md), the [event desk](trading-desk.md), [integrations](integrations.md), the [developer API](developer-api.md) and [security](security.md).

## Stack

| | |
| --- | --- |
| App | Next.js 16.5 (App Router), React 19, TypeScript, Zod |
| Hosting | Vercel, with daily crons |
| Database | Postgres on Supabase (hosted), SQLite WAL (local) |
| Chain | Solana devnet, PREDICT pm-AMM via `@pm-amm/sdk`, SPL test USDC |
| RPC and indexing | Helius RPC and enhanced-transaction webhooks |
| Chat | Telegram Bot API and Mini Apps, Discord interactions and Activities |
| Images | `next/og` for bet cards and social cards |
| Tests | Node test runner (84 service tests), Playwright on desktop and mobile (21 tests, 41 passing runs) |

## Request path

```mermaid
sequenceDiagram
  participant C as Web, chat or agent
  participant R as Route
  participant S as Domain service
  participant D as Database
  participant W as Wallet
  participant B as Solana
  C->>R: Authenticated request
  R->>S: Validated input
  S->>D: Permission and lifecycle checks
  opt Financial action
    S-->>C: Exact simulated transaction and plain summary
    C->>W: Participant reviews and signs
    C->>R: Signed transaction
    R->>S: Verify message, owner, fee payer
    S->>B: Broadcast stored bytes
    B-->>S: Confirmed evidence
    S->>D: Apply effects once
  end
  S-->>C: Permission-filtered response
```

Routes handle transport and authentication. Services enforce the rules shared by web, chat and agent clients. A browser's claim is never enough to apply a financial action.

## Code map

| Area | Code | What it does |
| --- | --- | --- |
| App shell | `components/sophia.tsx` | Navigation, screens, market page, sidebar |
| Discover | `components/network-hero.tsx`, `components/hero-art.tsx`, `components/market-art.tsx`, `components/event-motifs.tsx` | Rotating spotlight, the orbit illustration, cards with art drawn from each market's data |
| Networks | `components/opportunity-map.tsx`, `components/market-network.tsx`, `components/relationship-panel.tsx` | Event map, four dimensions, relationship review |
| Event desk | `components/network-desk.tsx` | Strategies, exposure, catalysts, updates, on-chain proof |
| Trading panel | `components/chain-arena.tsx`, `components/pool-activity.tsx` | Funding, seeding, launch, trade, resolve, claim; live pool activity |
| Positions | `components/positions.tsx` | A participant's markets and what each needs next |
| Creation | `components/create-arena.tsx` | Templates, rules, PREDICT schedule check, review |
| Domain | `lib/domain.ts`, `lib/market-network.ts`, `lib/relationship-types.ts`, `lib/desk-types.ts`, `lib/market-state.ts` | Records, scoring, network rules, the one wording of market state |
| Services | `lib/services.ts`, `lib/relationships.ts`, `lib/trading-desk.ts` | Validated mutations, permissions, lifecycle preconditions |
| PREDICT | `lib/transaction-builder.ts`, `lib/pool-lifecycle.ts`, `lib/predict-helpers.ts`, `lib/chain.ts` | Exact instructions, schedule limits, quotes, protocol reads |
| Journal | `lib/transactions.ts`, `lib/transaction-client.ts`, `lib/lifecycle-proof.ts` | Prepare, submit, reconcile; funded-lifecycle evidence |
| Wallets | `lib/wallet.ts`, `lib/wallet-relay.ts`, `lib/wallet-relay-client.ts`, `lib/burner-wallet.ts`, `lib/host.ts` | Extension, deep-link relay, instant test wallet, embedded-browser dialogs |
| Funds and keeper | `lib/team-wallet.ts`, `lib/keeper.ts`, `lib/reminders.ts`, `app/api/wallet/faucet/route.ts` | Test top-ups, settle and void, reminders |
| Chat bets | `lib/chat-bets.ts`, `lib/bet-card.ts`, `app/api/card/[id]/route.tsx`, `lib/bot-commands.ts` | `/bet` parsing and scheduling, card rendering, in-place refresh, command lists |
| Helius | `lib/helius.ts`, `app/api/helius/webhook/route.ts`, `app/api/pool-activity/route.ts` | RPC choice, webhook parsing, activity feed |
| Platforms | `lib/platform.ts`, `app/api/platform/` | Telegram and Discord verification, commands, linking |
| Providers | `lib/integrations.ts`, `lib/research.ts` | Pyth, Polymarket, cited research |
| Traction | `lib/traction.ts`, `app/traction/` | Real users counted apart from team test wallets |
| Persistence | `lib/database.ts`, `lib/store.ts`, `lib/database-config.ts` | Backend choice, bounded queries, atomic writes |
| Agents | `lib/agent-api.ts`, `lib/developer-api.ts`, `sdk/sophia-client.ts`, `public/llms.txt` | Scoped keys, versioned API, fetch-only client |
| Migrations | `supabase/migrations/` | Normalized target schema |

## Forecast privacy and scoring

- **Hash and encrypt.** The original outcome, confidence, reasoning and salt are canonicalized, hashed and encrypted at rest.
- **Sealed until reveal.** Before reveal, responses omit the content. On reveal, the server checks the hash before freezing the group snapshot.
- **Scores.** Event forecasts and price-reaction rounds are scored separately with Brier scores, always shown with their sample size.
- **History only grows.** Mindshift updates are appended and never replace the original.

## Market state wording

[lib/market-state.ts](../lib/market-state.ts) is the single source for how a market's state reads everywhere:

- Needs a USDC pool
- Funding open
- Trading, with the YES price
- Awaiting launch or result
- Resolved YES or NO
- Voided

Cards, the spotlight, the network and chat cards all use it, so a market never reads differently in two places.

## Dates

[lib/format.ts](../lib/format.ts) formats every date and time in the interface the same way.

## Running and checking

```sh
npm ci
npm run configure:env        # writes .env.local with generated secrets
npm run dev -- --port 3000   # SQLite locally
npm run typecheck
npm test                     # 84 service tests
npm run build
npm run test:e2e             # 21 Playwright tests on desktop and mobile
```

The browser suite runs the production build on its own port with an isolated database. The tests use generated identities and controlled fixtures, and none of them signs a real transaction. See [testing](testing.md) for what each suite covers, and for what has been checked on the live deployment.

## Operations scripts

| Script | Purpose |
| --- | --- |
| `scripts/activate-platforms.ts` | Telegram profile, commands, menu app and webhook; Discord profile, interactions endpoint and commands |
| `scripts/register-bot-commands.ts` | Update only the bot command lists |
| `scripts/register-helius-webhook.ts` | Create or update the Helius devnet webhook |
| `scripts/verify-release.mjs` | Read-only checks against the live deployment |
| `scripts/verify-integrations.ts`, `verify-platforms.ts`, `verify-providers.ts`, `verify-radar.ts` | Read-only checks of PREDICT, platforms, Pyth and Polymarket |
| `scripts/check-source-secrets.mjs` | Scan the repository for committed secrets |

Verification reports are written to `.data/`, which is not committed.
