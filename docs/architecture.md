# Architecture

## System overview

Sophia is a server-rendered TypeScript product with web, Telegram, Discord and agent entry points. All entry points converge on validated domain services and the same permission-aware runtime. Financial transactions cross a deliberate boundary: Sophia prepares and verifies a transaction, while the participant's external wallet approves and signs it.

```mermaid
flowchart TB
  subgraph Clients[Product surfaces]
    Web[Web workspace]
    TG[Telegram Mini App and bot]
    DC[Discord Activity and bot]
    Agent[Scoped agent API and SDK]
  end
  Web --> App[Next.js application]
  TG --> App
  DC --> App
  Agent --> App
  App --> Auth[Authentication and access checks]
  Auth --> Domain[Validated domain services]
  Domain --> Runtime[(PostgreSQL runtime<br/>private aggregate state)]
  Domain --> Provider[Provider adapters<br/>Pyth · Polymarket · platform APIs]
  Domain --> Journal[Durable transaction journal]
  Journal -->|exact prepared transaction| Wallet[Participant's external wallet]
  Wallet -->|explicitly signed transaction| Solana[Solana devnet · PREDICT · USDC]
  Solana -->|confirmed message and account evidence| Journal
  Runtime --> Events[Revision stream]
  Events --> Web
```

## Technology and entry points

The application uses Next.js 16.5, React 19 and TypeScript. Zod schemas validate external input. Custom CSS and Lucide icons implement the product interface. Webpack is selected explicitly because the installed Anchor package retains an unreachable Node `fs` import in its browser bundle. Browser code receives an explicit wallet provider; provider credentials and database access are server-only.

The primary application components are `components/sophia.tsx`, `components/opportunity-map.tsx`, `components/market-network.tsx` and `components/network-desk.tsx`. Core rules live in `lib/domain.ts`, `lib/market-network.ts`, `lib/relationships.ts`, `lib/trading-desk.ts` and `lib/services.ts`. See the [technical guide](technical-guide.md) for the broader code map.

## Authority and trust boundaries

| Data or action | Authority | Sophia's role |
| --- | --- | --- |
| Sessions, profiles, private groups, sealed reasoning, relationships and app workflow | Hosted PostgreSQL runtime | Enforce permissions, preserve history and serve filtered state |
| Pool balances, outcome tokens and payout settlement | Solana devnet PREDICT program | Prepare user transactions and verify confirmed protocol state |
| External market data | Named provider and its published contract | Preserve source identity; validate response, timing and confidence; report unavailable data honestly |
| Event and combination resolution | Configured resolver plus application evidence and eligibility rules | Check permissions/rules, preserve evidence and enforce app-side combination preconditions |
| Wallet ownership and financial authorization | User-controlled external wallet | Request nonce-bound proof or explicit transaction signature; never collect the secret key |
| Platform identity and incoming bot requests | Telegram/Discord signed payload | Validate provider signatures before creating an authenticated context |

Solana is authoritative for financial settlement. Application relationship metadata is not an oracle. An imported Polymarket market remains a reference with its own rules; it is not renamed as a Sophia or PREDICT market.

## Market-network model

Each central event can group related markets across four dimensions: event, action, consequence and combination. Parent/dimension metadata supports network discovery and graph presentation. It does not merge collateral, members, deadlines, rules or resolution.

Typed relationships are separately recorded hypotheses. They include endpoints, direction, conditions/window, declared type, confidence, evidence and invalidation conditions. Both endpoints are access checked. Membership review appends support/challenge history. The graph differentiates network structure from asserted relationships, and neither changes a source-market outcome.

Combination contracts identify two to four source markets, an expected YES/NO result per source, an `ALL` or `ANY` operator and a bounded window. Source markets must be eligible and their windows must fit. Settlement requires verified matching source resolutions. Missing, disputed, voided or conflicting sources leave the result unresolved. These application checks do not make PREDICT an on-chain cross-market oracle.

