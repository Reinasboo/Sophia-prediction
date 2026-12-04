# Sophia

**One event. Multiple connected markets.**

[Open Sophia](https://www.sophiax402.dev) · Solana devnet · USDC

Sophia is a multiplayer prediction-market product built around the way real events unfold. It connects forecasts about what happens, who responds, what changes, and which outcomes arrive together—while preserving independent rules, USDC pools and resolution for every market.

## The opportunity network

![Sophia's connected market network on desktop](docs/screenshots/event-network-desktop.png)

*Connected event network from an illustrative acceptance workspace.*

![Sophia's connected market network on mobile](docs/screenshots/event-network-mobile.png)

*The same illustrative workspace at a mobile viewport.*

Each event opens four distinct market dimensions:

| Dimension | The question |
| --- | --- |
| **Event** | What will happen? |
| **Action** | What will an actor do in response? |
| **Consequence** | What will move or change? |
| **Combination** | Which outcomes happen together, in what direction, and within what window? |

Participants can inspect evidence-backed relationships, map their connected-wallet exposure, save multi-market strategies, monitor catalysts, and follow updates. A relationship is an explicit thesis—not proof of causation. A strategy organizes separate positions; it does not transfer funds or promise atomic execution.

## What makes Sophia distinct

Prediction markets usually begin and end with an isolated question. Sophia makes the event itself the workspace. It preserves the original forecast and its timestamp, then lets participants reason across the event's response, consequences and combinations. The result is a more legible opportunity network: users can see how their thesis is structured, what evidence supports it, what could invalidate it and how the markets remain financially independent.

Original conviction, crowd reference, later updates and consequence scores remain separate. This gives participants a durable record of what they first believed without retroactively rewriting their forecast when new information arrives.

Read the full [product thesis](docs/why-sophia.md), [architecture](docs/architecture.md) and [technical guide](docs/technical-guide.md).

## Product capabilities

- Responsive discovery, event workspaces, invitation-only rooms and connected-market maps.
- Evidence-backed relationships with typed hypotheses, support/challenge, confidence, invalidation conditions and review history.
- Combination markets with explicit YES/NO source outcomes, `ALL`/`ANY` logic and defined observation windows.
- Private strategies, wallet-scoped exposure, catalyst monitoring, followed-event updates and lifecycle evidence.
- Open original forecasts by default, optional sealed group forecasts, cryptographic commitment receipts, immutable snapshots and append-only Mindshift history.
- Solana devnet USDC pools with wallet-reviewed transactions, transaction reconciliation and on-chain settlement evidence.
- Telegram and Discord entry points sharing permission-checked product workflows.
- A versioned developer API and fetch-only TypeScript SDK for agent access.

## System design

```mermaid
flowchart LR
  Client[Web · Telegram · Discord · Agent] --> App[Next.js application]
  App --> Service[Validated domain services]
  Service --> DB[(Shared PostgreSQL runtime)]
  Service --> External[Provider adapters]
  Service --> Journal[Transaction journal]
  Journal --> Wallet[User's external wallet]
  Wallet --> Chain[Solana devnet · PREDICT · USDC]
  Chain -->|confirmed evidence| Journal
```

The application is authoritative for social records and workflow state. Solana is authoritative for pool balances, outcome tokens and financial settlement. Sophia prepares transactions for explicit wallet approval, then checks confirmed chain evidence before applying results. See [architecture](docs/architecture.md) for full trust boundaries and lifecycle details.

## Run locally

Requirements: Node.js 24 or newer. Node 26 was used for the recorded verification.

```sh
npm ci
npm run configure:env
npm run dev -- --port 3000
```

Open <http://127.0.0.1:3000>. Add provider credentials to `.env.local` only for the integrations you want to exercise. Keep secrets out of source control, screenshots, logs and support requests.

Run a production build locally:

```sh
npm run build
npm run start -- --port 3000
```

Hosted production uses shared PostgreSQL. An explicitly local run uses SQLite WAL. Switching stores does not automatically copy existing data. See [deployment and operations](docs/deployment.md).

## Quality and acceptance

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The latest recorded acceptance run passed 62 service tests and 39 browser cases, with one desktop-only mobile navigation case skipped. Coverage includes permissions, privacy, invitations, event networks, agent scopes, accessibility and desktop/mobile behavior. The [validation log](docs/validation.md) contains dated evidence; the [acceptance register](docs/pdf-acceptance.md) maps every blueprint area.

Sophia is deployed at [sophia-prediction.vercel.app](https://sophia-prediction.vercel.app). The product is configured for Solana devnet and uses USDC test tokens. Reviewers can find live-provider and wallet-dependent checks in the [release evidence](docs/deployment-verification.json) and [integration status](docs/requirements.md). The product documentation distinguishes automated coverage from externally approved transactions and provider acceptance.

## Reviewer path

1. Read [Why Sophia](docs/why-sophia.md) for the differentiated product thesis.
2. Follow the [three-minute demo](docs/demo-script.md) through the market network and trading desk.
3. Read the [architecture](docs/architecture.md) and [technical guide](docs/technical-guide.md) for the implementation model.
4. Inspect [market networks](docs/market-networks.md), [trading desk](docs/trading-desk.md) and the [developer API](docs/developer-api.md) for feature behavior.
5. Use [validation](docs/validation.md) and the [source acceptance register](docs/pdf-acceptance.md) for release evidence.

For the complete documentation map, see [docs/README.md](docs/README.md). Repository guidance for coding agents is in [AGENTS.md](AGENTS.md).

## Brand system

Sophia's custom identity includes the split-S logo, favicon, wordmark, social artwork, typography, color tokens, vector masters and usage guide. Source assets and regeneration instructions are in [`public/brand/`](public/brand/); canonical logo geometry is in [`lib/brand.ts`](lib/brand.ts).
