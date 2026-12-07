# Sophia source acceptance register

Source: the Sophia product specification (internal PDF), SHA-256 `e0fb53574e4b5f9c35b8a1d5bce98649ca12bf0b3af974b37c593a0fd3238c7e`.

The source contains a master specification, later revisions, optional expansions, and operational acceptance tasks. The December 3, 2026 product decision supersedes all point-based activation: USDC is the only supported participation currency. Wallet-free exploration and question drafts remain available; every new event/reaction prediction requires verified USDC funding. Mainnet wagering must remain inactive until its stated eligibility and operational controls exist. A passing unit test is not evidence of a live signed transaction.

## Verified implementation

- [x] Persistent web product, shared Supabase runtime, Vercel deployment, repository publication and environment examples (pp. 21–25, 31–38, 61–62).
- [x] Original private/public USDC arenas, invitation joins, independent sealed forecasts, immutable weighted reveal, evidence and permission-controlled resolution (pp. 5–16, 42–45, 72–80, 89–93).
- [x] Real workspace excludes example people, activity, arenas and rankings; examples are explicitly selected and read-only (pp. 41, 55–56, 64).
- [x] Arena composer preserves a browser draft per account, validates deadlines and distinct rules, explains privacy, and reviews before publishing (pp. 10–11, 25, 42, 64).
- [x] Invitation expiry, use limits, creator-only rotation and duplicate-join idempotency (pp. 36–38, 52).
- [x] Original-vs-current conviction, append-only Mindshift, confidence, reasons, hashes and downloadable receipts (pp. 73–75, 94–96, 99–100).
- [x] Evidence support/challenge and append-only questions, assumptions, counter-evidence and outdated-source flags (pp. 75–76, 96).
- [x] Path catalysts, alternatives and consequence branches; related consequence rooms have independent membership, rules, originals, results and scoring (pp. 75–76, 96–97, 100).
- [x] Persisted server-observed price history, fixed opening observation and frozen last-recorded eligible pre-resolution crowd benchmark, with source/time and collection-gap disclosures (pp. 12–17, 34, 42, 75, 79).
- [x] Separate event and price-round scoring; stale/missing/uncertain/wrong-feed observations fail safely; ties void; client prices are not trusted (pp. 13–17, 28–29, 44–45, 53).
- [x] Brier, accuracy and sample sizes; group battles, seasons, calibrated reputation thresholds, community comparisons and Oracle challenges (pp. 15–17, 59–60, 94–103).
- [x] Telegram secret/HMAC verification and registration; Discord signatures, PKCE browser binding, Activity mapping, supported platforms and command registration (pp. 80–88).
- [x] Explicit two-sided account/group linking and opt-in announcement destinations, durable provider-confirmed delivery records and safe ambiguity handling (pp. 83–88).
- [x] Scoped hashed developer keys, expiry/revocation, read-only API and room access checks (pp. 99–100).
- [x] Source-backed event discovery, private calendar export and deadline reminder jobs (pp. 9, 98–101).
- [x] Custom branding, vector masters, social previews, favicon, accessible responsive screens, loading/error/empty states (pp. 40–43, 60, 64).

These checked implementation items have service/browser evidence in `tests/`. Provider acceptance remains separately open below.

## Implementation still required for literal full-vision completion

- [ ] Use the normalized schema as the active runtime instead of the single aggregate application record; migrate existing live data with rollback and integrity evidence (pp. 31–37).
- [ ] Production-admin reviewed financial event catalog and a public-market moderation workflow; custom questions are saved before a creator attaches a wallet-funded USDC pool (pp. 10–13, 44, 46, 57–59).
- [x] Durable USDC transaction preparation/submission/reconciliation journal with exact external-wallet signatures, pending/confirmed/applied/failed/expired/cancelled states, encrypted broadcast recovery, idempotency and owner-bound recovery UI (pp. 36–40). Deterministic RPC and signature tests pass; live signed lifecycle acceptance remains open below.
- [ ] Continuous market ingestion/reconciliation, midpoint sampling, verified depth/liquidity and source-slot metadata. Current chart is explicitly recorded observations, not continuous history (pp. 16, 34, 48, 78).
- [ ] Automated official-source event-resolution adapters and independent approval queue for curated markets; evidence-based controlled resolution exists (pp. 13, 59, 79, 99).
- [ ] Multiple scheduled price-reaction instruments such as asset-relative returns and threshold-crossing rounds; linked binary consequence rooms do not implement those price instrument types (pp. 6, 69, 76, 96–97).
- [ ] Weekly forecasting streaks and additional statistically justified achievement types; daily streaks and sample-qualified category/adaptation titles exist (pp. 98).
- [ ] Complete first-party activation, distribution, retention and market-economics metrics pipeline (pp. 67–68).
- [ ] Operational monitoring, incident alerting, backup/restore drill and recovery evidence (pp. 23, 44–45, 61).
- [ ] Optional Jupiter provider implementation, positions and explicitly reviewed transactions. The source permits the current unavailable fallback for the MVP (pp. 20, 30–31, 60).
- [ ] Full real-money participation architecture: eligibility, verified age/jurisdiction, provider integration, limits/self-exclusion, moderation, escrow and payout activation. Customer-funds collection remains disabled (pp. 89–93, 102).

## Live acceptance and external deliverables

- [ ] PDF p. 54 three-participant signed commitment lifecycle, PREDICT devnet launch, outside buy, verified state changes, settlement and Explorer evidence. Adapter code and read-only protocol checks do not tick this box.
- [ ] Successful live timestamp-eligible Pyth reference and ending observations. Latest check returned HTTP 429; no substitute observation is used.
- [ ] Native Telegram identity, sealed prediction, reveal and room invitation accepted end-to-end by real users inside Telegram.
- [ ] Native Discord Activity launch, OAuth, room participation and cross-platform updates accepted end-to-end inside Discord.
- [ ] Real opt-in group announcement delivery accepted by Telegram/Discord with provider message IDs. Empty-worker and mocked-delivery tests do not prove a live delivery.
- [ ] Five-minute retry scheduler executes successfully. GitHub reports an account billing lock; immediate dispatch and daily Vercel fallback are configured.
- [ ] Live optional research generation. OPENAI_API_KEY is absent; source parsing/privacy tests use mocks.
- [ ] Three-minute pitch recording, signed lifecycle screenshots, verified submission materials and actual submission (pp. 21, 49–50, 65–66).
- [ ] Independent audit/legal review where required; neither is represented as complete.

## Evidence locations

Service and database tests: `tests/services.test.ts`, `tests/domain.test.ts`, `tests/workspace.test.ts`, `tests/market-observations.test.ts`, `tests/postgres-runtime.test.ts`, `tests/migration.test.ts`. Browser acceptance: `tests/e2e/`. Registered platforms and production checks: `docs/platform-activation.json`, `docs/activation-verification.json`, `docs/deployment-verification.json`. Price-provider results: `docs/provider-verification.json`.

See `pdf-page-map.json` for all 103 source pages mapped to requirement areas. No page is marked fully accepted merely because its text has been read.
