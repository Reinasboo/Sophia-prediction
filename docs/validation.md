# Validation record

## Fundable market schedules — December 6, 2026

Market creation now rejects USDC schedules that PREDICT can never fund: predictions must close within 7 days, and the event deadline must fall between 10 minutes and 30 days after that. The same rule (`predictScheduleError` in `lib/pool-lifecycle.ts`) runs in the creation form and at the server boundary, so an unfundable market is refused at creation instead of failing later at pool setup. During funding, the pool panel now warns when one side has no USDC, because a one-sided pool cannot launch and refunds its committers. TypeScript, the production build and all 67 service tests passed, including new helper and server-boundary tests.

## Release and custom domain — December 4, 2026

Anonymous HTTPS reads confirmed that `https://sophiax402.dev` redirects to `https://www.sophiax402.dev`, with HTTP 200 from health and public state. Production uses PostgreSQL and Solana devnet. APP_URL was updated to the canonical custom domain for generated invitation and social URLs.

The full service run passed 64 of 65 checks; its sole failure was an old database fixture implicitly expecting sealed defaults. After explicitly selecting sealed mode in that privacy fixture, the targeted PostgreSQL rerun passed. All 65 cases therefore passed across the full run and corrected rerun. The source-secret scan passed for 301 files. Live state shows five public markets, one attached USDC pool and no launched trading market; a full live funded trade and payout cycle is still outstanding.

## Market interface clarity — December 4, 2026

Removed decorative star glyphs, the sparkle icon, cross-shaped illustration accents and the ornamental question-mark orbit. The primary arena tab now reads Market. Open-forecast views distinguish pending group snapshots from sealed answers, and the reaction-round heading describes the price prediction directly. Market badges distinguish funding open, awaiting launch and trading open, with expiry and resolution states taking precedence. TypeScript and diff whitespace checks passed. A source scan found no remaining star/sparkle glyphs or sparkle icon references in app, components or public assets.

## Open forecasts and public trade access — December 4, 2026

New markets default to open original forecasts, with sealed forecasts available as an explicit creation setting. Legacy markets retain their prior sealed behavior. The service publishes open answers on submission while preserving their hashes, timestamps and immutable scoring records. Public outcome-token trading no longer requires forecasting-group membership. The USDC, service and workspace checks passed all 15 cases, including immediate open visibility and explicitly sealed lifecycle privacy; TypeScript passed.

A direct unsigned devnet simulation of `launchBetVault` for pool `7v7gNJhjAmHi1fwzG3MzsiCWemxsvMTWRqBaMU87CuPV` returned program error 6031, `CommitPhaseNotEnded`. The live pool read showed 25 USDC YES, 0 USDC NO and a funding cutoff of December 11, 2026 at 05:20:08 UTC. No launch was signed or broadcast. Removing application gates does not change these on-chain conditions.

## Public market discovery — December 4, 2026

Public USDC markets now appear in Discover as soon as they are published, including while pool funding is open and before the creator launches the trading market. New markets default to public; creators can publish an existing private USDC market from its detail page. Public join copy distinguishes opening a listing from active USDC trading.

Production deployment `dpl_BVjWwWFJB7Hj1Hc7Ji6FpP8f4GUy` reached Ready. A production state read confirmed that the recently created U.S.–China maritime-fees market is public, has a pool, and is present before its trading market launches. Its creator-set funding deadline is December 11, 2026 at 05:20 UTC. Trading remains gated by the verified pool lifecycle and the creator-signed launch. Production app access is configured to allow custom domains without Vercel SSO protection.

## Event desk, exposure and funded proof - December 4, 2026

The Connected trading desk now has interactive network mapping, private multi-market strategies with independent wallet-reviewed execution, verified wallet exposure, scenario payout estimates, source-backed catalyst monitoring, event updates and a read-only on-chain lifecycle report. Private strategy and review state is excluded from the public stream. Scoped agent API endpoints and the OpenAPI schema expose desk actions, exposure, live quotes and acceptance checks without accepting private keys.

