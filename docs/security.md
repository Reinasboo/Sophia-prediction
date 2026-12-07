# Security and trust model

## Keys and money

- **No user keys on the server.** Sophia never requests, receives or stores a participant's secret key or seed phrase. Every financial action is signed in the participant's own wallet.
- **Exact transactions.** The server builds and simulates each transaction, records the digest of its exact message, and accepts a signature only for that message, owner and fee payer. A wallet that alters the transaction is rejected.
- **Chain-verified effects.** Application state changes only after confirmed chain evidence: success metadata, signer, program, accounts, mint and, for commitments and buys, the actual USDC balance change. A client's report of success is never trusted.
- **No double payments.** Each financial action has an idempotency key. A signed transaction is stored, encrypted, before broadcast, so a lost response is recovered by looking up the same transaction rather than by signing a second one. Parallel requests for the same commitment or pool are rejected.
- **Devnet guard.** Signing checks the devnet genesis hash, and a wallet-signed transaction is never sent to another cluster.
- **Instant test wallet** (devnet only). Its key is created and kept in the participant's browser. It refuses non-devnet networks and any transaction whose fee payer is not itself, and it signs only after Sophia's review and the server's simulation.
- **Team wallet.** `TEAM_WALLET_SECRET` is the team's own devnet operations key, held in the hosting secret store. It funds test top-ups, and the keeper uses it only for steps PREDICT opens to anyone (settle and void), plus launching pools the team owns. It never resolves markets.

## Sessions and requests

- Session cookies are HttpOnly and SameSite. Session tokens and wallet challenges are random, hashed in storage and expiring.
- Same-origin checks cover every application write and platform sign-in.
- Telegram requests are checked with HMAC (Mini App sign-in) and the webhook secret token. Discord requests are checked with Ed25519 signatures over the timestamp and body. Webhook update ids are de-duplicated.
- The Helius webhook requires a shared secret.
- Developer API keys are hashed, scoped, rate-limited (60 requests a minute), expire after 90 days and can be revoked. No key can sign a transaction.
- Bet-card image URLs are signed, so a card cannot be fetched by guessing an id.
- Wallet-relay replies are decrypted with a per-session X25519 key and bound to the relay and step ids. Tampered, stale and replayed replies are refused.

## Privacy

- **Sealed forecasts.** When a market uses sealed forecasts, the original answer, confidence and reasoning are hashed with a random salt (SHA-256) and encrypted at rest (AES-256-GCM). Responses omit both the plaintext and the encrypted payload until reveal.
- **Original records stay original.** Later updates (Mindshift, evidence) are appended and never change the first forecast or its score.
- **Private markets.** Every read is filtered by membership on the server. Invitation codes, encrypted payloads and unrevealed content never appear in public state, the developer API or the event stream.
- **Research consent.** Research sends only the metadata the participant consents to, and never forecasts or reasoning.

## What the operator can and cannot do

- The server holds the key that encrypts sealed forecasts. Sealing therefore stops early disclosure through the app, but it is not secrecy from the operator. A participant can anchor the commitment hash on Solana with a memo, so that it can be checked independently.
- **Resolution:** PREDICT's Bet Vault resolution is performed by the market's creator or named resolver, with no oracle. Sophia requires published evidence before it prepares a resolution. For a combination, it requires that every source market has resolved as the contract specifies. These are application rules, not an on-chain oracle.
- **Disputes:** the 24-hour challenge window and independent review cover the accuracy record only. They never reverse a final on-chain payout.
- **Money:** Sophia holds no participant funds and keeps no internal balance. USDC is the only currency, and this deployment uses devnet test USDC with no real value.

## Before real money

Real-money use needs:

- an independent audit of the transaction path
- independent resolution
- eligibility and compliance controls
- the removal of the devnet-only test wallet and the team top-up

All of this is listed in [mainnet readiness](mainnet-readiness.md).
