# Sophia: hackathon submission text

## Short description (248 characters)

Sophia turns one news event into a network of connected prediction markets: what happens, who responds, what moves and what happens together. Each runs on PREDICT's pm-AMM on Solana, and friends can open a USDC bet with /bet in Telegram or Discord.

## Full description

### One event, multiple connected markets

A single headline never raises just one question. When the Federal Reserve meets, people want to bet on the decision, on whether a voter dissents, on what bitcoin does next and on where gold closes. Today each of those questions is a separate listing, often in a separate app. Most never attract enough liquidity to trade, and nothing shows how they relate.

**Sophia makes the event the market.** One news event becomes a readable network of connected prediction markets, organised in four dimensions:

1. **Event: what will happen?** The central outcome, for example "Will the Fed cut at its December 8–9 meeting?"
2. **Action: who will respond?** For example, "Will any FOMC voter dissent?"
3. **Consequence: what will move?** For example, "Will bitcoin trade above $48,000 on December 11?"
4. **Combination: what happens together?** An explicit contract over two to four source markets, with an ALL or ANY rule and a time window. For example, "The Fed cuts and bitcoin holds above $48,000."

Every node is a real market with its own rules, its own USDC pool, its own deadline and its own resolution. Sophia never merges pools, never promises a hedge and never claims that one outcome caused another.

### Connections people can inspect

Participants propose how markets relate: causal, conditional, correlated, contradictory or sequential. Each proposal carries a direction, a window, HTTPS evidence and a statement of exactly what would prove it wrong. Others can support or challenge it, and the review history stays attached. A relationship is a reasoning aid: it can never move funds or change a resolution.

### Forecasts that keep their first conviction

When someone takes a side, their original call and reasoning are sealed. Sophia stores a salted commitment hash, which can optionally be anchored on Solana with a memo, and reveals the reasoning only when the market's rules allow. Later updates ("Mindshift") and new evidence are appended to the history. They never rewrite the original forecast or its score, so a track record means something.

### Bets where friends already argue

Typing `/bet Will Arsenal beat Chelsea on Saturday? | 3d` in a Telegram group or `/prediction bet` in a Discord channel creates an invite-only USDC market on the same engine. Sophia posts a card image rendered on the server. As people pick sides, Helius webhooks report the pool activity and the card redraws in place with who is in and how much.

Telegram has no built-in Solana wallet, so Sophia connects Phantom and Solflare through their encrypted deep-link protocol (an X25519 key exchange, with an authenticated box around every message). Desktop users can scan a QR code instead. First-timers can start with an **instant test wallet**: it is created in their browser, its key never leaves the browser, and it refuses to sign anything that is not on devnet or does not use it as the fee payer. One tap adds test USDC and SOL for fees.

### Why it runs on PREDICT's pm-AMM

Connected markets multiply the liquidity problem. One event can produce a dozen long-tail markets. An order book needs active makers in each of them, and LMSR needs a subsidy from every creator. PREDICT's pm-AMM fixes this in two steps:

- **Funding sets the opening price.** Each market opens as a Bet Vault. Participants commit USDC to YES or NO, and those commitments set the opening price and seed liquidity at launch.
- **Liquidity follows the deadline.** Liquidity scales as `L_eff = L0·√(T−t)`, so liquidity providers face a uniform loss rate as resolution approaches, instead of the growing losses a constant-product pool suffers near expiry.

Unlike a parimutuel pool, participants get a continuous price and can sell before resolution. Every node in the network gets a price you can read and a position you can enter or exit.

### How it works under the hood

- **One set of services behind every surface.** The web app, the Telegram mini app, the Discord Activity, both chat bots and a public developer API with scoped keys all call the same permission-checked services. It is a Next.js application on Vercel, with Postgres on Supabase.
- **A transaction journal for every financial action.**
  1. The server builds and simulates the transaction, checks that the wallet can pay its fees, and binds it to an idempotency key.
  2. The participant signs in their own wallet.
  3. The server verifies the signature and the exact message bytes, submits the transaction, and reconciles it against confirmed chain state.
  4. If a broadcast is ambiguous, the server looks the transaction up rather than resending it blind.

  Sophia's server never requests or stores a participant's key.
- **PREDICT's lifecycle, checked before signing.** Commitments must close within 7 days and markets within 30, and Sophia rejects an impossible schedule before it reaches a wallet. Funding, launch, trading on the pm-AMM, then settlement by the named resolver, or a void.
- **A keeper for the steps anyone may take.** A scheduled job launches pools the team owns, and settles or voids markets through PREDICT's permissionless instructions. It never decides an outcome. Reminders reach participants by Telegram before their commitments close.
- **Helius** provides RPC and enhanced-transaction webhooks for live pool activity.
- **Fails closed.** A missing price, an ambiguous signature or an unclear transaction status stops the action and explains why in plain language. 84 service tests and 41 desktop and mobile browser test runs cover the failure paths as well as the happy ones.

### What is live today

- The product runs at **[sophiax402.dev](https://www.sophiax402.dev)** on Solana devnet with test USDC.
- Event networks across economics, politics, sport, entertainment, technology and weather open real pools through Sophia's transaction flow. Each pool links to Solana Explorer.
- The Telegram bot (@Sophiapredbot) and the Discord app take `/bet` commands.
- A public **[traction page](https://www.sophiax402.dev/traction)** counts real people separately from the team's own test wallets, and counts volume only from confirmed, funded activity. The same figures are available as JSON at `/api/traction`.

### What's next

Mainnet with real USDC, once the work in [docs/mainnet-readiness.md](mainnet-readiness.md) is in place:

- eligibility and compliance checks
- independent resolution and a dispute process with a bond
- an independent audit
- removal of the devnet-only test wallet

After that, the goal is networks opened by group chats, creators and newsrooms, wherever a headline starts an argument.

### Links

- App: https://www.sophiax402.dev
- Code: https://github.com/Reinasboo/Sophia-prediction
- Traction: https://www.sophiax402.dev/traction
- Pitch video and technical video: attached to this submission

### Built with

Solana, PREDICT pm-AMM (`@pm-amm/sdk`), USDC (devnet), Helius, Next.js, React, Postgres on Supabase, Vercel, Telegram Bot API and Mini Apps, Discord interactions and Activities, Phantom and Solflare deep links.
