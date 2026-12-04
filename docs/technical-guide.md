# Technical guide

This guide maps the implementation for reviewers and contributors. [Architecture](architecture.md) explains authority and trust boundaries. The focused specifications cover [market networks](market-networks.md), the [trading desk](trading-desk.md), the [agent API](developer-api.md), and [security](security.md).

## Stack and runtime

Sophia is a TypeScript application using Next.js 16.5, React 19, Zod validation, custom CSS modules and Lucide icons. It runs as a Node.js server. Hosted production uses PostgreSQL; an explicit local run uses SQLite WAL. Solana devnet is the financial settlement authority for PREDICT pools and USDC. A participant's connected wallet owns and approves financial transactions.

Webpack is selected explicitly because the installed Anchor package retains an unreachable Node `fs` import in its browser bundle. Client protocol code receives an explicit wallet provider; server-only credentials and database operations do not cross into the browser bundle.

## Request and transaction path

```mermaid
sequenceDiagram
  participant Client as Web, platform or agent
  participant Route as Next.js route
  participant Service as Domain service
  participant Store as Runtime repository
  participant Provider as Provider adapter
  participant Chain as Solana devnet
  Client->>Route: Authenticated command or read
  Route->>Service: Parse and validate input
  Service->>Store: Check permission and lifecycle rules
  Store-->>Service: Transactional application state
  opt External observation or protocol read
    Service->>Provider: Bounded source-specific request
    Provider-->>Service: Validated data or explicit unavailable state
  end
  opt Financial action
    Service-->>Client: Exact transaction for review
    Client->>Chain: User approves and signs
    Chain-->>Client: Submitted transaction
    Client->>Route: Submit or reconcile signed result
    Route->>Service: Verify owner, message, confirmation and effects
    Service->>Store: Apply matching confirmed result
  end
  Service-->>Client: Permission-filtered response
```

Routes provide transport and authentication boundaries. Domain services enforce rules shared by web, platform and agent clients. The repository performs atomic state changes. A browser assertion is never sufficient to apply a financial action.

## Core modules

| Layer | Primary code | Responsibility |
| --- | --- | --- |
| Application shell | `components/sophia.tsx` | Workspace navigation and screen composition |
| Opportunity network | `components/opportunity-map.tsx`, `components/market-network.tsx` | Event map, dimensions, selection and market context |
| Trading desk | `components/network-desk.tsx`, `components/network-desk.module.css` | Strategies, exposure, catalysts, updates and acceptance |
| Relationship review | `components/relationship-panel.tsx` | Evidence, support/challenge, invalidation and history |
| Domain | `lib/domain.ts`, `lib/market-network.ts`, `lib/relationship-types.ts`, `lib/desk-types.ts` | Typed records, scoring and market-network rules |
| Services | `lib/services.ts`, `lib/relationships.ts`, `lib/trading-desk.ts` | Validated mutations, permissions and lifecycle preconditions |
| Persistence | `lib/database.ts`, `lib/store.ts`, `lib/database-config.ts` | Backend selection, local store and hosted repository |
| Wallet and chain | `lib/wallet.ts`, `lib/transaction-builder.ts`, `lib/transaction-client.ts`, `lib/transactions.ts`, `lib/chain.ts`, `lib/pool-lifecycle.ts`, `lib/lifecycle-proof.ts` | Ownership proof, exact transactions, reconciliation and protocol evidence |
| Providers and platforms | `lib/integrations.ts`, `lib/platform.ts`, `lib/research.ts` | Pyth, Polymarket, Telegram, Discord and cited research boundaries |
| Agent interface | `lib/agent-api.ts`, `lib/developer-api.ts`, `sdk/` | Scoped API keys, versioned HTTP API and fetch-only TypeScript client |

## Market network and relationship records

A root event groups markets through parent and dimension metadata. That grouping does not share pool balances. Every market retains independent source rules, visibility, membership, outcome, deadline, funding and resolution. A combination market adds explicit source legs and observation-window rules; its result is never inferred from its visual position.

Relationships are separate attributed records. They identify source and target markets, type, direction, conditions and window, author-assessed confidence, evidence and invalidation criteria. Both endpoints are permission checked. Review history is appended. Data-derived and model-suggested origins are declarations of provenance, not independently verified endorsements.

## Forecast privacy and scoring

The original outcome, confidence, reasoning and random salt are canonicalized and hashed. The payload is encrypted at rest with AES-256-GCM. Before reveal, workspace responses omit both plaintext and encrypted payload. On reveal, the server decrypts and verifies the hash before recording the group snapshot.

The server holds the encryption key. Sealing prevents ordinary pre-reveal disclosure through application responses; it is not a claim of cryptographic secrecy from the operator. Mindshift updates append history and never replace the original forecast. Event and consequence rounds have separate outcomes and scores.

## Financial transaction boundary

The server prepares the exact transaction and records its digest, owner and intended operation. The user reviews and signs through an external wallet. Submit and reconcile verify the signed message against the prepared digest and owner, then check confirmed chain metadata and relevant account/balance effects before applying application state. Ambiguous requests remain recoverable rather than silently replaying as new operations.

The product does not store private keys. Strategy legs have their own quote, wallet approval, chain transaction and receipt. The funded acceptance report is read-only; it inspects evidence and cannot substitute for the underlying lifecycle.

## API and platform surfaces

The browser, agent API and platform entry points share domain services. Agent API keys are hashed, scoped, expiring and revocable. Endpoints check both key scope and room-level permissions. The SDK is fetch-only; it does not sign transactions. Transaction endpoints prepare and reconcile a user's externally approved action.

Telegram validates signed launch identity and secret-protected webhook requests. Discord validates interaction signatures and follows the Embedded App SDK authorization path. Registration or configured credentials are separate from native-client acceptance; see the release records for current evidence.

## Database implementation

Hosted production uses shared Supabase PostgreSQL through its transaction pooler. Application and session state is held in server-only `sophia_private.runtime_*` aggregate tables; mutations serialize through a PostgreSQL transaction and row lock. Explicit local execution uses SQLite WAL and is intended for one local server.

`supabase/migrations/001_sophia.sql` defines a normalized schema target. Its migration and privacy behavior are exercised against embedded PostgreSQL. It is distinct from the active aggregate runtime and has not replaced it. Selecting a new database does not automatically migrate local records.

## Verification

Run `npm run typecheck`, `npm test`, `npm run build` and `npm run test:e2e` for the recorded local check set. Integration verification distinguishes read-only provider checks, deterministic fixtures and user-approved transactions. A fixture validates rules; it is not live financial activity.

For current evidence and remaining operational acceptance, see [validation](validation.md), [source acceptance](pdf-acceptance.md), [deployment verification](deployment-verification.json) and the [dependency review](dependency-audit.md).
