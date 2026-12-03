# Deployment

## Local preview

`npm run dev -- --port 3000` serves http://127.0.0.1:3000. Node 24+ is required for the built-in SQLite API. Node 26 was used for verification.

## Persistent Node hosting

Choose a host with a persistent filesystem (a VM or persistent Node/container service). Set environment variables from `.env.example`; retain `SOPHIA_SECRET` and the persistent data directory across every deploy.

```sh
npm ci --ignore-scripts
npm run build
npx next start --hostname 0.0.0.0 --port 3000
```

Terminate HTTPS at the host's ingress. Set `APP_URL` to the canonical HTTPS domain. Forward SSE without buffering at `/api/events`. Health checks use `/api/health`.

For a host with an ephemeral filesystem, configure DATABASE_URL to Supabase Postgres and a stable SOPHIA_SECRET. The implemented PostgreSQL runtime keeps application/session/platform state in shared server-only tables. Supabase service-role HTTP credentials alone do not enable this driver: use the database connection URI. The current Node backend is not compatible with Cloudflare Workers/Sites. Serverless SSE lifetime limits must be handled by the platform; the EventSource client reconnects automatically.

## Container

```sh
docker compose --env-file .env.local up --build -d
```

Compose mounts `/data` in a persistent named volume. Provider secrets are runtime environment values. `NEXT_PUBLIC_*` values are public build configuration and must be supplied when building. No private provider secret belongs in build arguments.

Docker is not installed in the current workstation; the container configuration is supplied but has not been executed here. The native production build has been executed successfully.

## Telegram activation

1. Set `TELEGRAM_BOT_TOKEN` and `NEXT_PUBLIC_TELEGRAM_BOT_NAME` in `.env.local` or the host's secret manager.
2. Preserve the generated `TELEGRAM_WEBHOOK_SECRET`.
3. Configure the bot's main Mini App URL and HTTPS domain in BotFather.
4. Register `https://YOUR_DOMAIN/api/platform/telegram/webhook` as the webhook and provide the same `secret_token` through Telegram's official API. Never put the bot token in a repository or a shared command log.
5. Open the Mini App in Telegram and verify the server-authenticated identity.
6. In a test group, share a supported open Polymarket event link and follow the returned room invitation.

## Discord activation

1. Set both server `DISCORD_CLIENT_ID` and public `NEXT_PUBLIC_DISCORD_CLIENT_ID`, plus `DISCORD_CLIENT_SECRET` and `DISCORD_PUBLIC_KEY`.
2. Enable Activities and map the app root to the deployed HTTPS domain.
3. Configure `/api/platform/discord/interactions` as the interactions endpoint.
4. Register `/prediction` subcommands `create`, `import`, `room`, `leaderboard`, `challenge`, `link`, and `connect` (the latter two require a string `code` option) through the official application setup.
5. Authorize the Activity and confirm that a prediction appears in the same web room.

The verified production origin is https://sophia-prediction.vercel.app. The configured custom-domain alias currently has a DNS failure and is not advertised as a working origin. Telegram and Discord registration is complete. Discord Activities are enabled with root mapping `/` to `sophia-prediction.vercel.app`, Web/iOS/Android support, and its native `/launch` entry point. Native user acceptance tests and wallet-signed transactions remain separate checks. See `deployment-verification.json` for actual endpoint results.

## Backup

Back up the data directory using SQLite's backup API or during a clean shutdown. Retain the encryption secret securely with the backup. Recovery needs both the encrypted prediction records and the same key. Test restore before inviting real users.

## Chat connections and announcement worker

On Groups, the collective owner generates a connection command. A Telegram group administrator runs `/connect CODE`; a Discord server administrator or member with Manage Server permission runs `/prediction connect CODE` in the destination channel. The product owner returns to Sophia and approves that exact destination. Connecting a chat does not add its members to private rooms.

On the room's Rules tab, its creator can explicitly share the question and invite link with connected destinations. This freezes the approved destination IDs; adding another chat later requires the creator to enable sharing again. Disabling sharing cancels pending jobs. Disconnecting a destination prevents its pending jobs from sending.

Run `npm run announcements:once` from a scheduler to process up to ten queued jobs, or POST to `/api/jobs/announcements` with `Authorization: Bearer CRON_SECRET`. The worker reads the same persistent store as the app. Use `TELEGRAM_BOT_TOKEN` for Telegram and `DISCORD_BOT_TOKEN` for Discord; an OAuth client secret cannot send bot messages. Production actions trigger immediate background dispatch. A daily Vercel cron at 08:00 UTC provides fallback retries within the Hobby plan. The five-minute GitHub Actions workflow is configured with repository secrets, but GitHub currently blocks its jobs because of an account billing lock; it cannot provide timely retries until that lock is cleared.

Jobs are committed with the domain event. Workers claim a job transactionally before sending. Delivery is marked SENT only after a provider confirms a message ID. Known rate limits retry with a bounded delay; rejection is FAILED. Network ambiguity and abandoned in-flight jobs become UNKNOWN and are held for operator review rather than automatically duplicated. Delivery status is visible to the room creator under Rules. No live announcements were sent during agent validation.

## Optional research

Set `OPENAI_API_KEY` and `RESEARCH_MODEL` for cited web research. A room participant must explicitly consent to send its question, outcome rules, resolution source, and deadline; forecasts and private reasoning are excluded. Three requests per hour per profile are permitted. Provider usage charges apply. No fabricated report is shown when the key or source citations are missing.

## Developer access

Profile includes key creation/revocation for the versioned read-only [developer API](developer-api.md). Keys are hashed, scoped, rate-limited, and expire after 90 days. They inherit their owner's room visibility.

Event Radar includes a read-only upcoming Polymarket source feed (filtered to supported open binary events) and private `.ics` deadline export. Export requires a session and includes only that profile?s joined non-sample rooms. Downloaded calendar titles should be treated as private; the export does not include invitation secrets. The worker also schedules one commitment/event/Sophia reminder per applicable deadline window and cancels obsolete reminders.

## IPv4-only local networks

The supplied Supabase direct database hostname resolves to IPv6 only (AAAA record); this workstation cannot open that direct connection. Use an IPv4-compatible pooler URI from the Supabase dashboard. For Vercel, select Transaction mode on port 6543. Preserve the database password locally and do not paste it into chat. The PostgreSQL driver already disables prepared statements for pooler compatibility. See [Supabase connection guidance](https://supabase.com/docs/guides/database/connecting-to-postgres).

`npm run preview:local` explicitly uses local SQLite for a working preview, overriding DATABASE_URL only in that process. It does not edit `.env.local`, migrate data, or silently fail over from a hosted database. `npm start` continues to honor the configured hosted URL.


## Serverless database connections

Vercel production uses the Supabase **Transaction Pooler** on port 6543, with prepared statements disabled, one connection per function instance, a five-second idle timeout and a bounded connection lifetime. Session mode exhausted its 15 reserved backend connections under concurrent serverless traffic. Switching the verified endpoint restored service; 24 simultaneous production health/state requests returned HTTP 200. Use Session mode for persistent clients when needed, not for the serverless deployment. See [Supabase connection guidance](https://supabase.com/docs/guides/database/connecting-to-postgres).
