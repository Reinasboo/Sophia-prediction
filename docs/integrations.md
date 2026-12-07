# Integration reconnaissance and implementation

Verified on December 3, 2026. Package versions are locked in `package-lock.json`; actual chain/API observations are in `integration-verification.json`.

## PREDICT

Official references read before implementation:

- https://predict-pm-amm.dev/hackathon.md
- https://predict-pm-amm.dev/llms.txt
- https://github.com/sparkfun-labs/pm-amm
- https://predict-pm-amm.dev/helpers/pm-amm-helpers.ts

Installed SDK: `@pm-amm/sdk@0.2.0`. Its documented peer boundary uses `@solana/web3.js@1.99.0`, `@anchor-lang/core@1.2.2`, and `@solana/spl-token@0.4.15`. Those legacy types are isolated in wallet/protocol modules rather than spread through the domain model. The SDK's published CJS entry is used for Node because its ESM build imports named symbols from CommonJS Anchor.

Devnet program: `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`.

Test-USDC mint: `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`, six decimals.

Wallet signing additionally checks the actual devnet genesis hash `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`, read from the live devnet verification. A custom RPC that points elsewhere is refused.

Used real SDK surface: `PmAmmClient.readOnly/fromProvider`, `fetchMarket`, `fetchVault`, `send.createVault`, `vaultCommit`, `launchVaultMarket`, `swap`, `resolveMarket`, `claimWinnings`, `claimCommitter`, `refundCommit`, and `sendIxs`. A constructor/method smoke check is in `scripts/protocol-smoke.cjs`.

`send` commitment amounts are human USDC units. Swaps take raw six-decimal units. The copied official helper computes accrued quotes and minimum output with slippage. SDK fee behavior is used; the application adds no separate financial fee. Protocol quote helpers currently specify the documented 2% USDC-leg fee, so review that upstream constant before any mainnet activation.

Vault attachment checks ownership, devnet collateral, creator authority, unique binding, a name bound to the arena ID, a successful matching transaction, and its signer. A launch stores the actual market address and immutable on-chain commitment snapshot. New arenas use bet pools: winning-stake claims and outcome-token redemptions are separate protocol operations. No app snapshot mints a payout.

Every transaction is simulated before user review/signing. Rejection/failure is surfaced. The server verifies confirmed success, signer, program invocation, and expected account. The UI links actual recorded signatures only.

**Live evidence:** executable program and collateral were verified; current-layout market accounts were read successfully. **Missing acceptance evidence:** an actual user-approved create → commit → launch → trade → resolve → claim cycle. No transaction signatures are invented to fill that gap.

## Pyth

https://docs.pyth.network/api-reference/hermes/latest-price-updates

Current documentation requires an API key for the selected Hermes-compatible endpoint. The implementation uses `PYTH_API_KEY` server-side and supports `PYTH_API_URL`. It retains raw price, exponent, confidence, feed ID, publish time, and retrieval time.

Reference and ending values must be first eligible observations at/after the published times within a 60-second tolerance, with a positive price and confidence interval at most 2%. Different exponents are compared with integers. No browser price is accepted. A previously recorded reference cannot be replaced.

The supplied key is configured. Live historical requests returned HTTP 429 on two bounded checks; the app keeps the round pending. Actual source observations remain necessary for live acceptance. The deterministic USDC receipt-fixture lifecycle test supplies controlled observations to test settlement logic; those are not reported as live Pyth evidence.

## Polymarket

https://docs.polymarket.com/market-data/overview

The Gamma public event endpoint is reachable. Import restricts URL host/protocol and slug shape before fetching a fixed API origin. Binary outcomes, prices, deadlines, source rules, and closed state are validated. Source metadata persists independently of the group's sealed predictions. Imported odds are labeled a reference snapshot, not a live trading quote or guaranteed probability.

## Telegram

https://core.telegram.org/bots/webapps

Mini App authentication verifies Telegram HMAC and a five-minute timestamp bound on the server. The webhook validates `X-Telegram-Bot-Api-Secret-Token` and keeps update IDs for idempotency. Polymarket links create a private group room using the same import service; commands return shared app entry links. Bot replies are returned in Telegram's webhook-response form.

Read-only Bot API verification succeeded for `@Sophiapredbot` and its public username was filled into `.env.local`. `getWebhookInfo` confirms no webhook is registered. No bot message was sent during this build. Configure its default Mini App, HTTPS domain, and webhook, then verify within a real chat. Account linking uses a private `/link CODE` command followed by explicit web approval. Group linking uses `/connect CODE`, a server-side `getChatMember` administrator check, and separate product-owner approval. Room announcements are opt-in, with exact destination IDs frozen at enable time; the durable scheduler awaits live deployment.

## Discord

https://docs.discord.com/developers/activities/building-an-activity

The Activity uses the official Embedded App SDK for authorization/authentication. Code exchange and identity reads happen server-side. Interactions verify Ed25519 over timestamp + raw body before responding. Create/import/room/leaderboard/challenge commands route to the shared app.

Configure the application, URL mapping, command definitions, credentials, and public interactions URL. End-to-end Discord execution needs a registered Discord application. Direct Telegram-to-Discord identity merging is not silently performed.

## Mobile wallets in Telegram, Discord and phone browsers

