# Connected trading desk

The Network tab combines an interactive market map with a member-only event desk. The map distinguishes parent/network structure from explicitly proposed relationships. Selecting a market reveals its recorded assumptions; opening it enters that market's existing USDC funding/trading workflow. Its place on the map never proves causation or available liquidity.

## Strategies

Members can save a private, immutable thesis containing two to six distinct USDC markets from one event network, a per-leg YES/NO outcome, exact six-decimal allocation and invalidation conditions. Each leg allocates 1–1,000 USDC, with a 1,000-USDC strategy total cap. Saving never transfers funds. Quotes read current protocol accounts, accrue reserves with the published pm-AMM math, include the 2% swap fee and show a 1% slippage minimum; they expire after 15 seconds. An unfunded, expired, disputed or unquotable leg stays unavailable.

Trades use the shared transaction journal and verified external wallet. Every leg requires its own review/signature and receives its own receipt. The server derives its idempotency key from strategy ID, leg ID and attempt number, regardless of a caller-supplied key. It validates the exact market, side, amount, owner and attempt. Reopening or changing client keys cannot buy a completed leg again. A signed/ambiguous request must be reconciled; only failed, cancelled or unsigned-expired requests can explicitly increment the attempt. Completed legs retain their status when another leg stops. There is no promise of atomic execution, shared collateral, guaranteed liquidity or automatic unwinding.

## Exposure

Exposure reads the profile's verified wallet on devnet. Each pool snapshot includes a confirmed slot, protocol-owned account discriminator/layout checks, collateral and market binding, current bet position and correctly owned YES/NO associated token accounts. Claimed/closed positions are not recreated from historical deposits. Unknown reads remain unavailable. A request checks at most 25 event/reaction pools in its network and explicitly marks incomplete coverage; this is not a wallet-wide index of unrelated markets or liquidity-provider positions.

The view groups holdings under their central event and shows shared declared relationships, actors and catalysts. It distinguishes reinforcing, opposing, two-sided and potentially contradictory directional exposures without asserting that an author-submitted relationship establishes a hedge. Scenario controls use manual outcomes for original markets, preserve verified resolved outcomes and derive combination results from their actual AND/OR source conditions. Disputed, missing or voided combinations are excluded. Gross scenario payouts cover outcome tokens at 1 USDC per winning token; pool-stake claims, cost basis, execution costs and P&L are separately excluded rather than invented.

## Catalysts and following

Catalysts identify an actor, expected action/decision, affected member markets, due time and HTTPS source. Authors/event creators can record occurrence/cancellation/remaining-upcoming updates with reasons and evidence. Actual occurrence time is explicit and cannot be in the future; posting time never substitutes for it. History retains previous sources and status records. Probability movement is displayed only when stored observations from the same source/market bracket the occurrence, with both timestamps. Temporal association is not claimed as causation.

Following creates a private in-app review cursor. Updates combine new evidence, relationship reviews/invalidation, catalyst changes and resolutions. The cursor retains event IDs at its millisecond boundary so a concurrent update is not silently marked read. Repeating a follow request preserves unread state. The screen reports total unread count and displays the latest 100; marking all reviewed explicitly acknowledges the current snapshot. No external Telegram/Discord message is sent by following. The existing shared revision stream refreshes mounted desks.

## Funded acceptance

The On-chain proof tab rereads protocol accounts and up to 40 application-recorded successful transaction messages from every participant in the event. It requires actual devnet creation, two-wallet funding on both sides, launch, a buyer outside the funding group, matching resolution, regular settlement and a positive USDC claim balance change. Each confirmed chain message must match the SHA-256 digest of the journal's prepared message and have successful confirmed RPC metadata. Commitment/buy debits must equal the recorded raw amount. Combination sources are also reread and checked under their published window rules. Missing RPC data or incomplete coverage keeps acceptance open.

The report is read-only and cannot replace the actual lifecycle. It reports unique observed wallets and verified app-recorded buy input volume; it does not claim mainnet usage, all external protocol trades, collected fees or a trustless event oracle. The generic PREDICT resolver authority remains in force.

Live audit on December 4 found one verified wallet, zero registered real pools, zero launched markets and zero applied financial transactions. That wallet had no devnet SOL or verified supported-USDC balance. The user is preparing two funding wallets and a third trader. This requirement remains open until their explicit wallet approvals produce verifiable receipts.

## Agent integration

`GET /api/v1/desk?rootId=…` and `GET /api/v1/portfolio?rootId=…` require `profile:read` plus `arenas:read`. Use `strategyId` instead of `rootId` on the portfolio endpoint to request per-leg quotes. `POST /api/v1/desk` uses the public `DeskCommand` schema: catalyst writes require `evidence:write`; strategy/follow/review-cursor writes require `arenas:write`. Existing transaction prepare/submit/reconcile scopes handle the same saved strategy legs, with `{strategy: {id, legId, attempt}}` in preparation. `GET /api/v1/acceptance?arenaId=…` requires `arenas:read` and still enforces membership. The public OpenAPI and fetch-only SDK expose these capabilities. No endpoint accepts private keys.
