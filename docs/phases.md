# Execution phases

## Foundation and domain

Implemented a Next.js/React/TypeScript application, original design system, persistent local store, guest sessions, typed domain records, schema validation, and server-side permissions. Key files: `app/`, `components/`, `lib/domain.ts`, `lib/database.ts`, `lib/store.ts`, `lib/auth.ts`.

Validation: TypeScript, optimized build, onboarding/persistence, private-room access, and normalized PostgreSQL migration tests pass. The active local app has eight explicitly illustrative arenas and no retained browser-test fixture accounts. A local database backup was made before removing only known test fixtures.

## Arena and social engine

Implemented invitation membership, structured arena creation, independent encrypted predictions, hash receipts, reveal conditions, immutable snapshots, evidence, Mindshift, scenario branches, activity/SSE, group challenges, and season standings. Key files: `lib/services.ts`, `components/sophia.tsx`, `components/leagues.tsx`, `components/battle-score.tsx`.

Validation: two-user API flows, no early disclosure, duplicate rejection, shared updates between independent browser contexts, membership snapshots, provisional season qualification, and separate Brier calculations pass.

## Protocol and proof boundary

Inspected official PREDICT references and the installed SDK before writing adapters. Implemented actual vault/market/buy/sell/claim/refund/resolution calls, explicit simulation/review/wallet signing, verified transaction/account binding, and hash-only Solana memo receipts. Key files: `lib/wallet.ts`, `lib/chain.ts`, `lib/integrations.ts`, `components/chain-arena.tsx`.

Validation: SDK surface/constructor smoke check and actual devnet program, mint, and market reads pass. Wallet ownership API tests reject invalid/replayed signatures and restore the correct profile. A real user-signed market lifecycle remains unverified; there is no invented transaction evidence.

## Resolution and Sophia

Implemented resolution eligibility/authority/evidence, independent dispute review, recorded corrections, accuracy-record voids without app-issued refunds, Pyth observation retrieval, validated reference gating, strict prediction deadlines, immutable reference observations, exact integer price comparison, and separate scoring.

Validation: lifecycle, early/unauthorized/duplicate resolution, original preservation, refunds, stale/uncertain/mismatched prices, exponent handling, ties, and repeat settlement protection pass. Live Pyth requests return HTTP 429; external price settlement remains pending.

## Platforms and hosted storage

Implemented Telegram HMAC identity, secret-validated bot webhook/import handling, Discord Embedded App SDK auth, server token exchange, interaction signature checks, and an asynchronous shared PostgreSQL repository selected with `DATABASE_URL`. Key files: `app/api/platform/`, `components/platform-launch.tsx`, `lib/platform.ts`, `supabase/migrations/`, `lib/database.ts`.

Validation: Telegram/Discord signature tests and PostgreSQL runtime rollback/privacy tests pass. Telegram Bot API identity is verified for `@Sophiapredbot`; no webhook is registered. Discord application, shared Supabase database connection, HTTPS deployment, and real in-platform acceptance remain external configuration steps.

## Product quality and packaging

Completed responsive main screens, separate group/crowd presentation, local licensed fonts, original SVG arena artwork, downloadable result cards, keyboard dialog handling, empty/error/pending states, production build configuration, Docker/Compose, docs, and isolated browser testing.

Validation: 29 domain/service/database tests and 17 production-server desktop/mobile/browser/API checks pass. Discovery WCAG checks and primary-route overflow checks pass. Docker is not installed here; no public hosted deployment is claimed. Remaining long-term expansion features and external acceptance gates are recorded in `requirements.md`.

## Exact next steps

1. Select/configure the HTTPS deployment target and, if desired, the Supabase database connection URI.
2. Resolve the Pyth provider's HTTP 429 and verify actual reference/end observations.
3. Configure the Telegram default Mini App/webhook and perform an in-group test.
4. Supply/register the Discord application and perform an Activity test.
5. Connect a user devnet wallet and approve the concrete simulated transactions to record real create/commit/launch/trade/resolve/claim evidence.
6. Complete independent production security/dependency hardening and the remaining expansion scope in the requirements matrix before representing the whole long-term vision as complete.

## Expansion implementation

Added explicit Telegram/Discord account linking with web confirmation and safe history merge; two-sided group destination linking; an opt-in durable announcement outbox with confirmed/failed/unknown delivery semantics; immutable Oracle benchmark competitions; verified-history Community Intelligence; scoped versioned developer reads; and an optional cited research agent with metadata consent. Tests exercise these boundaries with controlled providers. Actual deployment/platform/paid-research acceptance remains separate from implementation.
