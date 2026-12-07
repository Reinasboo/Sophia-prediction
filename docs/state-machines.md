# Lifecycles

USDC is the only participation currency, and Solana devnet is the active network. Sophia keeps no internal balance and issues no rewards.

## Market and pool

```mermaid
stateDiagram-v2
  [*] --> Saved: question and rules saved
  Saved --> Funding: creator opens a Bet Vault
  Funding --> Trading: funding closes, minimum met, creator launches
  Funding --> Refunded: funding fails, committers refund
  Trading --> Resolved: deadline passes, resolver signs the outcome
  Resolved --> Settled: settle (anyone), winners claim
  Trading --> Voided: unresolved after the grace period, void (anyone)
  Voided --> Settled: committers reclaim pro rata
```

1. **Saved.** Saving a question creates a market that is waiting for its pool. The creator opens a PREDICT Bet Vault. Sophia checks its settings and freezes the on-chain deadlines when the pool is attached:
   - a name bound to the market id
   - the test-USDC mint
   - a 2 USDC launch minimum
   - a liquidity allocation capped by the protocol
   - creator resolution authority
   - a 300-second unresolved grace period
2. **Funding.** Members commit USDC to YES or NO, and each commitment records their original forecast. Before the wallet is asked, the server checks membership, wallet, rules and deadline. After confirmation, it checks:
   - the devnet genesis hash
   - pool ownership and mint
   - the signer
   - the exact SDK instruction accounts and data
   - side, amount and time

   A private receipt for the signature is consumed in the same database transaction that stores the forecast, so one payment can never fund a second market, side or layer. The creator can also seed both sides evenly so the pool can launch near 50%. Seeds are not forecasts.
3. **Launch.** After funding closes with the minimum met, the creator launches. The commitments set the opening price and seed liquidity. A team-owned pool is launched by the keeper.
4. **Trading.** Anyone with a verified wallet can buy and sell YES and NO on the pm-AMM, without joining the forecasting group.
5. **Resolution.** After the deadline, the creator or named resolver signs the outcome and publishes evidence. Sophia checks the market's actual outcome on chain before recording the result.
6. **Settlement.** Settling is open to anyone (the keeper does it). Committers claim with `claimBet`, and outside traders redeem outcome tokens with `claimWinnings`. Sophia never computes a competing payout.
7. **Failure paths:**
   - A pool whose funding fails refunds with `refundBet`.
   - A launched market left unresolved past its end plus the grace period can be voided by anyone, and committers then reclaim pro rata.
   - Voiding a market's accuracy record in the app never claims that funds moved.

Public markets appear in Discover as soon as they are published, labelled with their real state ("Needs a USDC pool", "Funding open", "Trading", "Resolved" and so on). Trading controls appear only once the launch is confirmed on chain.

## Price-reaction round

After an event resolves, a separate USDC pool can ask whether a price goes UP (YES) or DOWN (NO) over a set window.

- **Timing:** the verified on-chain funding cutoff fixes both the prediction deadline and the start of the Pyth measurement. Commitments are funded separately and cannot reuse an event receipt.
- **Outcome:** the server compares eligible Pyth observations at the frozen times exactly. Equal prices void the round, and missing observations leave it pending.
- **Payout:** the creator confirms the outcome on chain, and participants claim.

## Linked markets

- **Own identity:** each action, consequence or combination market has its own id and a link to its parent (`parentArenaId`).
- **Creating one:** requires access to the parent. A child of a private market stays private.
- **Independence:** membership, invitations, commitments, deadlines, results and scores are all independent, and the parent's outcome never supplies a child's result.

## Transactions

`PREPARED → SIGNED → SUBMITTED → CONFIRMED → APPLIED`, with `FAILED`, `EXPIRED` and (unsigned only) `CANCELLED` branches.

- **Prepare.** The server validates the market and wallet, builds exact PREDICT instructions and token accounts, checks the wallet has SOL for fees, simulates, and freezes the v0 message and its blockhash lifetime.
- **Submit.** The server verifies the signature, the exact message, the fee payer and the cluster, then stores the signed bytes (encrypted) before broadcasting.
- **Reconcile.** The server reads confirmed RPC status and applies the effect once. A client status is never accepted as proof.

The same idempotency key returns the same intent. Resubmitting sends the same approved transaction, so it can never execute as a second payment. Signed bytes are removed after the effect is applied.

## Invitations and examples

- Only the creator can rotate an invitation. A new code has its own expiry and use limit, and the old code stops working.
- Joining consumes one use transactionally, while existing members can reopen without using another.
- Examples are excluded from the workspace and read-only on the server.
- A remix creates a new private market without the original's members, forecasts, history, resolution or pool.

## Announcement jobs

Sharing a market to connected chats freezes the approved destination ids.

- Jobs move from `PENDING` to `SENDING`, then to `SENT` only with a message id confirmed by the provider.
- A known rate limit sends a job back to `PENDING` with bounded backoff.
- A rejected message becomes `FAILED`.
- An ambiguous outcome becomes `UNKNOWN` and is held for review, never sent twice automatically.
