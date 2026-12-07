# Security and trust status

## Implemented controls

- HttpOnly, SameSite session cookies; random tokens hashed in storage; expiring wallet challenges.
- Same-origin checks on application writes and platform authentication endpoints.
- Wallet Standard discovery and detached Ed25519 ownership verification; no user private-key storage.
- AES-256-GCM sealed payloads with per-record random IVs and independent salted commitment hashes.
- Server-side permission checks and filtered state responses for private arenas.
- Atomic SQLite mutations, unique original predictions, duplicate-resolution/settlement protection, and append-only changes of mind.
- Authorized resolution and independent dispute review with retained audit records and point-award reversal on void.
- Confirmed transaction checks: successful metadata, expected signer, program, account, collateral, and authority.
- Devnet genesis check before signing; explicit simulation and user confirmation before wallet requests.
- Exact-integer settlement, bounded exponents, positive prices, confidence checks, time tolerance, immutable reference observations, and pending/void behavior.
- Telegram HMAC, webhook-secret validation, Discord interaction signature verification, and webhook idempotency.
- SQL constraints, indexes, immutable-original/snapshot triggers, private encrypted payload table, and tested RLS in the normalized migration.

## Trust assumptions

The operator can decrypt server-held sealed payloads; sealing is not a trustless commit/reveal protocol. Local hash receipts become independently anchored only when the user signs and confirms the Solana memo. A displayed hash without an explorer signature is a local commitment.

USDC pool creators resolve their market in their wallet and publish supporting evidence. The server checks the confirmed on-chain outcome before recording it. Dispute review requires a different authorized wallet. The application does not claim decentralized arbitration or the ability to reverse a final on-chain settlement.

No points balances, point commitments or point rewards are issued. USDC is the sole participation currency; this deployment uses devnet test USDC with no real value. No mainnet deposit, customer-funds custody, unrestricted financial market, or in-app leveraged execution is enabled. The eligibility/payment/legal infrastructure discussed in the blueprint remains an activation prerequisite.

## Dependency review

`docs/dependency-audit.json` records the current npm report. Patched `toml` and CommonJS-compatible `uuid` overrides were applied and the actual SDK API smoke check still passes. Unused Telegram SDK dependencies were removed.

Upstream PREDICT/SPL dependencies retain a `bigint-buffer` native-buffer advisory and legacy JSON-stream advisories. The Discord SDK pins a Zod version affected by an oversized-collection advisory. No compatible upstream fix is currently declared by npm for those dependency chains. Do not silently force incompatible major versions or represent the application as audited. Native install scripts are disabled in documented installation/container commands.

This is a devnet USDC build. Resolve the remaining upstream dependency issues, review adversarial load/rate limits, implement account-recovery/operational controls for production, and independently audit the financial path before mainnet use.

## Remaining external verification

Automated tests never sign real wallet transactions. The configured Pyth provider currently returns HTTP 429. Telegram bot identity is verified; Mini App/webhook/Discord acceptance still requires registered apps and HTTPS hosting. The Supabase migration/runtime is tested locally but no user cloud project has been changed. The app has not been claimed as legally approved, independently audited, or trustless.
