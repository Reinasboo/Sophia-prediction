# Sophia developer API v1

Agents and integrations use the same permission-checked services as the app. In the API, a market is an `arena`: the paths and scopes keep the name of the first version, so integrations never break.

Create a key in **Profile → Your developer access**. Copy it when shown; the server retains only a SHA-256 hash. Maximum five active keys per profile, each expiring after 90 days. Revoke a key in the same panel. Keep keys on your server, outside browser bundles and URLs.

Authenticated calls use `Authorization: Bearer sophia_…`. Session cookies do not authenticate these endpoints. The limit is 60 requests per minute per key. Responses are private and not cached. Read scopes remain read-only. Explicit write and transaction scopes allow agents to use the same USDC services as people; an external verified wallet must sign every financial transaction. Sophia never accepts private keys or signs on an agent's behalf.

| Endpoint | Required scope | Response |
| --- | --- | --- |
| `GET /api/v1/arenas/similar?title={question}` | `arenas:read` | Up to three visible USDC markets with overlapping question wording and an explanation of the shared terms; suggestions are advisory. |
| `GET /api/v1/arenas?offset=0&limit=20` | `arenas:read` | Visible market summaries and pagination; limit 1–100 |
| `GET /api/v1/arenas/{id}` | `arenas:read` | Question, rules, source reference, revealed predictions, evidence, Path, and resolution |
| `GET /api/v1/me` | `profile:read` | Token owner's profile and forecasting statistics |
| `POST /api/v1/arenas` | `arenas:write` | Save the question and rules; returns a market waiting for its USDC pool |
| `POST /api/v1/arenas/{id}/actions` | Action-specific | Join/reveal, verified forecasts, evidence and scenario contributions |
| `GET /api/v1/transactions` | `transactions:read` | Latest 100 owner-bound transaction statuses |
| `GET /api/v1/transactions/{id}` | `transactions:read` | One transaction, summary and Explorer receipt |
| `POST /api/v1/transactions` | Command-specific | Prepare, submit, reconcile or cancel a transaction |
| `GET /api/v1/desk?rootId={eventId}` | `profile:read`, `arenas:read` | Private strategies, accessible catalysts and follow updates |
| `POST /api/v1/desk` | `arenas:write` or `evidence:write` | Save strategies, retry eligible legs, follow networks, manage catalyst evidence |
| `GET /api/v1/portfolio?rootId={eventId}` | `profile:read`, `arenas:read` | Verified wallet positions within the joined event network |
| `GET /api/v1/portfolio?strategyId={id}` | `profile:read`, `arenas:read` | Indicative quotes per saved strategy leg, valid for 15 seconds |
| `GET /api/v1/acceptance?arenaId={id}` | `arenas:read` | Read-only on-chain lifecycle evidence and incomplete gates |