Unit suite: 62 passing. Production build and TypeScript passed. Full Playwright desktop/mobile suite: 39 passed, one desktop-only mobile navigation check skipped. It exercises agent schema and scoped permissions, strategy/catalyst workflows, honest unfunded acceptance, market map behavior and accessibility, responsive navigation, invitations and brand/social assets. `test-results/desktop-event-desk.png` and `mobile-event-desk.png` were reviewed after the responsive central-event card was constrained to the phone viewport. Source-secret scan and `git diff --check` passed.

The lifecycle verifier compares each successful devnet message against the saved prepared-message SHA-256 digest; it can prove applied transactions after sealed signed bytes have been discarded. Receipt audit spans every app-recorded participant wallet in the public event and validates USDC balance deltas. Vercel production deployment `dpl_A8gc6DyVUvbz5ARjCm3mQFLzLZZP` is Ready at `https://sophia-prediction.vercel.app` (`https://www.sophiax402.dev` is also live). The expanded live verifier passed health, concurrent workspace, agent schema and auth, llms.txt, brand/social, invitation, Discord and Telegram checks. The current live environment still has no funded pool or recorded transaction. On-chain acceptance remains open for the three user-funded wallets and explicit wallet signatures; fixture tests are not presented as live activity. Full evidence: `docs/deployment-verification.json`.

## Typed relationships and combination rules — December 4, 2026

Connections now retain source/target, one of five relationship types, direction, conditions, window, author-assessed confidence, HTTPS evidence, declared provenance and invalidation conditions. Member reviews append history; only the author or event creator may invalidate/restore a connection, and restoration requires evidence and cannot duplicate an active replacement. Private endpoints remain filtered before browser or agent responses. Human/data/model origins are submitter declarations, not verification badges.

Combination contracts now support AND/OR over required YES/NO source outcomes, including neither and asymmetric combinations. Every source must have a matching verified app/on-chain outcome in the defined window. Truth-table tests cover all binary combinations; unavailable, disputed and voided sources keep settlement pending. Conditional/refund and sequential payoff instruments remain unoffered.

The production build and TypeScript passed. The domain/service suite passed 55 tests; the expanded relationship guard test also passed separately. The full browser run passed 36 cases and skipped one desktop-only exclusion; mobile creation hit the test's five-second navigation expectation while its save was still in progress. The test now awaits the actual successful creation response before checking navigation, and both desktop/mobile creation reruns passed. All 37 applicable cases therefore passed across the final checks. Targeted network checks include UI invalidation, scoped agent review, accessibility and overflow. Desktop and mobile screenshots were inspected. The source secret scan passed. Live funded wallet acceptance is still pending and is not implied by these checks.

Commit `4da36fa` deployed through Vercel CLI as `dpl_Dc26AkNja4cXU3y4ZtpuD6s5QWX6` (Ready). The public `sophia-prediction.vercel.app` verifier passed: PostgreSQL/USDC/devnet health, eight concurrent workspace reads, private-field and example exclusion, brand/social/favicon assets, invalid-invite rejection, public agent schemas exposing relationships and AND/OR, and unauthenticated transaction/bot webhook rejection. Details are in `deployment-verification.json`; the verifier sends no financial transaction.

## Connected market networks — December 4, 2026

One event now connects four market dimensions: event, action, asset/consequence and correlation. `/networks` and the arena Network tab expose the same real accessible markets. Creation preserves the parent and selected dimension. Combination contracts select required source outcomes and a shared observation window, retain separate USDC pools and claims, and enforce source membership/privacy, full window containment, distinct conditions and same-network binding. Server resolution preparation and app acceptance check the combination against verified source outcomes; missing/disputed/voided/conflicting sources fail safely. Generic PREDICT resolver authority remains explicitly disclosed.

The service suite passed 53 tests. The full desktop/mobile browser suite passed 37 cases, with one intentionally desktop-skipped mobile-only case. Network browser coverage includes all four dimensions, actual persisted correlation conditions, unfunded-state labels, accessibility, responsive overflow and the dimension-aware creation action. The final network layout adjustment was checked separately on both viewport sizes. Test API clients now have isolated client identities so a fast local suite does not exhaust the unchanged production sign-up limit. Desktop/mobile network screenshots were inspected.

The connected-markets product brief is tracked separately in `opportunity-graph-acceptance.md`. Typed relationship intelligence, exposure/strategy tooling and live funded acceptance are not claimed complete by this foundation release.

## Agent and transaction journal release — December 4, 2026

