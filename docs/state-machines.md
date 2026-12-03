# Runtime lifecycle and trust boundaries

The product has independent state machines for non-cash forecasts, PREDICT transactions, event resolutions, price rounds, and outbound deliveries. A successful points reveal does not imply that an on-chain market launched.

## Points arena

`COMMITMENT_OPEN` accepts one sealed original per member before `commitDeadline`, validates available points, and deducts the stake once. The reveal action verifies hashes, requires the minimum sample and eligible close/all-member condition, stores the weighted original snapshot once, and moves to `LIVE`.

`LIVE` means the original points convictions have revealed. A PREDICT market is available only if `marketAddress` and its verified chain state exist. An event becomes eligible for resolution after its published deadline; this eligibility is checked on the server rather than requiring a database maintenance edit.

An authorized evidence-backed resolution is immutable and creates a separate pending price round. The creator can propose a private-room result; non-private sources require a configured, wallet-verified resolver. Members may dispute within 24 hours. `DISPUTED` excludes results from forecasting scores. An independent authorized resolver can uphold the retained original decision or void it with an appended review and deterministic point reversal.

An expired unrevealed round can be `VOIDED` by its creator, returning stakes once. A completed market cannot be silently rewritten by creating another resolution.

## Price round

Resolution fixes `referenceTime`, asset, measurement window and prediction deadline. `PENDING` never substitutes an arbitrary price. An eligible server-fetched Pyth observation enables `OPEN` while submissions remain on time. One UP/DOWN forecast is permitted per member. Settlement waits for the full window, validates the reference and ending observations and rejects a changed original reference. `SETTLED` or `VOID` is final and moves the arena to `COMPLETED`. Equal prices void. Missing, stale, uncertain or mismatched observations remain pending or fail the request.

## Consequence rooms

Each related question has its own arena ID and `parentArenaId`. Creation checks access to the parent and requires membership. A consequence of a private arena must remain private. Membership, invitations, commitments, deadlines, result and scores are independent. The parent’s outcome never supplies a child’s result. Path scenario branches alone are unscored contributions; a linked consequence room is a separately scored forecast.

## Market observations

Only server-fetched source references may enter history. Entries retain source identity, timestamp and YES price; duplicate/out-of-order, post-deadline and closed-source observations are excluded. The opening observation remains fixed. Resolution freezes the last recorded eligible pre-deadline observation for crowd scoring. This recorded benchmark is not represented as a continuous feed or a guaranteed final market tick.

## Protocol transactions

Wallet operations construct and simulate actual PREDICT instructions, show a review, require wallet signing, submit and confirm, then verify the program, collateral, accounts, signer and resulting state before attaching references. Confirmed signatures are idempotency keys. Client requests cannot assign a market address as successful without verification. Full persisted pending/failed/expired intent recovery is still an open source requirement; current code must not be described as implementing that journal.

## Invitation and example boundaries

Invitation rotation is creator-only. It generates a new secret code with expiry/use limits; the former code no longer matches a room. A new membership consumes one use transactionally. Existing members can reopen without consuming another use. Expiry does not eject existing members.

Examples are excluded from the normal workspace and read-only on the server. Bookmarking and remixing are allowed. A remix creates a new private arena without original members, predictions, price history, resolution, protocol accounts, or announcement destinations.

## Delivery jobs

An explicit room-sharing action freezes approved destination IDs. Durable `PENDING` jobs are claimed transactionally as `SENDING`. A provider-confirmed message ID is required for `SENT`. Known rate limits return to `PENDING` with bounded backoff. Rejected messages become `FAILED`. Ambiguous network outcomes and abandoned sends become `UNKNOWN` and are held for review, preventing automatic duplicate delivery.
