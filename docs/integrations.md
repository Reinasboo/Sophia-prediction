# Integrations

How Sophia connects to PREDICT, Solana, wallets, chat platforms and data providers, and where each boundary sits.

## PREDICT pm-AMM

| | |
| --- | --- |
| Program (devnet) | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` |
| Collateral | test USDC, mint `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`, six decimals |
| SDK | `@pm-amm/sdk` 0.2.0 (`@solana/web3.js` 1.99, Anchor 1.2, `@solana/spl-token` 0.4) |
| References | [predict-pm-amm.dev/hackathon.md](https://predict-pm-amm.dev/hackathon.md), [llms.txt](https://predict-pm-amm.dev/llms.txt), [pm-AMM source](https://github.com/sparkfun-labs/pm-amm) |

Every market is a PREDICT **Bet Vault**. [lib/transaction-builder.ts](../lib/transaction-builder.ts) builds the full lifecycle:

- **Funding:** `initializeBetVault` and `betCommit` (plus `seed-yes` and `seed-no`, the creator's even seed).
- **Trading:** `launchBetVault`, then `swap` for buying and selling YES and NO with exact quotes, including the 2% fee and slippage protection.
- **Close:** `resolveBetVault`, `settleBetVault`, `claimBet`, `claimWinnings`, `refundBet` and `voidBetVault`.

PREDICT's own limits are enforced before anything is signed:

- Commitments close within 7 days.
- A market trades for 10 minutes to 30 days after funding closes.
- The launch minimum is 2 USDC.
- The unresolved grace period is 300 seconds.

The rule lives in `predictScheduleError` ([lib/pool-lifecycle.ts](../lib/pool-lifecycle.ts)). It runs in the creation form, at the server boundary and when a chat bet is scheduled.

Attaching a pool checks:

- ownership and creator authority
- the devnet collateral mint
- a vault name bound to the market id
- unique binding to one market
- a successful matching transaction and its signer

Signing additionally checks the devnet genesis hash (`EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`), and an RPC that points anywhere else is refused.

The SDK's CommonJS entry is used on the server, because its ESM build imports named symbols from CommonJS Anchor. A constructor and method smoke check is in `scripts/protocol-smoke.cjs`.

## Solana RPC and Helius

[lib/helius.ts](../lib/helius.ts) picks the RPC:

1. an explicit `SOLANA_RPC_URL`
2. otherwise Helius devnet, when `HELIUS_API_KEY` is set
3. otherwise the public devnet endpoint

A Helius devnet webhook watches every transaction that touches the PREDICT program and posts to `/api/helius/webhook`.

- **Authentication:** the endpoint requires the shared `HELIUS_WEBHOOK_SECRET` and rejects anything else.
- **What it records:** each enhanced transaction is parsed into pool activity (who funded, bought or sold, which side, and how much). That activity feeds the market page's live activity list (`/api/pool-activity`) and refreshes the bet cards in chats.
- **Registration:** `scripts/register-helius-webhook.ts` creates or updates the webhook.

## Wallets

### Browser extensions

Wallet Standard discovery lists the installed Solana wallets. Ownership is proven by signing a one-time challenge, verified with detached Ed25519. Each transaction is prepared and simulated by the server, reviewed in Sophia, signed in the wallet, and checked again by the server before it is broadcast.

### Phantom and Solflare inside Telegram and Discord

Telegram Mini Apps and Discord Activities run in embedded browsers with no wallet injected. Sophia therefore uses Phantom's and Solflare's published deep-link protocol (`connect`, `signMessage`, `signTransaction`).

1. **Session key.** Sophia creates a relay session with a fresh X25519 key pair ([lib/wallet-relay.ts](../lib/wallet-relay.ts)). The wallet link carries only Sophia's public encryption key.
2. **Open the wallet.** On a phone, the person taps **Open Phantom** and approves in the wallet. On a desktop, they scan a QR code that points to a short Sophia link (`/api/wallet/relay/go/[id]`).
3. **Encrypted reply.** The wallet redirects to `/api/wallet/relay/callback` with a reply encrypted with `nacl.box`. Sophia decrypts it and keeps the result, sealed at rest, for 30 minutes. Each callback is bound to the relay id and a per-step request id, so stale, tampered or replayed replies are refused.
4. **Continue in the app.** The Mini App, signed in as the owner, polls the relay and continues with the same ownership challenge and transaction journal as browser wallets. That includes the check that the wallet did not change the transaction.

Confirmations use an in-app dialog ([components/host-dialogs.tsx](../components/host-dialogs.tsx)), because embedded browsers block `window.confirm`.

### Instant test wallet (devnet only)

For a first bet without installing anything, Sophia can create a wallet in the participant's browser ([lib/burner-wallet.ts](../lib/burner-wallet.ts)):

- The key is generated in the browser and stays in browser storage. Sophia's server never receives it.
- Before signing, the wallet checks the network's genesis hash and refuses anything that is not devnet.
- It refuses any transaction whose fee payer is not itself.
- It signs only after Sophia's review dialog and the server's simulation.

It is offered first inside Telegram and Discord, and wherever no wallet extension is found.

### Test funds

`/api/wallet/faucet` gives a verified wallet test funds, from the first source available:

1. **PREDICT's devnet faucet:** test USDC and SOL for fees.
2. **The team wallet, when that faucet is capped.** It tops up once per wallet per day: 25 test USDC when the team wallet holds it, and 0.02 SOL when the recipient is low on fees ([lib/team-wallet.ts](../lib/team-wallet.ts)).
3. **A 0.05 SOL devnet airdrop, when the wallet holds under 0.01 SOL.** It goes through Helius first, then the public RPC.

Preparing a transaction checks for about 0.005 SOL first. A wallet without fee SOL gets a plain explanation and a pointer to **Get test funds**, not a simulation error.

## Chat bets

- **Telegram:** `/bet Will Arsenal beat Chelsea on Saturday? | 3d` in a group.
- **Discord:** `/prediction bet question:… closes_in:3d` in a channel.

Either command opens an invite-only USDC market for that chat ([lib/chat-bets.ts](../lib/chat-bets.ts)) and posts a card with **Join and pick a side**. Bets run from one hour to seven days, and the schedule always fits PREDICT's limits.

The card (`/api/card/[id]`, rendered on the server with `next/og`) shows:

- the question
- a split bar of funded USDC on YES and NO
- the first names on each side
- the status and when bets close

It counts only recorded, funded predictions. Card URLs are signed, so a card cannot be fetched by guessing an id.

When someone backs a side, or a market launches, resolves or settles, Sophia edits every posted card in place: `editMessageMedia` in Telegram, and a bot-authored message edit in Discord.

## Telegram

- **Bot:** [@Sophiapredbot](https://t.me/Sophiapredbot), with the Mini App as its menu button.
- **Commands:** `/start`, `/bet`, `/create`, `/import`, `/room`, `/leaderboard`, `/challenge`, `/link`, `/connect` and `/help` (one list in [lib/bot-commands.ts](../lib/bot-commands.ts)).
- **Webhook:** `/api/platform/telegram/webhook` validates `X-Telegram-Bot-Api-Secret-Token` and de-duplicates update ids.
- **Mini App sign-in:** verifies Telegram's HMAC with a five-minute freshness bound.
- **Account linking:** `/link CODE` in a private chat, followed by approval on the web.
- **Group linking:** `/connect CODE`, a server-side administrator check (`getChatMember`), then approval by the group's owner in Sophia.
- **Reminders:** direct messages before deadlines.

`scripts/activate-platforms.ts` sets the bot's profile, commands, menu app and webhook in one run. `scripts/register-bot-commands.ts` updates only the commands.

## Discord

- **Interactions:** `/api/platform/discord/interactions` verifies Ed25519 over the timestamp and raw body before responding.
- **Command:** one `/prediction` command with the subcommands `bet`, `create`, `import`, `room`, `leaderboard`, `challenge`, `link` and `connect`.
- **Activity:** uses the official Embedded App SDK. The code exchange and identity reads happen on the server.
- **Cards that stay current:** these need the bot in the server with Send Messages permission. Without it, the card is posted as the command's reply and is not refreshed.

## Keeper and reminders

The keeper ([lib/keeper.ts](../lib/keeper.ts)) keeps markets moving within the steps PREDICT opens to anyone:

- It settles pools whose market has resolved.
- It voids pools left unresolved past the grace period, so committers can reclaim their USDC.
- It launches pools the team owns once funding closes.
- It records trading markets that were launched outside Sophia.
- It never resolves a market.

Reminders ([lib/reminders.ts](../lib/reminders.ts)) are Telegram direct messages, sent once per person, market and event:

- funding closes within the hour
- a pool is missing
- the market is ready to launch
- trading is open
- resolution is due
- the market resolved with a payout to check

`/api/jobs/keeper` (Bearer `CRON_SECRET`) runs the keeper, then the reminders. It is triggered three ways:

- a daily Vercel cron
- a five-minute GitHub workflow
- a background sweep after ordinary page loads, at most every five minutes

`TEAM_WALLET_SECRET` holds the team's devnet key. Without it, the keeper only records launches, and the faucet has no fallback.

## Pyth

Price-reaction rounds (UP or DOWN after an event) settle from Pyth's Hermes API with `PYTH_API_KEY` on the server.

- **What is kept:** raw price, exponent, confidence, feed id, publish time and retrieval time.
- **Which observations count:** the reference and ending values are the first eligible observations within 60 seconds of their times, with a positive price and a confidence interval of at most 2%.
- **How prices compare:** exactly, as integers, across exponents.
- **Never accepted:** a browser-supplied price. A recorded reference cannot be replaced.

If Pyth fails, the round stays pending; it never settles on a substitute source.

## Polymarket

Importing a public Polymarket event:

1. restricts the URL's host and slug before fetching from a fixed API origin
2. validates binary outcomes, prices, deadlines, rules and closed state
3. stores the source as a reference, which is labelled a snapshot, never a live quote

Event Radar lists supported upcoming source events, which prefill the same import review.

## Research (optional)

A cited briefing through OpenAI's web-search Responses API ([lib/research.ts](../lib/research.ts)):

- It sends only metadata the participant consents to: question, rules, resolution source and deadline.
- It requests `store: false`.
- It requires completed search with HTTPS citations.
- It never changes a forecast.

It is off until `OPENAI_API_KEY` and `RESEARCH_MODEL` are set.

## Jupiter

Perpetuals are not executed in Sophia. The interface links to Jupiter externally, and an UP or DOWN forecast never opens a leveraged position.