The shared browser/agent transaction path now prepares simulated exact-message Solana v0 transactions, checks external-wallet signatures, durably records signed bytes before broadcasting, and reconciles confirmation and application saves independently. A private owner-bound recovery screen exposes statuses and Explorer links. Scoped agents can create arenas, contribute evidence, prepare/submit/reconcile transactions and request server-verified reaction results. The public OpenAPI, llms.txt integration guide and TypeScript fetch client describe the executable endpoints.

Domain/service suite: 52 passed. Full desktop/mobile browser/API suite: 35 passed, one desktop-skipped mobile-only case. The agent browser checks exercise schema discovery, five-scope key creation, arena creation, evidence submission, unfunded preparation rejection, insufficient signing scope rejection, journal privacy, recovery empty state and revocation. Deterministic transaction tests use only a local RPC fixture and a public test seed; they cover canonical signatures, altered/forged messages, owner isolation, lost broadcast responses, same-byte resubmission, blockhash expiry, failed-chain status, confirmed save application and idempotency. No live transaction was signed or sent by these tests.

## USDC-only release — December 3, 2026

Points issuance, stake deductions and resolution rewards were removed. New profiles have no app balance; API profiles/rankings omit archived point fields. New event and reaction predictions require private, single-use verified USDC receipts bound to wallet, arena, layer, amount and side. Tests match actual SDK instruction bytes/accounts and reject forged or mismatched commitments. Same-signature save retries are idempotent. Historical records retain their original units and cannot accept new USDC stakes.

New pools use Bet Vault v2 with verified mint/authority, 2 USDC minimum, 50% protocol-capped liquidity and a five-minute unresolved grace period. Funding, odds, expiry, trading and refund states are checked explicitly. Reaction pools use separate funding and freeze measurement timing to the on-chain cutoff. Claims remain on-chain; app disputes never claim to reverse token payouts.

The optimized production build passed. The domain/service suite passed 50 tests, including the USDC migration, receipt security, exact amounts, launch odds and void claims. The latest full desktop/mobile browser suite passed 33 cases with one intentionally desktop-skipped mobile navigation test. Invitation acceptance now covers a fresh browser, sign-up, membership, legacy URLs and rotated links; unfunded prediction controls stay disabled. Desktop invitation and mobile USDC arena screenshots were inspected. The repository secret scan passed.

A live wallet-signed financial lifecycle remains unverified. Provider and native-platform acceptance remain open in the source acceptance register; deterministic tests are not represented as live transaction evidence.

December 3, 2026.

- TypeScript: passed.
- Native optimized Next.js production build: passed.
- Domain/service tests: 31 passing, including embedded PostgreSQL runtime, normalized migration privacy, and minimum-sample reputation tests.
- Desktop/mobile browser and multi-user API checks: 17 passing checks in the final suite; one desktop-only mobile drawer check skipped.
- Real read-only integration verification: devnet genesis/program/mint, installed SDK market reads, and public Polymarket API passed. Evidence is in `integration-verification.json`.
- PREDICT API surface smoke check: passed, without sending transactions.
- Docker execution: unavailable on this workstation.
- Browser-access host: unavailable for an interactive preview handoff. Automated Chromium screenshots and flows were used for app verification.
- Telegram bot identity: verified using the supplied token, without sending a message. Public username filled automatically; webhook is not registered.
- Pyth: credential configured; live requests returned HTTP 429 on two bounded checks. No invented reference or settlement was substituted.
- User-signed transactions, live Pyth observations, Telegram/Discord registered-app checks, and hosted URL verification: still pending external activation and wallet signing.

The test harness uses generated in-memory test identities/signatures and controlled price observations where appropriate. These are not claimed as live financial activity. Illustrative data is labeled throughout the app.

The final browser suite runs the optimized production build on port 3100 with an isolated `.data/e2e` database. It does not reuse the user's local app server. Earlier development-server/font-loading timeouts were resolved by self-hosting licensed fonts and using the production server for end-to-end verification. The final refinement suite passed 17 browser/API checks in 58.5 seconds, including Research accessibility, profile disclosures, source import prefilling, calendar export, keyboard bookmark toggling, and mobile drawer focus. One mobile-only test is skipped in the desktop project.

`dependency-audit.json` records actual upstream advisories. These are retained as known production-hardening work rather than hidden by incompatible forced upgrades.

