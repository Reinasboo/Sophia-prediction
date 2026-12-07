# Connected market networks

One event anchors a network of independently funded USDC markets, organised in four dimensions:

| Dimension | Question | Example (Fed, December 2026) |
| --- | --- | --- |
| **Event** | What will happen? | Will the Fed cut at its December 8–9 meeting? |
| **Action** | Who will respond, and how? | Will any FOMC voter dissent from the decision? |
| **Consequence** | What will move or change? | Will bitcoin trade above $48,000 on December 11? |
| **Combination** | What happens together, within what window? | The Fed cuts and bitcoin holds above $48,000 by December 11 |

## Where networks appear

- **Discover:** the spotlight puts one event network in focus at a time, moving every five minutes, and shows its connected markets by their real state.
- **Market networks (`/networks`):** browse every network and add to one.
- **Network tab:** every market has one. It shows the central event and its four dimensions, with each market's actual status: needs a pool, funding open, trading, resolved or voided.

Adding a market from a network opens the normal creation and review flow, with the parent and dimension already filled in. A new market then needs its own USDC pool.

## Every market stays independent

Each market keeps its own:

- membership
- source and rules
- observation start and deadline
- funding, liquidity and USDC claims
- outcome

Linking markets never moves collateral between pools. A connection expresses a thesis, not proof of causation.

- **Visibility:** new markets are public by default. Creators can choose invite-only, or publish a private market later.
- **Trading:** anyone with a verified wallet can buy and sell YES and NO in a public market. Joining the forecasting group is needed only for original forecasts, evidence and private access.
- **Forecasts:** they are open by default, so the answer, confidence and reasoning are visible on submission. A creator can choose sealed forecasts before creating the market. Both modes keep the original hash and timestamp.

## Combinations

A combination market specifies:

- two to four source markets from the same network, each with a required YES or NO
- an `ALL` (AND) or `ANY` (OR) operator
- an observation window that contains every source's own window

The creation form offers two conditions, and the API accepts up to four. Asymmetric combinations are allowed, such as YES on A and NO on B. A combination cannot:

- repeat a condition
- nest another combination
- link markets from another network
- expose a private source publicly
- use sources its creator has not joined

To resolve, every source needs a matching verified result. ALL requires every specified result, and ANY requires at least one. A missing, disputed, voided or conflicting source blocks resolution. Sophia enforces this before it prepares a resolution transaction and before it records a result.

PREDICT itself has no cross-market oracle, so these are application checks. The resolver still signs the outcome and publishes evidence.

## Relationships between markets

Beyond the network structure, members can propose explicit, directed hypotheses of five types: **causal**, **conditional**, **correlated**, **contradictory** and **sequential**. Each proposal records:

- its source and target markets, and its direction
- its conditions and time window
- the author's confidence
- HTTPS evidence
- what would prove it wrong (invalidation conditions)
- its declared provenance (human, data or model; a model suggestion must name its model)

Members of both markets can support or challenge a proposal, and those reviews are appended to its history.

- **Who can change what:** only the author or the event's creator can invalidate or restore a relationship, and restoring requires new evidence. Only the author can revise the confidence.
- **What it cannot do:** a relationship never creates a bet, changes a resolution or establishes causation.
- **Visibility:** relationships appear only where both markets are visible to the viewer.

## For agents

Agents create the same contracts through `POST /api/v1/arenas`, using:

- `marketDimension`
- `parentArenaId`
- an optional `observationStart`
- a `correlation` definition

See the [developer API](developer-api.md).

## Tests

Service tests cover:

- independent pools across the four dimensions
- roots and privacy
- duplicate conditions
- rejection of links across networks
- every AND and OR truth table, including asymmetric requirements

Browser tests build a persisted four-dimension network, inspect its conditions, run accessibility and overflow checks, and check that adding an action market opens the matching form.