Telegram Mini Apps and Discord Activities run in embedded browsers with no Solana wallet injected, so Sophia connects Phantom and Solflare's mobile apps through their published deeplink protocol (`/ul/v1/connect`, `signMessage`, `signTransaction`).

1. Sophia creates a relay session with a fresh X25519 key pair (`lib/wallet-relay.ts`). The wallet link carries only Sophia's public encryption key.
2. On a phone, the person taps **Open Phantom** and approves in the wallet. On a desktop, they scan a QR code that points to a short Sophia link (`/api/wallet/relay/go/[id]`), which forwards the phone to the same wallet request.
3. The wallet redirects to `/api/wallet/relay/callback` with an encrypted reply. Sophia decrypts it and stores the result, sealed at rest, for 30 minutes. The callback is bound to the relay id and to a per-step request id, so stale or replayed replies are refused.
4. The open Mini App polls `/api/wallet/relay` as the signed-in owner and continues: ownership is proven by signing the usual one-time challenge, and each transaction goes through the same prepare, simulate, review, sign and verify journal as browser wallets, including the check that the wallet did not change the transaction.

The relay never receives a wallet secret key or seed phrase. Transaction review and other confirmations use an in-app dialog (`components/host-dialogs.tsx`) because embedded browsers block or ignore `window.confirm`.

## Bets between friends in chat

`/bet Will Arsenal win on Saturday? | 3d` in a Telegram group, or `/prediction bet question:… closes_in:3d` in Discord, creates an invite-only USDC market for that chat (`lib/chat-bets.ts`) and posts a picture card with a **Join and pick a side** button. Bets run from one hour to seven days and always fit PREDICT's funding and trading limits.

The card (`/api/card/[id]`, rendered with `next/og`) shows the question, a split bar of funded USDC on YES and NO, the first names of each side's backers, the status and when bets close. It counts only recorded, funded predictions. Card URLs are signed, so a card cannot be fetched by guessing an id. After someone backs a side, reveals, resolves or settles, Sophia edits every posted card in place: `editMessageMedia` in Telegram, and a bot-authored message edit in Discord.

Activation: set `APP_URL` to the public HTTPS origin (wallet callbacks and card images use it), then rerun `scripts/activate-platforms.ts` to register `/bet` in Telegram and the `bet` subcommand in Discord. Discord cards that stay up to date need the bot in the server with Send Messages permission; without it, the card is posted as the command reply and is not refreshed.

## Keeping markets moving

- **Instant test wallet:** a devnet-only wallet created in the browser (`lib/burner-wallet.ts`) and funded automatically with test USDC. It is the fastest path to a first bet for people arriving from a chat. The key never leaves the browser.
- **Test funds:** `/api/wallet/faucet` claims from PREDICT's faucet. When that faucet is capped, it falls back to a top-up from the team wallet, once per wallet per day: 25 test USDC when the team wallet holds it, plus 0.02 SOL when the recipient is low on fees. Whenever the wallet holds under 0.01 SOL it also requests a 0.05 SOL devnet airdrop (Helius RPC first, then the public RPC), so an instant test wallet can pay network fees. Preparing any transaction checks for about 0.005 SOL first and explains how to get it, instead of failing in simulation with `InvalidAccountForFee`.
- **Opening liquidity:** creators can seed equal USDC on YES and NO (`seed-yes`, `seed-no`) so a pool can launch near even odds. Seeds are not predictions.
- **Keeper** (`lib/keeper.ts`): it settles resolved pools and voids pools nobody resolved after the grace period, both steps PREDICT opens to anyone. It also launches pools the team owns, and records trading markets launched elsewhere. It never resolves.
- **Reminders** (`lib/reminders.ts`): Telegram direct messages, once per person, market and event. They cover funding closing within the hour, a missing pool, launch-ready, trading open, resolution due, and resolved with a payout to check.
- **Scheduling:** `/api/jobs/keeper` (Bearer `CRON_SECRET`) runs the keeper, then the reminders. It runs from a daily Vercel cron, the five-minute GitHub workflow (which needs GitHub Actions billing in good standing), and a background sweep after normal page loads, at most every five minutes, on Vercel only.
- **Configuration:** `TEAM_WALLET_SECRET` holds the team's devnet key as base58 or a JSON byte array. Without it, the keeper only records launches and the faucet has no fallback.

## Jupiter

https://perps-api.jup.ag/v2/docs

Inspected the current API contract. Perp execution is optional in the blueprint and not enabled in this build. The UI has a separate external Jupiter entry and an explicit unavailable state. UP/DOWN forecasts never open leverage.


## Research and developer API

The optional research agent uses the [OpenAI Responses web-search API](https://developers.openai.com/api/docs/guides/tools-web-search). It sends only explicitly consented question/rule metadata, requests `store: false`, requires completed search plus usable HTTPS citation annotations, and never updates forecasts. Configure `OPENAI_API_KEY` and `RESEARCH_MODEL`. Live generation is disabled in the hosted deployment until a key is configured.

Developer access is documented in [developer-api.md](developer-api.md). Keys are stored as hashes with explicit read scopes, expire after 90 days, and can be revoked in Profile.

Event Radar queries the official Gamma event endpoint for supported upcoming source events, with fixed origin, schema validation, and bounded response selection. `radar-verification.json` records a live read returning 12 eligible events. Original source links prefill the standard import review; they do not execute external trades.