## Forecast sealing and calibration

An original forecast stores outcome, confidence, reasoning and a random salt. The canonical payload is hashed with SHA-256 and encrypted at rest with AES-256-GCM. Before reveal, state responses omit both plaintext and encrypted payload. At reveal, the server decrypts and verifies the commitment before creating a permanent original snapshot.

The server holds the encryption key. This is application-enforced pre-reveal sealing, not cryptographic secrecy from the operator. A wallet-signed Solana memo can anchor only the commitment hash. Mindshift entries are append-only and cannot change the original score. Event forecasts and consequence rounds are scored separately.

## Market and consequence lifecycle

An arena's social commitment stage is distinct from protocol launch. A market becomes publicly tradeable only after the launch is verified on chain and its public status reflects that confirmed state. Unfunded or unlaunched rooms must not appear as funded trade opportunities.

Consequence rounds require a valid immutable reference observation before opening. Observations must satisfy source, time, freshness and confidence requirements. Settlement uses timestamp-eligible observations after the defined window. Missing observations remain pending; equal prices void the consequence round.

## Transaction lifecycle

```mermaid
stateDiagram-v2
  [*] --> Prepared
  Prepared --> AwaitingSignature
  AwaitingSignature --> Submitted: user signs and submits
  AwaitingSignature --> Cancelled: user cancels
  AwaitingSignature --> Expired: blockhash expires unsigned
  Submitted --> Confirmed: matching successful chain message
  Submitted --> Failed: chain failure is confirmed
  Submitted --> NeedsReconciliation: response is ambiguous
  NeedsReconciliation --> Confirmed: chain state matches prepared digest
  NeedsReconciliation --> Failed: confirmed failure or verified expiry
  Confirmed --> Applied: verified effects update app state once
```

The transaction journal binds the prepared message digest to intended owner and operation. Confirmation requires the exact message, successful chain metadata and applicable account/balance effects. Idempotency prevents duplicate application. Ambiguous outcomes remain reconcilable. Multi-market strategy legs each use this lifecycle separately; Sophia promises neither atomic execution nor automatic unwind.

## Persistence

Hosted production uses Supabase PostgreSQL through the transaction pooler. The active runtime stores server-only aggregate state in `sophia_private.runtime_*` tables. Mutations run transactionally with a row lock; sessions, challenges, rate limits, platform identity, webhook idempotency and revisions share the database.

Local execution uses SQLite WAL and is intended for a single server. Separate local SQLite files do not create shared state. `supabase/migrations/001_sophia.sql` defines a normalized schema and is tested against embedded PostgreSQL, but it is separate from the active aggregate repository. No implicit local-to-hosted migration occurs.

SSE exposes revision changes, not room data. Clients refetch permission-filtered state after a revision event. The PostgreSQL aggregate is a serialization boundary; higher write throughput would require a normalized repository.

## Platforms and agents

The public API uses scoped, hashed, expiring and revocable API keys. Each endpoint checks both API scope and the underlying room permission. The SDK is fetch-only and never signs transactions. Transaction preparation and reconciliation use the same wallet-authorized server flow as the web client.

Telegram webhook requests and launch identities are validated using Telegram's secret/HMAC scheme. Discord interactions validate Ed25519 signatures over the timestamp and raw request body; Activity identity uses the official Embedded App SDK authorization flow. Optional research sends only explicitly consented question/rule metadata and requires cited HTTPS results; it cannot update a forecast.

## Scale and deployment boundary

The hosted app uses shared PostgreSQL so serverless instances see the same application state. The local SQLite backend is a single-service mode. Provider requests use bounded timeouts and validation; an unavailable source does not create a substitute observation. The production service is a devnet product. Mainnet custody, leveraged execution and claims of guaranteed liquidity are outside the current system boundary.

For dated deployment evidence and open live acceptance steps, see [validation](validation.md), [deployment](deployment.md), and [the source acceptance register](pdf-acceptance.md).
