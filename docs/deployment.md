# Deployment and operations

Production runs at **https://www.sophiax402.dev** on Vercel, with Postgres on Supabase and Solana devnet. Every push to `main` deploys.

## Run locally

Requires Node.js 24 or newer (for the built-in SQLite API).

```sh
npm ci
npm run configure:env        # writes .env.local with generated secrets
npm run dev -- --port 3000
```

Open http://127.0.0.1:3000. A local run uses SQLite in `.data/`. `npm run preview:local` forces SQLite even when `.env.local` names a hosted database, and never migrates or edits anything.

## Environment

Every setting has an entry in [.env.example](../.env.example). PREDICT's devnet program and test-USDC mint are built in. The main groups:

| Group | Variables | Notes |
| --- | --- | --- |
| App | `APP_URL`, `SOPHIA_SECRET`, `CRON_SECRET` | `APP_URL` is the canonical HTTPS origin, used for invitations, wallet callbacks and card images. Keep `SOPHIA_SECRET` stable: it encrypts sealed forecasts. |
| Database | `DATABASE_URL`, `DATABASE_PASSWORD`, `DATABASE_SSL`, `SOPHIA_DATA_DIR` | Supabase **transaction pooler**, port 6543 |
| Solana | `NEXT_PUBLIC_SOLANA_RPC_URL`, `SOLANA_RPC_URL`, `HELIUS_API_KEY`, `HELIUS_WEBHOOK_SECRET` | With no explicit RPC, the server uses Helius when its key is set |
| Resolution | `RESOLVER_WALLETS` | Comma-separated wallets allowed to review disputed results |
| Team wallet | `TEAM_WALLET_SECRET` | The team's devnet operations key, for test top-ups and the keeper |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `NEXT_PUBLIC_TELEGRAM_BOT_NAME` | |
| Discord | `DISCORD_CLIENT_ID`, `NEXT_PUBLIC_DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN` | |
| Providers | `PYTH_API_KEY`, `PYTH_API_URL`, `OPENAI_API_KEY`, `RESEARCH_MODEL` | Optional; each feature stays off without its key |

Keep secrets in `.env.local` (ignored by git) or the host's secret store. `NEXT_PUBLIC_*` values are public and baked in at build time.

## Database

Use Supabase's transaction pooler (port 6543) for serverless hosting. The driver disables prepared statements for pooler compatibility and keeps a small pool (three connections on Vercel). Each query is bounded by a 12-second timeout, and writes set short lock and statement timeouts, so a stuck connection cannot stall the service.

Session mode exhausts its reserved connections under concurrent serverless traffic, so use it only for persistent clients. If your network has no IPv6, use the IPv4-compatible pooler hostname from the Supabase dashboard.

## Telegram

1. Set the Telegram variables above.
2. Run `node --env-file=.env.local --import tsx scripts/activate-platforms.ts --apply --app-url=https://YOUR_DOMAIN`.

The second step sets:

- the bot's name, descriptions and avatar
- its commands
- the menu button that opens the Mini App
- the webhook at `/api/platform/telegram/webhook`, with the secret token

To change only the commands later, run `scripts/register-bot-commands.ts`.

## Discord

1. Set the Discord variables above.
2. Run the same activation script. It sets the application's description, icon and avatar, the interactions endpoint `/api/platform/discord/interactions` (Discord checks it live before accepting it) and the `/prediction` command.
3. In the Discord Developer Portal, enable Activities and map `/` to your domain.
4. Invite the bot with Send Messages permission, so bet cards can be edited in place.

## Helius

Set `HELIUS_API_KEY` and `HELIUS_WEBHOOK_SECRET`, then run `node --env-file=.env.local --import tsx scripts/register-helius-webhook.ts`. It creates or updates a devnet webhook on PREDICT's program that posts to `/api/helius/webhook`.

## Scheduled work

`vercel.json` runs two daily crons:

- `/api/jobs/announcements` at 08:00 UTC
- `/api/jobs/keeper` at 09:30 UTC

Both require `Authorization: Bearer CRON_SECRET`.

On Vercel, the app also runs a background sweep after ordinary page loads, at most every five minutes. The `.github/workflows/announcements.yml` workflow can run both jobs every five minutes.

- **Keeper:** settles resolved pools, voids pools left unresolved past the grace period, launches team-owned pools, catches up launches made elsewhere, then sends due reminders.
- **Announcements:** deliver durable outbound jobs to chats that a market's creator chose to share with.
  - A job is marked sent only with a message id confirmed by the provider.
  - Known rate limits retry with backoff.
  - An ambiguous delivery is held for review, never sent twice.

## Chat connections

- **Connecting a group:**
  1. In **Groups**, the group's owner generates a connection code.
  2. A Telegram group administrator runs `/connect CODE`, or a Discord member with Manage Server runs `/prediction connect CODE` in the channel.
  3. The owner approves that exact destination in Sophia.

  Connecting a chat never adds its members to private markets.
- **Sharing a market:** on a market's Rules tab, its creator can share the question and invite link with connected chats. The approved destinations are frozen at that moment.

## Container

```sh
docker compose --env-file .env.local up --build -d
```

Compose keeps `/data` in a persistent volume. Pass provider secrets at runtime, never as build arguments.

## Backups

Back up the database, and keep `SOPHIA_SECRET` with the backup: sealed forecasts can only be read with the same key. Test a restore before inviting real users.
