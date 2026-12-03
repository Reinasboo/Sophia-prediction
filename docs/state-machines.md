# Runtime lifecycle and trust boundaries

USDC is the only participation currency, following the user’s December 3, 2026 instruction. Solana devnet is the active network. No internal spendable balance or reward currency exists. Earlier point records remain historical and cannot receive new stakes.

## Event pool

Saving a question creates a USDC arena awaiting pool setup. The creator creates a PREDICT Bet Vault v2 with the arena-bound name, configured test-USDC mint, 2 USDC launch minimum, 50% liquidity allocation (protocol-capped), creator resolution authority, and 300-second unresolved grace period. The server validates these settings and freezes the on-chain deadlines at attachment.

`COMMITMENT_OPEN` accepts one immutable original per member. Before the wallet request, a server preflight checks membership, wallet, rules and deadline. After confirmation, the server checks devnet genesis, pool ownership and mint, wallet signer, exact SDK instruction accounts/data, side, amount and transaction time. A private signature receipt is consumed in the same database transaction that stores encrypted reasoning. Replay cannot fund another account, arena, side or layer. Retrying the same saved original is idempotent. Browser storage retains a submitted transaction while its prediction is being saved; it never retries by automatically paying again.

Reveal validates hashes and minimum participation and freezes the original USDC-weighted snapshot. `LIVE` indicates revealed reasoning, while `marketAddress` separately identifies a verified launched market. The creator launches after funding closes and the minimum is reached. Public Discover lists only launched USDC markets; private rooms retain membership access. Blockchain transactions are always public.

After expiry, the creator signs the protocol resolution and submits evidence. The server checks the actual market outcome before setting the immutable app resolution. Winners claim their share through `settleBetVault` and `claimBet`; outside traders redeem outcome tokens separately. The app never calculates or credits a competing cash ledger. Disputes pause accuracy scoring and allow an independent review of the accuracy record; they cannot reverse a final chain payout.

Failed funding can be refunded through `refundBet`. A launched but unresolved market can be voided after its end plus the 300-second grace period; committers then request pro-rata refunds with `claimBet`. Single-sided outside outcome tokens have no void refund. An app-level room void never claims that funds have been returned.

## Reaction pool

Event resolution enables a separate USDC reaction pool. Its creator sets up a 180-second commitment window; the verified on-chain funding cutoff fixes both the prediction deadline and Pyth measurement start. Its market ends one configured measurement window later. UP maps to YES, DOWN to NO. These are separately funded commitments and cannot reuse an event receipt.

The server obtains eligible Pyth reference/ending observations at the frozen timestamps, validates confidence/freshness, and compares prices exactly. Equal prices produce an accuracy VOID; missing observations leave the result pending. Publishing the price result does not itself settle funds. The creator must confirm that outcome on-chain, prepare settlement, and each participant claims USDC. A price tie uses the protocol’s overdue-void path after its grace period, never an invented instant refund. Pyth HTTP 429 remains an external live acceptance blocker.

## Consequence rooms

Each related question has its own arena ID and `parentArenaId`. Creation checks access to the parent and requires membership. A consequence of a private arena must remain private. Membership, invitations, commitments, deadlines, result and scores are independent. The parent’s outcome never supplies a child’s result. Path scenario branches alone are unscored contributions; a linked consequence room is a separately scored forecast.

## Market observations

Only server-fetched source references may enter history. Entries retain source identity, timestamp and YES price; duplicate/out-of-order, post-deadline and closed-source observations are excluded. The opening observation remains fixed. Resolution freezes the last recorded eligible pre-deadline observation for crowd scoring. This recorded benchmark is not represented as a continuous feed or a guaranteed final market tick.

## Protocol transactions

Wallet operations construct and simulate actual PREDICT instructions, show a review, require wallet signing, submit and confirm, then verify the program, collateral, accounts, signer and resulting state before attaching references. Confirmed signatures are idempotency keys. Client requests cannot assign a market address as successful without verification. Submitted prediction and pool-creation transactions are retained in browser storage for safe save/attach retries. A server-managed journal covering every possible wallet/RPC interruption is still a separate open requirement.

## Invitation and example boundaries

Invitation rotation is creator-only. It generates a new secret code with expiry/use limits; the former code no longer matches a room. A new membership consumes one use transactionally. Existing members can reopen without consuming another use. Expiry does not eject existing members.

Examples are excluded from the normal workspace and read-only on the server. Bookmarking and remixing are allowed. A remix creates a new private arena without original members, predictions, price history, resolution, protocol accounts, or announcement destinations.

## Delivery jobs

An explicit room-sharing action freezes approved destination IDs. Durable `PENDING` jobs are claimed transactionally as `SENDING`. A provider-confirmed message ID is required for `SENT`. Known rate limits return to `PENDING` with bounded backoff. Rejected messages become `FAILED`. Ambiguous network outcomes and abandoned sends become `UNKNOWN` and are held for review, preventing automatic duplicate delivery.
