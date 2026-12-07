# Sophia

**One event. Multiple connected markets.**

[Open Sophia](https://www.sophiax402.dev) · Built on Solana · Powered by the PREDICT pm-AMM · USDC on devnet

![Sophia's connected market network on desktop](docs/screenshots/event-network-desktop.png)

## The problem

News arrives in chains. "US announces new tariffs on China" leads to questions about retaliation, a Federal Reserve response, gold and the yuan. Prediction markets today list each of those as an unrelated question, if they list them at all. Someone with a view on how an event will unfold has to hunt for scattered markets, can't see how their positions relate, and usually has nowhere to trade the second-order questions, which are often the interesting ones.

## Who it is for

People who follow fast-moving macro, policy and crypto events and want to trade the consequences, not only the headline. It is also for the Telegram groups and Discord servers where those people already argue about what happens next.

## What Sophia does

Sophia makes the **event** the workspace. Around one event, anyone can open markets in four dimensions:

| Dimension | The question |
| --- | --- |
| **Event** | What will happen? |
| **Action** | What will an actor do in response? |
| **Consequence** | What will move or change? |
| **Combination** | Which outcomes happen together, in what direction, within what window? |

Every market is a real PREDICT pm-AMM market with its own USDC pool, rules and resolution. On top of those markets, Sophia adds:

- **Network map**: the event, its child markets, and evidence-backed relationships between them (causal, conditional, correlated, contradictory or sequential), each with confidence and invalidation conditions.
- **Combination markets**: two to four source markets with required YES/NO outcomes, `ALL`/`ANY` logic and an observation window.
- **Event desk**: multi-market strategies with per-leg live quotes, wallet exposure grouped by event, catalyst monitoring and followed-event updates.
- **Conviction record**: each user's original forecast is hashed and timestamped, and can be anchored on Solana with a memo. Later updates append to the history instead of rewriting it.
- **Bets between friends, in the chat**: `/bet Will Arsenal win on Saturday? | 3d` in a Telegram group or Discord channel creates an invite-only USDC market and posts a live picture card showing who backed each side and how much. The card updates in place as people join.
- **Wallets that work inside Telegram and Discord**: Phantom and Solflare's mobile apps connect through their encrypted deeplink protocol, with a QR code on desktop. No wallet extension is needed.
- **Where users already are**: Telegram bot and Mini App, Discord bot and Activity, a scoped developer API, and a TypeScript SDK for agents.

## Why the pm-AMM

A network of connected markets only works if every child market can have liquidity on day one, without a professional market maker for each one.

- **Crowd-seeded launch.** Each market starts as a PREDICT Bet Vault. Participants commit USDC to YES or NO during a funding window, and that commitment sets the opening price and seeds liquidity when the market launches. Any user can open a consequence or combination market, and no outside market maker is needed.
- **Liquidity built for dated events.** The pm-AMM scales liquidity as `L_eff = L0·√(T−t)`, so liquidity providers face uniform loss-versus-rebalancing instead of being wiped out as resolution approaches. Every Sophia market has a hard deadline, so this property matters.
- **Compared with the alternatives:**
  - An order book needs active makers in every long-tail market.
  - LMSR needs a subsidy from each market's creator.
  - A constant-product AMM prices poorly near 0 and 1 and exposes LPs to losses that grow as resolution nears.
  - Parimutuel pools have no price before resolution and no way to exit.
  - The pm-AMM gives continuous prices, buy and sell in both directions, and a defined payout at resolution.

The integration covers the full lifecycle in [lib/transaction-builder.ts](lib/transaction-builder.ts): `initializeBetVault`, `betCommit`, `launchBetVault`, `swap` (buy and sell YES/NO, with exact quotes including the 2% fee and slippage protection), `resolveBetVault`, `settleBetVault`, `claimBet`, `claimWinnings`, `refundBet` and `voidBetVault`. Every transaction is simulated before the wallet is asked to sign.

## Why Solana

A strategy across a network is several independent trades, and each leg is its own wallet-approved transaction. On Solana a four-leg strategy costs a fraction of a cent and confirms in seconds. Outcome tokens are SPL tokens the user holds in their own wallet. The pm-AMM, USDC and the wallets people already use are all available there.

## How it works

```mermaid
flowchart LR
  Client[Web · Telegram · Discord · Agent] --> App[Next.js application]
  App --> Service[Validated domain services]
  Service --> DB[(PostgreSQL)]
  Service --> Journal[Transaction journal]
  Journal -->|simulated, exact transaction| Wallet[User's wallet]
  Wallet --> Chain[Solana · PREDICT pm-AMM · USDC]
  Chain -->|confirmed evidence| Journal
```

Solana is the source of truth for pool balances, outcome tokens and payouts. Sophia prepares and simulates each transaction, the user's own wallet signs it, and Sophia applies the result only after it finds confirmed on-chain evidence. Sophia never handles private keys. Details are in [architecture](docs/architecture.md).

## On-chain

| | Address |
| --- | --- |
| PREDICT pm-AMM program | [`GV1FMGHR…TwN16y`](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) |
| Devnet USDC mint | [`3WQ8hCqT…mFPUMEWZ`](https://explorer.solana.com/address/3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ?cluster=devnet) |
| First Sophia pool (U.S.–China maritime fees) | [`7v7gNJhj…87CuPV`](https://explorer.solana.com/address/7v7gNJhjAmHi1fwzG3MzsiCWemxsvMTWRqBaMU87CuPV?cluster=devnet) |

### Team test activity

To exercise every feature on the live app, the team ran clearly labelled test accounts:

- **Market creator:** "Claude (Sophia team)", wallet `BnmiGEG4iVdWkZWvo3V7VhdLXHLa9obDrinnmupgaaQ`. It created the 26 public markets for December 7 to 17, 2026 and opened their PREDICT pools through Sophia's transaction journal.
- **Test personas:** six profiles named "… (test)". They join markets, post and review evidence, propose and review relationships, form groups, run a group battle, follow networks, save strategies and back sides with devnet test USDC.

This activity is QA, not user traction. Any traction figures we report exclude these wallets.

## Built during the hackathon

Everything in this repository was built during the hackathon. The first commit is dated December 3, 2026. Open-source components:

- the [`@pm-amm/sdk`](https://predict-pm-amm.dev/)
- the PREDICT quote helper in [lib/predict-helpers.ts](lib/predict-helpers.ts), adapted from the PREDICT SDK reference
- Next.js, React, `@solana/web3.js` and `@solana/spl-token`

## Trust model and limits

- Sophia runs on Solana devnet with test USDC.
- A custom market is resolved by its creator through PREDICT's resolver authority. Sophia requires published resolution evidence before it prepares the resolve transaction.
- For combination markets, Sophia's server checks that every source market has resolved as required before it allows resolution. This is application policy, not an on-chain cross-market oracle.
- A relationship between markets is a stated thesis, not proof of causation. A strategy groups separate trades and does not execute them atomically.

## Run locally

Requires Node.js 24 or newer.

```sh
npm ci
npm run configure:env
npm run dev -- --port 3000
```

Open <http://127.0.0.1:3000>. A local run uses SQLite; hosted production uses PostgreSQL. See [deployment](docs/deployment.md).

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Documentation

- [Why Sophia](docs/why-sophia.md): product thesis
- [Demo script](docs/demo-script.md): three-minute walkthrough
- [Architecture](docs/architecture.md) and [technical guide](docs/technical-guide.md)
- [Market networks](docs/market-networks.md), [trading desk](docs/trading-desk.md), [developer API](docs/developer-api.md)
- [Validation log](docs/validation.md) and the [full documentation map](docs/README.md)
