# Why Sophia

## One event, understood as a network

Important events rarely produce one isolated question. A policy decision can prompt a response, move an asset, affect an institution and combine with other outcomes over a defined period. Sophia makes that wider opportunity visible in one place.

The event is the organizing object. Around it, participants can create and explore four distinct market dimensions:

1. **Event — what will happen?** The central event and direct outcomes.
2. **Action — what will an actor do?** Government, company, institution or individual response.
3. **Consequence — what will move or change?** Assets, policy, indicators or measurable activity.
4. **Combination — what happens together, in which direction, and within what window?** Explicit contracts over multiple outcomes.

For example, “US announces new tariffs on China” can connect markets about retaliation, restrictions, a Federal Reserve response, gold, the yuan, and gold rising while the yuan weakens within a defined window. The example explains the model; it does not imply that every market or pool exists.

## From separate questions to a usable opportunity map

The network gives participants a shared frame to inspect a thesis across distinct markets. They can review evidence-backed relationships, record what would invalidate a view, compare wallet exposure, save a multi-market strategy and follow catalysts as they unfold.

The graph is a reasoning surface. Each market keeps its own question, rules, participants, collateral, deadline and resolution. A relationship does not move funds, promise a hedge or prove causation. A strategy is a plan whose legs are executed and settled independently.

## A record that preserves first conviction

Sophia separates the original forecast from later thinking. The original answer, confidence and written reasoning are sealed until reveal. Its salted commitment hash provides a verifiable record; optional Solana memo proofs can anchor that hash on chain. Evidence and Mindshift updates append to the history without rewriting the original prediction or its score.

Group conviction, crowd reference and consequence forecasts remain distinguishable. Reviewers can see which signal is being compared, how much evidence supports it and how many resolved examples inform a score.

## Relationships have explicit meaning

Sophia records relationships as attributed hypotheses: causal, conditional, correlated, contradictory or sequential. A proposal carries its direction, conditions and window, author-assessed confidence, HTTPS evidence and invalidation conditions. Members can support or challenge it; review history remains attached to the original proposal.

This makes a market connection inspectable instead of decorative. The visual network distinguishes event structure from proposed relationships. These hypotheses cannot alter resolution or financial state.

## Combinations express a testable thesis

A combination defines two to four source markets, a required YES or NO outcome for each, an `ALL` or `ANY` operator and a bounded observation window. The application checks source eligibility and requires matching outcomes before settlement. Missing, disputed, voided or conflicting sources keep the combination unresolved.

## Why the network runs on the pm-AMM

Connected markets multiply the liquidity problem. One event can produce a dozen action, consequence and combination markets, and most of them are long-tail. An order book needs active makers in each one, and LMSR needs a subsidy from every creator. Neither scales to markets that any participant can open.

PREDICT's pm-AMM solves this in two steps:

- **Funding sets the opening price.** Each market opens as a Bet Vault. Participants commit USDC to YES or NO, and those commitments set the opening price and seed liquidity at launch.
- **Liquidity follows the deadline.** Liquidity scales as `L_eff = L0·√(T−t)`, so liquidity providers face uniform loss-versus-rebalancing as resolution approaches. A constant-product pool instead exposes them to growing losses near expiry.

Unlike a parimutuel pool, participants get a continuous price and can sell before resolution. That is what a reasoning surface needs: every node in the network has a price you can read and a position you can enter or exit.

## Built around consequential boundaries

- Each market has its own USDC pool, liquidity, membership, deadline and resolution.
- A multi-market strategy is saved privately. Every leg receives a separate quote, review, signature and receipt; execution is not atomic.
- Exposure is calculated from verified protocol accounts for the connected wallet and the requested event network. Unknown reads remain unavailable.
- Catalyst records retain source, expected timing, actual occurrence time and update history. A timeline association is not presented as causation.
- The API, web application, Telegram entry point and Discord Activity use shared permission-checked services.
- Financial transactions are prepared for an external wallet and checked against confirmed chain evidence. Sophia does not request or store users' secret keys.

Sophia's distinction is the combination of event-level context, explicit relationship evidence, preserved original conviction, and real market boundaries. It helps people reason across connected opportunities while keeping each decision and its evidence accountable.

## Product scope

Sophia is a Solana devnet prediction-market product using USDC test tokens. Its design and implementation do not imply real-money value, guaranteed liquidity, trustless event resolution, or mainnet availability. What has been checked on the live deployment is in [testing and verification](testing.md), and what a real-money launch needs is in [mainnet readiness](mainnet-readiness.md).
