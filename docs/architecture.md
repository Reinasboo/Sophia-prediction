# Architecture

## Runtime

Next.js 16.5, React 19, TypeScript, Zod, custom CSS, and Lucide icons. Webpack is selected explicitly because Anchor 1.2.2's browser bundle retains an unreachable Node `fs` import. Browser-only `fs`, `os`, and `path` fallbacks are disabled; the protocol code always receives an explicit wallet provider.

- `components/sophia.tsx`: consumer application shell and primary screens.
- `components/chain-arena.tsx`: actual PREDICT arena actions, separate from points participation.
- `components/leagues.tsx`, `battle-score.tsx`: recurring competitions and independently reproducible group scores.
- `lib/domain.ts`: typed records, Brier/accuracy, exact price comparison, group and season calculations.
- `lib/services.ts`: validated application mutations and lifecycle preconditions.
- `lib/store.ts`: atomic SQLite state mutations, encrypted payloads, hashed sessions, rate limits, revision counter.
- `lib/wallet.ts`: Wallet Standard discovery and ownership proof; contained legacy SDK adapter; simulation/review/signing flow.
- `lib/chain.ts`: confirmed transaction/account checks, immutable chain snapshot, memo proof verification.
- `lib/integrations.ts`: read-only PREDICT, external market ingestion, authenticated Pyth observations.
- `lib/platform.ts`: Telegram HMAC and Discord Ed25519 verification.
- `app/api/events`: revision-only SSE; clients refetch the permission-filtered state when records change.

## Authority

SQLite is authoritative for social records and points. The chain is authoritative for test-USDC commitments, LP positions, outcome tokens, and financial settlement. The app stores verified references; it does not derive a competing LP ledger from points or initial commitments.

An imported Polymarket market is an external reference with its own rules. It is not renamed as a Solana market, and the app does not claim to trade its tokens through PREDICT.

Guest sessions enable ordinary participation. Wallet ownership is proved by a signed, nonce-bound, expiring message. Reconnecting a previously verified wallet restores its existing profile. No private key is requested, generated for a user, or stored.

## Sealed conviction

An original payload includes outcome, confidence, reasoning, and a cryptographically random salt. The server encrypts it with AES-256-GCM and records SHA-256 over its canonical JSON. Before reveal, state responses omit both the encrypted payload and the plaintext. At reveal the server decrypts and verifies hashes before recording a permanent commitment-weighted group snapshot.

Mindshift creates append-only updates. It does not replace the original forecast or improve its historical Brier score retroactively. Public proof transactions contain the commitment hash only.

The server possesses the encryption key. This is server-enforced sealing, not a claim of cryptographic secrecy from the operator. An optional Solana memo makes the hash tamper-evident once signed and confirmed.

## Lifecycle

Points arena: `COMMITMENT_OPEN → LIVE (group revealed) → SOPHIA_OPEN → COMPLETED`. Here `LIVE` names the points competition's revealed stage; it never asserts that an on-chain market launched. The PREDICT market address appears only after verified protocol state says it exists.

Additional paths: expired insufficient/unfinished commitment rooms may become `VOIDED`; evidence-based challenges become `DISPUTED`; independent authorized review can uphold or void the arena. Void review preserves the original resolution and audit history while reversing points awards. The app cannot reverse an already-final on-chain settlement and makes no claim otherwise.

Sophia round: `PENDING → OPEN → SETTLED/VOID`. A real round opens only after a valid immutable reference observation. Predictions stop at their separate published deadline. Settlement compares timestamp-eligible observations after the full measurement window. Missing data stays pending. Equal prices void the consequence round. Event and consequence scores remain independent.

## Database target

The working local store uses a transactionally updated JSON aggregate in SQLite, with separate session, challenge, revision, rate-limit, platform identity, and webhook-idempotency tables. This supports a single server and a persistent filesystem without an external account.

`supabase/migrations/001_sophia.sql` is the normalized production target: profiles, groups, arenas, commitments, sealed payloads, snapshots, markets, observations, resolutions, disputes/reviews, Sophia rounds, scoring, evidence, Paths, battles, leagues, activity, invitations, transactions, and platform contexts. It has uniqueness, integer-safe amounts, immutable-original triggers, indexes, RLS, and no client read access to sealed payloads.

Its syntax, triggers, and private-room/sealed-payload access are tested against embedded PostgreSQL. It has not been applied to a user Supabase project. The PostgreSQL runtime is implemented separately in migration 002 and uses server-only aggregate tables. Migrating historical local records or adopting the fully normalized repository remains an explicit operation.

## PostgreSQL runtime

Set DATABASE_URL to a Supabase Postgres connection URI. lib/database.ts selects an asynchronous postgres.js repository using server-only tables under sophia_private.runtime_*. Aggregate mutations run in a PostgreSQL transaction with SELECT ... FOR UPDATE. Sessions, challenges, rate limits, platform identities, webhook IDs, and revisions use the same database. The connection uses TLS by default and disables prepared statements for transaction-pooler compatibility. The same service lifecycle was executed against embedded PostgreSQL in tests, including durable session reads and rollback. A live Supabase project still requires user configuration.

The normalized schema and this aggregate repository are intentionally distinct. The active runtime does not claim to populate every normalized analytics table. No automatic SQLite-to-cloud data migration is performed.

## Scaling boundary

The local aggregate is deliberately one transaction boundary. It is not a distributed production database. Multiple server machines must not use separate SQLite files while claiming shared state. For hosted instances, select the shared PostgreSQL runtime before adding replicas. SSE follows the database revision. The aggregate row is a serialization boundary, so a fully normalized repository remains the route to higher write throughput.
