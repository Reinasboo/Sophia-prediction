# Sophia

A multiplayer forecasting arena built from the 103-page Sophia blueprint. Original group conviction, crowd pricing, event accuracy, and consequence forecasting stay separate throughout the product.

The application runs locally with persistent data. It includes a custom responsive visual identity, original SVG artwork, invitation-only rooms, sealed predictions, Path scenarios, evidence, Mindshift, Sophia rounds, results, group battles, seasons, profiles, and leaderboards.

## Run

Requires Node.js 24 or newer; developed and tested on Node.js 26.

```sh
npm ci --ignore-scripts
npm run configure:env
npm run dev -- --port 3000
```

Open **http://127.0.0.1:3000**. `.env.local` has already been created in this workspace. It contains a generated application secret, a generated Telegram webhook secret, and verified local/devnet defaults. Fill the blank provider credential fields when ready. Keep secrets out of Git.

For a production Node server:

```sh
npm run build
npm run start -- --port 3000
```

## What works without provider accounts

- Profiles with persistent HttpOnly-cookie sessions. No app-issued balance or reward credits.
- Public discovery, category/search filters, closing deadlines, event radar, and clearly labeled illustrative arenas.
- Private/public arena creation with precise rules, deadlines, and invitations.
- Independent encrypted predictions; SHA-256 commitment receipts; reveal eligibility; immutable original snapshots.
- Timestamped Mindshift updates, evidence support/challenge, scenario branches, and voting.
- Server-sent shared-room updates, activity, group membership, group battles, and season standings.
- Event-resolution permissions, evidence records, disputes, independent review, audited voids, and an accuracy-record audit trail; financial claims remain governed by the on-chain pool.
- Separate event and Sophia scores, Brier scoring, sample sizes, prediction history, and downloadable SVG result cards.
- A tested PostgreSQL/Supabase runtime option and normalized migration alongside the working local SQLite store.

## External-service status

| Service | Implementation | Remaining live check |
| --- | --- | --- |
| PREDICT | Actual SDK 0.2.0 adapter, vault creation/commit/launch, buy/sell, claims/refunds, authority resolution, account/transaction verification | Wallet-signed end-to-end devnet cycle |
| Solana proofs | Hash-only memo transaction, simulation, user review/signature, server verification | User-approved wallet signature |
| Polymarket | Public Gamma API import into independent private USDC pools | Public API connectivity verified; individual imports depend on current open markets |
| Pyth | Authenticated timestamp observations, freshness/confidence checks, immutable reference, exact-integer settlement | Key configured; provider returned HTTP 429 on live verification |
| Telegram | `@Sophiapredbot`: branded profile, commands, WebApp menu, registered HTTPS webhook; authenticated and rejected webhook requests verified | In-Telegram user acceptance test |
| Discord | Activities enabled; root mapped to production; Web/iOS/Android enabled; native `/launch`, seven `/prediction` subcommands, signed interactions and PKCE authentication | In-Discord user acceptance test |
| Jupiter Perps | Explicit external advanced-trading boundary | In-app execution deliberately unavailable; no executed position is simulated |
| Hosting | Vercel production deployed with shared Supabase PostgreSQL; health, concurrent reads and endpoints verified | GitHub billing lock prevents five-minute scheduled Actions; daily Vercel retry fallback configured |

`docs/integration-verification.json` records real read-only checks: devnet genesis, executable program, collateral mint, SDK market reads, and public Polymarket API. It contains no fabricated transaction signatures.

## Checks

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run verify:integrations
```

Unit/service tests cover privacy before reveal, snapshot integrity, duplicate submissions, premature/unauthorized resolution, refunds, deterministic scores, price tolerances/ties, Telegram HMAC, Discord signatures, and PostgreSQL migration/RLS behavior. Browser/API tests cover two independent users, invitations, early-reveal rejection, collaboration, onboarding, persistence, discovery, primary routes, responsive overflow, and WCAG accessibility on desktop/mobile.

## Storage and operation

The active backend is a single Node service using SQLite WAL transactions under `.data/`. Preserve both the database **and** `SOPHIA_SECRET`; changing the secret makes existing encrypted predictions unreadable. Back up the database with SQLite's backup mechanism or while the application is stopped. Do not copy only a live `.sqlite` file and omit its WAL.

Set `DATABASE_URL` to a Supabase Postgres connection URI to use the asynchronous PostgreSQL runtime; sessions, encrypted records, rate limits, platform identities, and revision updates then share that database. A stable `SOPHIA_SECRET` is required. The active hosted repository uses server-only aggregate tables with row-lock transactions; the separate normalized schema is a tested future migration target. See [architecture](docs/architecture.md). Existing SQLite records are not silently copied into a newly selected database.

USDC is the only participation currency. New event and reaction predictions require exact, server-verified USDC commitment transactions; wallets hold and claim funds on Solana devnet. Historical point records are read-only and never converted into USDC. Mainnet/customer-funds collection, jurisdiction/age/KYC activation, custody, and leveraged execution are not enabled. Illustrative arenas are visibly marked and never stand in for blockchain verification.

See [requirements and remaining acceptance checks](docs/requirements.md), [integration details](docs/integrations.md), [deployment](docs/deployment.md), [security](docs/security.md), and the [demo script](docs/demo-script.md).

## Extended intelligence and integration features

Oracle challenges preserve the exact group, crowd, or member benchmark and score it independently. Community Intelligence compares only shared resolved battles with frozen, disjoint membership and a five-event pattern threshold. Profile supports explicit cross-platform linking and scoped [developer API keys](docs/developer-api.md). Groups supports administrator-verified destination connections; room creators explicitly enable [durable announcements](docs/deployment.md). An optional Research tab produces cited web-search briefings after metadata consent and never changes predictions. See `.env.example` for optional research and scheduler configuration.

## Brand system

The identity uses a custom split-S symbol, an outlined lowercase wordmark, and a graphite/paper/signal palette. The public [brand library](http://127.0.0.1:3000/brand) provides downloads. Master SVGs, transparent PNGs, app icons, social graphics, fonts, design tokens, a six-page guide, and the complete ZIP live in `public/brand/`. The same geometry is used by the product, favicon, and downloadable receipts.

Regenerate digital exports with `npm run brand:assets` and the guide with `npm run brand:guide`. The canonical outlined geometry is `lib/brand.ts`; regeneration and font-license notes are in `public/brand/README.md`.


## Workspace and source acceptance

The default workspace contains real participation only. **Explore examples** opens explicitly labeled, read-only learning records. Arena creation supports account-specific browser drafts, privacy choices, deadline validation and a review step. Creators can rotate invitation links with expiry and usage limits. Members can discuss evidence and create related consequence rooms that maintain independent rules, sealed originals and scores.

Server-collected market observations power the recorded-price chart. Crowd results use a frozen eligible observation rather than a mutable latest price. See the [source acceptance register](docs/pdf-acceptance.md) for completed implementation, remaining engineering work, and live checks; [all 103 source pages](docs/pdf-page-map.json) are mapped to their implementation areas.
