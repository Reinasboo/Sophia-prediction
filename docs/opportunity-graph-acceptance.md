# Opportunity trading implementation register

Source: the user-provided `Pasted text.txt` attachment, December 4, 2026, beginning “The additions I would seriously consider”. This extends the existing Sophia.pdf scope and supersedes a disconnected social-first product structure. Implementation evidence and live financial acceptance are separate.

## Connected market foundation

- [x] Event-centred discovery with distinct event, action, asset/consequence and correlation dimensions.
- [x] Separate USDC funding, liquidity, trading and claims for each real connected market.
- [x] Dedicated combination contract with explicit required YES/NO legs and immutable observation window; server policy checks source results together before preparing or recording resolution.
- [x] Missing, disputed, voided and conflicting app/chain source outcomes do not silently settle a combination.
- [x] Source windows, membership, privacy, duplicated conditions, nested combinations and cross-network references are validated.
- [x] Wallet/agent transaction preparation, external signing, exact-message verification and durable recovery share the existing PREDICT integration.

## Relationship engine and graph intelligence

- [x] Explicit source/target edges: causal hypothesis, conditional, correlated, contradictory and sequential.
- [x] Direction, conditions, observation window, author-assessed confidence, declared provenance, supporting evidence and invalidation conditions for every edge.
- [x] Distinguish human submissions, declared data-derived assessments and model suggestions; declarations are not presented as independently verified facts.
- [x] Inspect, support, challenge, invalidate and restore relationships with retained review history and explicit invalidation scenarios.
- [ ] Historical relationship analytics with actual sample counts and minimum-evidence boundaries.
- [x] Duplicate-market advisory with exact/near wording matches and explicit shared-term reasons; publishing stays available because similar wording is not proof of the same outcome.
- [ ] Freshness and resolution quality indicators derived from available evidence.

## Trading and risk

- [x] Dedicated combination composer supports AND/OR over required YES/NO outcomes, including neither (AND NO/NO) and asymmetric combinations (AND YES/NO).
- [ ] Precisely defined conditional/refund and sequential payoff instruments with reliable occurrence-time data and complete settlement support.
- [ ] Sequential contracts require trustworthy event occurrence timestamps; resolution-posting times are not represented as occurrence times.
- [x] Real exposure map reads the connected wallet's verified devnet positions and groups them by common event, actor, catalyst and declared relationship, including reinforcing/opposing directions and scenario payouts. Coverage limits and unavailable reads are explicit.
- [x] Multi-market strategy builder stores per-leg USDC allocations, fetches independent expiring quotes, routes each leg through external-wallet signing, and preserves partial execution/retry state. It does not claim atomic execution.
- [x] Executable quote details include fee, average price, impact, minimum output, observed slot and a 15-second expiry; markets without verified executable liquidity are marked unavailable.
- [ ] Continuous midpoint history, independently verified depth and complete market-freshness scoring.

## Monitoring and product integration

- [x] Follow event networks and review relationship changes, evidence, catalysts and resolutions from a durable personal cursor.
- [x] Relationship/catalyst change alerts retain their reason and timestamp; catalyst-linked probability movement is reported only when before/after observations share the same source identity.
- [ ] Organise the experience around Discover → Explore → Construct → Trade → Monitor → Resolve and learn, reusing existing Path, Mindshift, evidence and group conviction.
- [x] Scoped agents can propose/review relationships, manage strategies/catalysts/follows, read network exposure and obtain quotes through the same validation and access services as the web app; executable OpenAPI and client docs are published.

## Implementation evidence

- Similar-market advisory: `lib/market-similarity.ts`, `components/create-arena.tsx`, `app/api/v1/arenas/similar/route.ts`, `tests/market-similarity.test.ts`, `tests/developer-api.test.ts`, `tests/e2e/market-similarity.spec.ts`.
- Exposure, multi-market strategy and catalyst desk: `lib/portfolio.ts`, `lib/trading-desk.ts`, `components/network-desk.tsx`, `tests/portfolio.test.ts`, `tests/trading-desk.test.ts`, `tests/e2e/network-desk.spec.ts`.
- Agent access: `app/api/v1/openapi.json/route.ts`, `sdk/sophia-client.ts`, `docs/developer-api.md`, `public/llms.txt`, `tests/e2e/agents.spec.ts`.

The checked software flows are not evidence of funded acceptance. Live wallet signing, fills, settlement, payout and Explorer receipts remain open in the separate acceptance section below.

## Live acceptance

- [ ] A complete user-approved funded PREDICT lifecycle: creation, multi-user funding, launch, outside trade, resolution, settlement, USDC claim and Explorer receipts.
- [ ] A separately funded combination market resolves from its verified source outcomes and produces a real claim.
- [ ] Real external users/trades/volume/fees are measured from attributable on-chain transactions, with devnet/internal traffic clearly separated.
- [ ] Native Telegram/Discord acceptance, reliable price observations and public submission materials.

Current linked-contract resolution is a server policy enforced before signing preparation and app acceptance. Generic PREDICT pools retain their published resolver authority; this is not represented as a new trustless cross-market oracle. Unsupported instruments remain unoffered until their payoff, data, liquidity and settlement are implemented and tested.
