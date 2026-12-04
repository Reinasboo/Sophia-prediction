# Connected market networks

One event creates a network of independently funded USDC markets:

- **Event:** what happens next, such as whether tariffs take effect or China retaliates.
- **Action:** what an actor does in response, such as restrictions or a policy response.
- **Asset and consequence:** a measurable change, such as gold rising, the yuan weakening, or an economic indicator moving.
- **Correlation:** a combination of specific outcomes, directions and observation windows.

`/networks` is the discovery/creation surface. Every arena also has a Network tab. The centre event links to four dimension columns, each containing real accessible arenas and their actual setup/trading/resolution status. The tariffs example is explicitly educational and creates no fabricated positions, liquidity or activity. Adding a market opens the existing rules/review/USDC pool creation workflow with its parent and dimension preserved.

New arenas default to public USDC markets. Creators can still choose invite-only visibility, or publish an existing private USDC arena from its detail page. Public markets appear in Discover as soon as they are published, including while pool setup or funding is in progress. Opening a listing does not imply trading is active: the verified pool lifecycle controls funding, launch and trade actions. Private markets remain filtered from public state.

Verified wallets can buy, sell and redeem outcome tokens in public markets without joining the forecasting group. Group membership is still required for the original forecast, evidence contributions and private market access. Active trading controls are expanded by default. Funding totals for YES and NO are displayed separately so creators can see whether opening odds are viable.

New markets default to open original forecasts: the answer, confidence and reasoning become visible on submission. Creators can explicitly select sealed forecasts before creation. Existing arenas without a forecast visibility setting retain their sealed behavior; publishing a private arena does not reveal previously sealed submissions. Both modes preserve the original hash and timestamp, with group snapshots frozen through the existing reveal lifecycle. Forecast visibility does not change the underlying pool's on-chain funding cutoff.

Each market retains its own membership, source, rules, observation start, deadline, funding, liquidity, USDC claims and outcome. Linking markets never moves collateral between pools. A connection expresses a thesis rather than proof of causation. Original gold/FX questions can use published human-verifiable data sources; the separate automated Pyth reaction feature currently supports BTC, ETH and SOL. A resolver still has to publish evidence and sign its protocol outcome.

## Combination contracts

The composer supports two conditions; the API supports two to four. A condition selects a specific original market and required YES/NO result. The immutable contract uses `operator: ALL` (AND) or `ANY` (OR) and an explicit `windowStart`/`windowEnd`, with the end equal to its event deadline. Neither is AND over NO/NO; an asymmetric contract can require YES on A and NO on B. Each linked source's full observation window must fit inside that interval, and prediction commitments close before any source event deadline. A market cannot repeat a condition, nest a combination, link another event network, expose private sources publicly, or use sources the creator has not joined.

Every source must have a matching app/chain resolution before settlement. AND requires every specified result; OR requires at least one. Missing, disputed, voided or conflicting source records block resolution independently of leg order. The server enforces the expected result before preparing a resolution transaction and before accepting the app result. The underlying generic PREDICT program delegates resolution to its published resolver; these application checks are not claimed to be an on-chain cross-market oracle. A resolver can use an external client, so the app continues to disclose controlled resolution and its evidence boundary.

## Typed relationship engine

The network also records explicit directed hypotheses: causal, conditional, correlated, contradictory and sequential. Every proposal contains its source/target markets, direction, conditions, relevant window, author-assessed confidence, HTTPS evidence, declared provenance and invalidation conditions. Both endpoints require membership and must share a root network. Duplicate active connections are rejected. Data-derived and model-suggested origins are declarations, not independently verified badges; a model suggestion must identify its model.

Members of both endpoint markets can support or challenge a connection. Only its author or the event creator can invalidate/restore it, restoration needs new source evidence, and only the author can revise their confidence. Original definitions remain unchanged; reviews append an attributed timestamped history. Access-filtered graph/API responses expose relationships only when both source markets are available. These hypotheses never create bets, change a resolution, or establish causation by themselves.

Agents create the same contracts through `POST /api/v1/arenas`, using `marketDimension`, `parentArenaId`, optional `observationStart` and a `correlation` definition. Existing OpenAPI and transaction scopes cover their funding, trading, resolution and recovery. Detail/list APIs expose parent and dimension metadata only through their existing room-access checks.

## Verification

Service tests exercise independent pools, four dimensions, roots, privacy, duplicate conditions, cross-network rejection and deterministic combination results. Browser tests create a real persisted four-dimension network, inspect its conditions, run accessibility and overflow checks, and verify that Add action market opens the matching composer. Live funded acceptance is separately required; an unfunded card is never shown as tradable.