New feature tests cover two-sided identity/group linking, conflict and duplicate protection, private Oracle challenges, exact frozen benchmarks, live-reference response validation, historical group comparisons, hashed scoped developer keys, and cited research parsing. Announcement delivery and paid research are tested with injected providers; no real outbound post or paid model request was made.

Live Event Radar read verification returned 12 supported upcoming source events; see `radar-verification.json`. Calendar tests exercise UTF-8 line folding, injection escaping, private invite exclusion, and illustrative/void event exclusion. A newly configured Supabase direct URI was detected during final preview startup. DNS inspection found one IPv6 record and no IPv4 record; the workstation cannot reach that direct endpoint. A separate explicit SQLite preview command preserves the hosted settings.

Final local preview verification: `/api/health`, `/api/state`, and `/radar` returned HTTP 200 in explicit SQLite preview mode. The existing eight illustrative arenas were preserved. Hosted configuration remains intact in `.env.local`; the Session Pooler URI is needed for hosted verification from this workstation.

UI refinement: replaced the promotional hero with an actual featured-arena comparison, moved the side rail below the feed, unified neutral surface/typography/form styles, introduced compact mobile cards, and grouped profile integration controls behind accessible disclosures. Bookmark controls are standalone buttons with persistent save/unsave state; saving does not join a room or bypass private-room permissions. Research and Oracle controls explain participation requirements before accepting input. The mobile drawer confines keyboard focus and supports Escape.

Brand validation: the four lockups contain outlined vectors rather than external font dependencies. Tests verify PNG dimensions, favicon ICO sizes, manifest references, token consistency and bundled OFL notices. The six-page PDF was rendered and visually inspected; all six page contents clear their footer, with no detected overlap. The wordmark derives from Manrope 600 with custom spacing and a clipped i-dot; it is not represented as a newly designed font family.


## Product workspace and source acceptance pass

Service suite: 42 passed. Browser suite: 27 passed, one mobile-only case skipped in the desktop project. Production build and TypeScript passed. New browser coverage exercises opt-in examples, draft recovery, deadline validation, review-before-create, evidence discussion accessibility, invitation rotation, and independent consequence creation on desktop/mobile. Current screenshots were visually inspected for the discovery workspace and mobile consequence room.

The default `/api/state` excludes illustrative arenas, profiles, groups, battles and activity. `?examples=1` explicitly includes learning examples; server mutations reject joining or participating in them, while bookmarks/remixes remain supported. Consequence rooms preserve privacy and independent original forecasts. Evidence discussions append signed-in member contributions without changing source text. Recorded market observations retain the opening benchmark and freeze the last eligible pre-resolution observation for scoring; this is not represented as continuous price coverage.

Live Pyth verification still returns HTTP 429. Telegram `getMe` succeeds. The signed wallet and native platform lifecycle checks remain open in `pdf-acceptance.md`; unit/browser tests do not replace them. `pdf-page-map.json` covers all 103 source pages and identifies implementation references without automatically marking pages accepted.


## Usability, recovery and market icon correction

The market-history rule previously applied `width: 100%` to every descendant SVG, unintentionally scaling the Activity and Refresh icons. The rule now targets only the chart; explicit fixed sizes keep the header icon at 20 x 20 CSS pixels and the refresh icon at 14 x 14. Desktop/mobile geometry tests pass, chart width remains responsive, refresh-button height stays compact, and both panel screenshots were visually inspected.

Frontend labels now use direct terms such as ?Why do you think so??, ?Submit prediction?, ?Predictions close? and ?Forecast score?, with contextual explanations for confidence, USDC and scoring. Reveal eligibility is explained before the action is available; closed prediction windows stop showing the submission form. Journey markers reflect actual completion, and unknown routes return a useful 404 screen. Server validation uses readable field names and database failures do not expose connection internals.

Service suite: 43 passed. Browser verification: 25 cases passed initially and all six heading-dependent cases passed after correcting the remaining old discovery headline; one mobile-only case is intentionally skipped on desktop (31 passing cases across the final verification). Production build and TypeScript passed. The production database was switched from the exhausted Session pool to the verified Transaction pool on port 6543; 24 concurrent health/state requests returned HTTP 200 afterward.
