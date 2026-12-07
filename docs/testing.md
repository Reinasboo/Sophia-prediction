# Testing and verification

What is tested, how to run it, and what has been checked on the live deployment.

## Run the checks

```sh
npm run typecheck   # TypeScript, no emit
npm test            # 84 service and domain tests (Node test runner)
npm run build       # production build
npm run test:e2e    # 21 Playwright tests on desktop and mobile (41 runs pass; one mobile-only test is skipped on desktop)
```

The browser suite runs the production build on its own port with an isolated database, so it never touches a running app or real data. No test signs or broadcasts a real transaction: chain tests use a local RPC fixture and generated keys.

## What the service tests cover

**Money and transactions**
- The transaction journal binds preparation, wallet signatures, ownership, expiry and recovery from an ambiguous broadcast.
- A wallet without fee SOL is stopped before anything is signed.
- Transaction matching uses the actual SDK instruction bytes and accounts, and rejects a changed side, amount, mint account or program.
- USDC amounts keep six-decimal precision. Invalid and oversized amounts are rejected.
- Only a private, verified receipt can create a USDC forecast, exactly once, in its original pool.
- Voiding is idempotent and never credits an app balance.
- Launch needs closed funding, the minimum, valid odds and an unexpired market. Expired and voided pools never show trading.

**PREDICT's limits**
- Market schedules that PREDICT could never fund are rejected at creation and at the server boundary.
- Every chat-bet schedule fits PREDICT's funding and trading limits.

**Markets and networks**
- The four market dimensions share a network but keep separate pools, rules and access.
- AND and OR combinations are checked against every verified YES/NO combination, including asymmetric requirements.
- Typed relationships keep provenance and history, enforce access and support explicit invalidation.
- Similar-market advice finds exact and near matches and never claims two outcomes are identical.

**Forecasts and scoring**
- Brier scores measure confidence against the outcome, independently of stake, and accuracy always shows its sample size.
- Crowd history keeps the opening price, rejects prices after close and freezes its benchmark.
- Mindshift never changes the original score.

**Prices**
- Stale, early, uncertain, mismatched and non-positive prices never settle a round.
- Prices compare exactly across exponents.

**Wallets, chats and platforms**
- A mobile wallet connects and signs through the encrypted relay. A declined request reports a plain reason, and tampered or forged replies are rejected.
- `/bet` commands parse a question and duration, and a chat bet becomes an invite-only market with a signed card. Cards count only funded predictions, per side.
- Telegram HMAC rejects stale or modified identities, and Discord signatures bind the body and timestamp.
- Helius webhooks require the shared secret, and pool activity is parsed from enhanced transactions.
- Reminders are scheduled once per window, reach the right people and never go to examples or voided markets.

**Privacy and access**
- Invitations enforce owner, expiry, use limits and duplicate joins. Previews grant no access.
- Developer keys are hashed, scoped, expiring, revocable and limited to visible markets.
- The Postgres migration protects original forecasts and isolates sealed payloads.
- Team and test accounts are never counted as users on the traction page.

## What the browser tests cover

On desktop and mobile viewports:

- discovery and the spotlight
- creating a market and its PREDICT schedule check
- invitations in a fresh browser
- the four-dimension network, with accessibility and overflow checks
- relationships and combinations
- the event desk (strategies, catalysts, honest unfunded states)
- developer keys and API scopes
- history charts
- responsive navigation

## Checked on the live deployment

| Check | Result |
| --- | --- |
| Health (`/api/health`) | Postgres storage, devnet, PREDICT, Pyth, Telegram and Discord enabled |
| Telegram | Webhook on `www.sophiax402.dev`, 10 commands registered, no pending errors |
| Discord | Interactions endpoint accepted by Discord, which checks it live; `/prediction` with 8 subcommands |
| Helius | Devnet webhook on PREDICT's program; rejects calls without the secret and accepts calls with it |
| Pyth | A historical price request with the production key returns a price |
| PREDICT pools | 26 public markets created by the team, each with a pool opened through Sophia's transaction journal, visible on Solana Explorer |
| Funded activity | Team test wallets have committed test USDC to live pools through the full journal |

The team's own wallets and test personas are QA, not users. They are listed in [lib/traction.ts](../lib/traction.ts) and the README, and the public [traction page](https://www.sophiax402.dev/traction) counts real people separately.
