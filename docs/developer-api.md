# Sophia developer API v1

Create a key in **Profile → Your developer access**. Copy it when shown; the server retains only a SHA-256 hash. Maximum five active keys per profile, each expiring after 90 days. Revoke a key in the same panel. Keep keys on your server, outside browser bundles and URLs.

All calls use `Authorization: Bearer sophia_…`. Session cookies do not authenticate these endpoints. The limit is 60 requests per minute per key. Responses are private and not cached. API v1 is read-only and cannot submit, reveal, resolve, trade, or sign transactions.

| Endpoint | Required scope | Response |
| --- | --- | --- |
| `GET /api/v1/arenas?offset=0&limit=20` | `arenas:read` | Visible arena summaries and pagination; limit 1–100 |
| `GET /api/v1/arenas/{id}` | `arenas:read` | Question, rules, source reference, revealed predictions, evidence, Path, and resolution |
| `GET /api/v1/me` | `profile:read` | Token owner's profile and forecasting statistics |

The token owner's existing room permissions apply. Private rooms outside their membership return 404 on detail reads and never appear in the list. Invitation codes, encrypted payloads, and unrevealed prediction content are excluded. Illustrative detail records have `illustrative: true`. Reference prices are observations, not executable quotes.

Successful responses include `version: "1"` and `data`. Lists also include `pagination: {offset, limit, total, nextOffset}`. Errors use `{error: {code, message}}`, with HTTP 400 for invalid list parameters, 401 for missing/invalid/expired tokens or insufficient scope, 404 for unavailable rooms, and 429 for rate limiting.

```js
const response = await fetch(`${process.env.SOPHIA_URL}/api/v1/arenas?limit=20`, {
  headers: { Authorization: `Bearer ${process.env.SOPHIA_API_KEY}` },
});
if (!response.ok) throw new Error(`Sophia returned ${response.status}`);
const { data, pagination } = await response.json();
```

Key management is available only to same-origin signed-in web sessions at `/api/developer/keys`; a developer key cannot mint or revoke other keys.
