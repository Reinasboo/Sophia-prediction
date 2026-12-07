# Architecture

## Overview

Sophia is a Next.js application with web, Telegram, Discord and agent entry points. Every entry point calls the same validated, permission-checked domain services.

Financial actions cross one deliberate boundary. Sophia prepares, simulates and later verifies each transaction, and the participant's own wallet approves and signs it. Solana is the source of truth for money; Sophia's database is the source of truth for everything social.

```mermaid
flowchart TB
  subgraph Surfaces
    Web[Web app]
    TG[Telegram bot and Mini App]
    DC[Discord bot and Activity]
    Agent[Developer API and SDK]
  end
  Web --> App[Next.js on Vercel]
  TG --> App
  DC --> App
  Agent --> App
  App --> Auth[Sessions, signatures, scopes]
  Auth --> Domain[Domain services]
  Domain --> DB[(Postgres on Supabase)]
  Domain --> Journal[Transaction journal]
  Domain --> Providers[Pyth · Polymarket · research]
  Journal -->|exact, simulated transaction| Wallet[Participant's wallet]
  Wallet -->|signed| Solana[Solana devnet · PREDICT pm-AMM · USDC]
  Solana -->|confirmed evidence| Journal
  Helius[Helius webhooks] -->|pool activity| Domain
  Keeper[Keeper and reminders] --> Domain
  DB --> Stream[Revision stream] --> Web
```

## Technology

- **Framework:** Next.js 16.5, React 19 and TypeScript.
- **Validation:** Zod at every input boundary.
- **Interface:** custom CSS and Lucide icons.
- **Server-rendered images:** `next/og`, for bet cards and social images.
- **Bundler:** Webpack is selected explicitly, because the installed Anchor package keeps an unreachable Node `fs` import in its browser bundle.
- **Server-only:** provider credentials and database access never reach the browser.

The interface centres on [components/sophia.tsx](../components/sophia.tsx), with the network views in [components/opportunity-map.tsx](../components/opportunity-map.tsx) and [components/market-network.tsx](../components/market-network.tsx). The rules live in [lib/services.ts](../lib/services.ts), [lib/market-network.ts](../lib/market-network.ts), [lib/relationships.ts](../lib/relationships.ts) and [lib/trading-desk.ts](../lib/trading-desk.ts). The [technical guide](technical-guide.md) has the full code map.

## Authority

| Data or action | Authority | Sophia's role |
| --- | --- | --- |
| Pool balances, outcome tokens, payouts | PREDICT program on Solana | Prepare transactions; verify confirmed chain state before changing anything |
| Wallet ownership and every financial approval | The participant's wallet | Ask for a signed challenge or an exact transaction signature; never hold the key |
| Profiles, groups, forecasts, relationships, evidence | Sophia's Postgres database | Enforce permissions, preserve history, serve filtered state |
| Market resolution | The market's creator or named resolver (PREDICT has no oracle) | Require evidence; enforce combination rules; record the on-chain outcome |
| External prices and market references | The named provider | Keep the source identity; validate timing and confidence; report unavailable data as unavailable |
| Chat and platform identity | Telegram and Discord signatures | Verify before creating a session |

A relationship between markets is not an oracle. An imported Polymarket market stays a reference with its own rules; it is never presented as a PREDICT market.

## Markets and networks

A central event groups markets in four dimensions: event, action, consequence and combination. The grouping is metadata for discovery and display. It never merges collateral, membership, deadlines, rules or resolution.

- **Relationships** are separate hypotheses, each carrying a type, direction, window, confidence, evidence and invalidation conditions. Reviews append history.
- **Combinations** name two to four source markets with required outcomes, an `ALL` or `ANY` operator and a window. They resolve only when every source has a verified matching result.

See [market networks](market-networks.md).

## Money path

Every financial action, from the web, a chat or an agent, follows the same journal:

```mermaid
stateDiagram-v2
  [*] --> Prepared: build, check fee SOL, simulate
  Prepared --> Signed: participant signs in their wallet
  Prepared --> Cancelled: cancelled before signing
  Prepared --> Expired: blockhash expires unsigned
  Signed --> Submitted: server verifies the exact message, stores bytes, broadcasts
  Submitted --> Confirmed: matching successful chain message
  Submitted --> Failed: confirmed failure
  Confirmed --> Applied: verified effects recorded once
```

- **One payment, once.** The journal binds the prepared message digest to its owner and operation. Confirmation requires the exact message, successful chain metadata and the expected balance effects. Idempotency keys stop duplicate application. An ambiguous broadcast is reconciled by looking the transaction up, never by asking for a second signature.
- **Strategies:** each leg of a multi-market strategy follows this journal on its own. Sophia promises neither atomic execution nor an automatic unwind.
- **PREDICT's lifecycle:** 7-day commitments and markets of up to 30 days are checked when a market is created, so an impossible schedule never reaches a wallet ([lib/pool-lifecycle.ts](../lib/pool-lifecycle.ts)).

## Wallets

Sophia supports three ways to sign, all through the same journal:

| Wallet | Where | How |
| --- | --- | --- |
| Browser extension | Desktop browsers | Wallet Standard; challenge signature for ownership |
| Phantom or Solflare app | Telegram, Discord, phone browsers | Encrypted deep links: X25519 session key, `nacl.box` replies, relay bound to a request id; QR code on desktop |
| Instant test wallet | Anywhere, devnet only | Key created and kept in the browser; signs only devnet transactions it pays for, after review and server simulation |

## Chats

`/bet` in a Telegram group or `/prediction bet` in Discord creates an invite-only market for that chat and posts a server-rendered card. The card is refreshed in place after any market action and on every Helius pool-activity report. See [integrations](integrations.md#chat-bets).

## Background work

- **Keeper** (`/api/jobs/keeper`): settles resolved pools, voids pools left unresolved past the grace period, launches team-owned pools and catches up launches made elsewhere. It never resolves a market.
- **Reminders:** Telegram direct messages before deadlines, each sent once.
- **Announcements:** durable outbound jobs for chats that a market's creator chose to share with.
- **Triggers:** daily Vercel crons, a five-minute GitHub workflow, and a background sweep after page loads, at most every five minutes.

## Forecast sealing

- **Hash and encrypt.** An original forecast stores its outcome, confidence, reasoning and a random salt. The canonical payload is hashed (SHA-256) and encrypted at rest (AES-256-GCM).
- **Sealed until reveal.** Before reveal, responses omit both the plaintext and the encrypted payload. At reveal, the server decrypts and checks the hash before freezing the snapshot.
- **Optional on-chain anchor.** A wallet-signed Solana memo can anchor the hash.
- **History only grows.** Mindshift entries are appended and never change the original score.

## Persistence

- **Hosted:** Postgres on Supabase through the transaction pooler. Application state lives in server-only `sophia_private.runtime_*` tables, and writes run in a transaction under a short row lock. Queries are bounded by a 12-second timeout, plus lock and statement timeouts, so a stuck connection cannot hold up the service.
- **Local:** SQLite (WAL) for a single server.
- **Future schema:** `supabase/migrations/001_sophia.sql` defines a normalized schema, tested against embedded Postgres, which is the target for the scaling work in [mainnet readiness](mainnet-readiness.md).
- **Live updates:** server-sent events announce revisions, not data. Clients then fetch permission-filtered state.

## Agents

The developer API uses hashed, scoped, expiring, revocable keys. Every endpoint checks both the key's scope and the owner's market permissions. The SDK is fetch-only and never signs anything. See [developer API](developer-api.md).

## Boundary

Sophia runs on Solana devnet with test USDC. Mainnet custody, leveraged execution and claims of guaranteed liquidity are outside the system. What a real-money launch needs is in [mainnet readiness](mainnet-readiness.md).
