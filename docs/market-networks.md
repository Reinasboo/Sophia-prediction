# Connected market networks

One event creates a network of independently funded USDC markets:

- **Event:** what happens next, such as whether tariffs take effect or China retaliates.
- **Action:** what an actor does in response, such as restrictions or a policy response.
- **Asset and consequence:** a measurable change, such as gold rising, the yuan weakening, or an economic indicator moving.
- **Correlation:** a combination of specific outcomes, directions and observation windows.

`/networks` is the discovery/creation surface. Every arena also has a Network tab. The centre event links to four dimension columns, each containing real accessible arenas and their actual setup/trading/resolution status. The tariffs example is explicitly educational and creates no fabricated positions, liquidity or activity. Adding a market opens the existing rules/review/USDC pool creation workflow with its parent and dimension preserved.

Each market retains its own membership, source, rules, observation start, deadline, funding, liquidity, USDC claims and outcome. Linking markets never moves collateral between pools. A connection expresses a thesis rather than proof of causation. Original gold/FX questions can use published human-verifiable data sources; the separate automated Pyth reaction feature currently supports BTC, ETH and SOL. A resolver still has to publish evidence and sign its protocol outcome.

## Combination contracts

The composer supports two conditions; the API supports two to four. A condition selects a specific original market and required YES/NO result. The immutable contract uses `operator: ALL` and an explicit `windowStart`/`windowEnd`, with the end equal to its event deadline. Each linked source's full observation window must fit inside that interval, and prediction commitments close before any source event deadline. A market cannot repeat a condition, nest a combination, link another event network, expose private sources publicly, or use sources the creator has not joined.

Every linked market must have a matching app/chain resolution for YES. Any verified opposing result makes the conjunction NO. Missing, disputed or voided source records block resolution; this check is independent of condition order. The server enforces the expected result before preparing a resolution transaction and before accepting the app result. The underlying generic PREDICT program delegates resolution to its published resolver; these application checks are not claimed to be an on-chain cross-market oracle. A resolver can use an external client, so the app continues to disclose controlled resolution and its evidence boundary.

Agents create the same contracts through `POST /api/v1/arenas`, using `marketDimension`, `parentArenaId`, optional `observationStart` and a `correlation` definition. Existing OpenAPI and transaction scopes cover their funding, trading, resolution and recovery. Detail/list APIs expose parent and dimension metadata only through their existing room-access checks.

## Verification

Service tests exercise independent pools, four dimensions, roots, privacy, duplicate conditions, cross-network rejection and deterministic combination results. Browser tests create a real persisted four-dimension network, inspect its conditions, run accessibility and overflow checks, and verify that Add action market opens the matching composer. Live funded acceptance is separately required; an unfunded card is never shown as tradable.
