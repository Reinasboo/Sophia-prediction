# Sophia

**One event. Multiple connected markets.**

[Open Sophia](https://www.sophiax402.dev) · [Pitch video](production/sophia-film/deliverables/sophia-pitch.mp4) · [Technical video](production/sophia-film/deliverables/sophia-tech.mp4) · Built on Solana · Powered by the PREDICT pm-AMM · USDC on devnet

![Sophia's Discover page with an event network in the spotlight](docs/screenshots/discover.png)

## The problem

News arrives in chains. When the Federal Reserve meets, people want to bet on the decision, on whether a voter dissents, on what bitcoin does next and on where gold closes. Prediction markets list each of those as an unrelated question, if they list them at all. Someone with a view on how an event will unfold has to hunt for scattered markets and can't see how their positions relate. They usually have nowhere to trade the second-order questions, which are often the interesting ones. And most long-tail markets never find enough liquidity to trade.

## What Sophia does

Sophia makes the **event** the market. Around one event, anyone can open markets in four dimensions:

| Dimension | The question | Example |
| --- | --- | --- |
| **Event** | What will happen? | Will the Fed cut at its December 8–9 meeting? |
| **Action** | Who will respond, and how? | Will any FOMC voter dissent? |
| **Consequence** | What will move? | Will bitcoin trade above $48,000 on December 11? |
| **Combination** | What happens together? | The Fed cuts and bitcoin holds above $48,000 |

Every market is a real PREDICT pm-AMM market with its own USDC pool, rules and resolution. On top of them, Sophia adds:

- **A network map.** The event, its connected markets, and evidence-backed relationships between them (causal, conditional, correlated, contradictory or sequential). Each relationship states what would prove it wrong.
- **Combination markets.** Two to four source markets with required YES/NO outcomes, `ALL` or `ANY` logic and a time window.
- **Bets between friends, in the chat.** `/bet Will Arsenal beat Chelsea on Saturday? | 3d` in a Telegram group or Discord channel opens an invite-only USDC market. Sophia posts a live card showing who backed each side and how much, and redraws it as people join.
- **Wallets that work inside Telegram and Discord.** Phantom and Solflare connect through their encrypted deep-link protocol, with a QR code on desktop. First-timers can start with an **instant test wallet** whose key never leaves their browser, and get test USDC and SOL in one tap.
- **A record of first conviction.** Each original forecast is hashed and timestamped, and can be anchored on Solana with a memo. Later updates are appended and never rewrite it.
- **An event desk.** Multi-market strategies with live quotes for each leg, wallet exposure grouped by event, and catalyst tracking.
- **Wherever people are.** The web app, a Telegram bot and Mini App, a Discord bot and Activity, and a scoped developer API with a TypeScript SDK for agents.

![A market's network: the central event and its action, consequence and combination markets](docs/screenshots/event-network-desktop.png)

## Why the pm-AMM

A network of connected markets works only if every child market can have liquidity on day one, without a professional market maker for each.

- **Crowd-seeded launch.** Each market starts as a PREDICT Bet Vault. Participants commit USDC to YES or NO during funding, and those commitments set the opening price and seed liquidity when trading launches. Creators can also seed both sides evenly.
- **Liquidity built for dated events.** The pm-AMM scales liquidity as `L_eff = L0·√(T−t)`, so liquidity providers face a uniform loss rate as resolution approaches, instead of the growing losses near expiry of a constant-product pool.
- **Compared with the alternatives:**
  - An order book needs active makers in every long-tail market.
  - LMSR needs a subsidy from each creator.
  - Parimutuel pools have no price before resolution and no way to exit.
  - The pm-AMM gives a continuous price, buying and selling in both directions, and a defined payout.

[lib/transaction-builder.ts](lib/transaction-builder.ts) covers the full lifecycle:

- funding: `initializeBetVault`, `betCommit`
- trading: `launchBetVault`, `swap` (buy and sell YES and NO, with exact quotes including the 2% fee and slippage protection)
- close: `resolveBetVault`, `settleBetVault`, `claimBet`, `claimWinnings`, `refundBet`, `voidBetVault`

Every transaction is simulated before the wallet is asked to sign.

## Why Solana

A strategy across a network is several independent trades, and each leg is its own wallet-approved transaction. On Solana, a four-leg strategy costs a fraction of a cent and confirms in seconds. Outcome tokens are SPL tokens held in the participant's own wallet. The pm-AMM, USDC, Helius and the wallets people already use are all there.

## How it works

```mermaid
flowchart LR
  Client[Web · Telegram · Discord · Agent] --> App[Next.js on Vercel]
  App --> Service[Validated domain services]
  Service --> DB[(Postgres)]
  Service --> Journal[Transaction journal]
  Journal -->|simulated, exact transaction| Wallet[Participant's wallet]
  Wallet --> Chain[Solana · PREDICT pm-AMM · USDC]
  Chain -->|confirmed evidence| Journal
  Helius[Helius webhooks] -->|pool activity| Service
```

Solana is the source of truth for pool balances, outcome tokens and payouts. Sophia prepares and simulates each transaction, the participant's own wallet signs it, and Sophia applies the result only after it finds confirmed on-chain evidence. Sophia never holds a participant's key.

A keeper settles resolved pools and voids abandoned ones through PREDICT's permissionless steps. Telegram reminders reach people before their deadlines. Read more in [architecture](docs/architecture.md).

## On-chain

| | Address |
| --- | --- |
| PREDICT pm-AMM program | [`GV1FMGHR…TwN16y`](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) |
| Devnet USDC mint | [`3WQ8hCqT…mFPUMEWZ`](https://explorer.solana.com/address/3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ?cluster=devnet) |
| First Sophia pool (U.S.–China maritime fees) | [`7v7gNJhj…87CuPV`](https://explorer.solana.com/address/7v7gNJhjAmHi1fwzG3MzsiCWemxsvMTWRqBaMU87CuPV?cluster=devnet) |

### Traction, counted honestly

The public [traction page](https://www.sophiax402.dev/traction) counts real people separately from the team's own testing, and counts volume only from confirmed, funded activity on devnet.

To exercise every feature on the live app, the team runs clearly labelled test accounts:

- **Market creator:** "Claude (Sophia team)", wallet `BnmiGEG4iVdWkZWvo3V7VhdLXHLa9obDrinnmupgaaQ`. It created the 26 public markets for December 7 to 17, 2026, and opened their PREDICT pools through Sophia's transaction journal.
- **Test personas:** six profiles named "… (test)". They join markets, post and review evidence, propose relationships, form groups, follow networks, save strategies and back sides with devnet test USDC.

- **A complete market, end to end:** one QA market ran through every PREDICT step on devnet: funding, launch, trading, resolution, settlement and payout. The Explorer links are in [testing](docs/testing.md#a-complete-market-end-to-end).

This activity is QA, not user traction. The traction page and any figures we report exclude these wallets ([lib/traction.ts](lib/traction.ts)).

## Trust model and limits

- Sophia runs on Solana devnet with test USDC, which has no real value.
- PREDICT's Bet Vault resolution is performed by the market's creator or named resolver, with no oracle. Sophia requires published evidence before it prepares a resolution.
- For a combination, Sophia's server checks that every source market resolved as required. This is an application rule, not an on-chain cross-market oracle.
- A relationship between markets is a stated thesis, not proof of causation. A strategy groups separate trades and does not execute them atomically.
- What a real-money launch would need is set out in [mainnet readiness](docs/mainnet-readiness.md).

## Built during the hackathon

Everything in this repository was built during the hackathon; the first commit is dated December 3, 2026. Open-source components:

- the [`@pm-amm/sdk`](https://predict-pm-amm.dev/)
- the PREDICT quote helper in [lib/predict-helpers.ts](lib/predict-helpers.ts), adapted from the PREDICT SDK reference
- Next.js, React, `@solana/web3.js`, `@solana/spl-token` and `tweetnacl`

## Run locally

Requires Node.js 24 or newer.

```sh
npm ci
npm run configure:env
npm run dev -- --port 3000
```

Open <http://127.0.0.1:3000>. A local run uses SQLite; production uses Postgres.

```sh
npm run typecheck
npm test            # 84 service tests
npm run build
npx playwright install chromium
npm run test:e2e    # desktop and mobile browser tests
```

## Documentation

| | |
| --- | --- |
| [Why Sophia](docs/why-sophia.md) | The product thesis |
| [Reviewer walkthrough](docs/demo-script.md) | A five-minute tour of the live app |
| [Architecture](docs/architecture.md) | Authority, the money path, wallets, background work |
| [Technical guide](docs/technical-guide.md) | Code map and how to run the checks |
| [Market networks](docs/market-networks.md) | Dimensions, combinations, relationships |
| [Integrations](docs/integrations.md) | PREDICT, Helius, wallets, chat bets, Telegram, Discord, Pyth |
| [Security](docs/security.md) | Keys, privacy and the trust model |
| [Testing](docs/testing.md) | What is tested and what has been checked live |
| [Mainnet readiness](docs/mainnet-readiness.md) | What a real-money launch needs |

The [documentation index](docs/README.md) lists everything, including the event desk, lifecycles, the developer API and deployment.