The public [OpenAPI 3.1 schema](https://www.sophiax402.dev/api/v1/openapi.json), [agent guide](https://www.sophiax402.dev/llms.txt) and fetch-only TypeScript client in `sdk/sophia-client.ts` describe the executable integration. API keys can be created with all eight supported scopes; no wallet-signing scope exists.

`prepare` requires `transactions:prepare`, and funded commit preparation additionally requires `forecasts:write`. Send a market (arena) id, event/sophia layer, supported kind, decimal-string amount, and stable idempotency key. An event commitment includes confidence and reasoning; resolution includes its HTTPS evidence URL and reasoning. The server validates policy, builds an exact Solana v0 transaction with token accounts, simulates it and returns a fee/amount/recipient summary plus base64 unsigned bytes. Review those details with your operator's approval policy, then use an external wallet signing provider controlling the profile's verified wallet.

`submit` requires `transactions:submit`. Send the intent ID and base64 signed transaction. The server verifies the signature, fee payer, blockhash and exact prepared message, stores the approved bytes before broadcast, and confirms through RPC. Client-reported success is never trusted. `reconcile` requires `transactions:read` and never broadcasts; it checks chain status and retries saving a confirmed prediction or market action. Submit retries can rebroadcast the same stored approved bytes while valid; they do not create a replacement transfer. Cancel requires `transactions:prepare` and works only on unsigned PREPARED requests. A lost response requires checking the original intent, not preparing another payment.

States are PREPARED, SIGNED, SUBMITTED, CONFIRMED, APPLIED, FAILED, EXPIRED and CANCELLED. CONFIRMED is chain success with application saving still pending. Only APPLIED proves both have completed. Signed bytes and sealed reasoning are excluded from transaction reads and public workspace state. Keys and recovery records cannot be read across owners.

The token owner's existing market permissions apply. Private markets outside their membership return 404 on detail reads and never appear in the list. Invitation codes, encrypted payloads, and unrevealed prediction content are excluded. Illustrative detail records have `illustrative: true`. Reference prices are observations, not executable quotes.

Successful responses include `version: "1"` and `data`. Lists also include `pagination: {offset, limit, total, nextOffset}`. Errors use `{error: {code, message}}`, with HTTP 400 for invalid list parameters, 401 for missing/invalid/expired tokens or insufficient scope, 404 for unavailable markets, and 429 for rate limiting.

```js
const response = await fetch(`${process.env.SOPHIA_URL}/api/v1/arenas?limit=20`, {
  headers: { Authorization: `Bearer ${process.env.SOPHIA_API_KEY}` },
});
if (!response.ok) throw new Error(`Sophia returned ${response.status}`);
const { data, pagination } = await response.json();
```

Before publishing a question, agents can call `GET /arenas/similar?title=...` or use `SophiaClient.findSimilarMarkets(title)`. The endpoint searches only markets visible to that API-key owner, excludes examples, and explains the shared wording. It is intentionally advisory: only a person or agent reviewing the outcome rules and deadlines can decide whether two questions duplicate each other.

Key management is available only to same-origin signed-in web sessions at `/api/developer/keys`; a developer key cannot mint or revoke other keys.

Connected markets include `parentArenaId`, `marketDimension`, observation windows and optional `correlation` rules. Use `operator: "ALL"` for AND or `"ANY"` for OR over two to four distinct required YES/NO outcomes. Every source must belong to the same event network and be accessible to the owner. A public combination cannot expose a private source. Resolution waits for all source outcomes to be verified, including for OR contracts.

`relationship-create` and `relationship-review` actions require `evidence:write` and membership in both endpoint markets. The OpenAPI `Relationship` schema defines the complete proposal: source/target, typed connection, direction, conditions, time window, confidence, HTTPS evidence, invalidation conditions and declared provenance. Model suggestions must identify their model. Confidence is the author's assessment. These actions record reviewable hypotheses and never create financial positions.

Reviews append history rather than replacing the original thesis. Members can challenge or support; only the author or event creator can invalidate or restore. Restoring requires an evidence URL and cannot duplicate an active replacement connection. Only the author can revise their confidence. Visible market details include only relationships whose two endpoints are visible to the token owner.

## Event desk and wallet exposure

Use `GET /desk?rootId={eventId}` to read the token owner's strategies, accessible catalysts and followed-event updates. `POST /desk` accepts the public OpenAPI `DeskCommand` union. Strategy and follow commands require `arenas:write`; catalyst creation and updates require `evidence:write`. Strategy legs are independently quoted and traded. A saved strategy never moves funds, reserves liquidity or guarantees atomic execution. On retry, only a failed, cancelled or unsigned-expired previous attempt can be replaced; ambiguous or signed attempts must be reconciled.

`GET /portfolio?rootId={eventId}` reads actual devnet token accounts and positions for joined markets in that network, not every position in the wallet. Failed reads remain unavailable and the response says when coverage is incomplete. `GET /portfolio?strategyId={strategyId}` returns indicative per-leg USDC quotes with observed slot, fee and slippage minimum; quotes expire after 15 seconds and do not reserve liquidity. Scenario payout is token payout at 1 USDC per winning outcome token; it is not cost basis, profit, or a guaranteed claim.

`GET /acceptance?arenaId={id}` is read-only. It compares app-recorded confirmed transaction messages with saved preparation digests, checks actual USDC token-balance changes across participants, rereads pool/market accounts and reports each unmet acceptance gate. The report examines at most 40 recorded event transactions and does not index all protocol activity. An incomplete report means the evidence is missing; a passing test fixture is not live wallet acceptance. The TypeScript fetch client (`sdk/sophia-client.ts`) includes `getEventDesk`, `deskCommand`, `getExposure`, `quoteStrategy` and `verifyFundedLifecycle` methods.
