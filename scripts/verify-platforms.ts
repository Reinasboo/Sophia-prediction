import { writeFileSync, mkdirSync } from "node:fs";

const explicitOrigin = process.argv
  .find((argument) => argument.startsWith("--app-url="))
  ?.slice("--app-url=".length);
const origin = new URL(
  explicitOrigin || process.env.APP_URL || "https://www.sophiax402.dev",
).origin;
if (new URL(origin).protocol !== "https:")
  throw Error("Platform verification requires the HTTPS production URL");

type Result = { ok: boolean; status?: number; body?: any };
const report: Record<string, unknown> = {
  checkedAt: new Date().toISOString(),
  origin,
  readOnly: true,
};
async function read(url: string, headers: Record<string, string> = {}) {
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    return {
      ok: response.ok && body?.ok !== false,
      status: response.status,
      body,
    } satisfies Result;
  } catch {
    return { ok: false } satisfies Result;
  }
}

const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
if (telegramToken) {
  const base = `https://api.telegram.org/bot${telegramToken}/`;
  const [identity, webhook, commands, menu] = await Promise.all([
    read(base + "getMe"),
    read(base + "getWebhookInfo"),
    read(base + "getMyCommands"),
    read(base + "getChatMenuButton"),
  ]);
  const expectedCommands = [
    "start",
    "create",
    "import",
    "room",
    "leaderboard",
    "challenge",
    "link",
    "connect",
    "help",
  ];
  const actualCommands = new Set(
    (commands.body?.result || []).map((item: { command?: string }) =>
      String(item.command || ""),
    ),
  );
  const expectedWebhook = origin + "/api/platform/telegram/webhook";
  const menuUrl = menu.body?.result?.web_app?.url;
  let menuOrigin: string | null = null;
  try {
    if (typeof menuUrl === "string") menuOrigin = new URL(menuUrl).origin;
  } catch {}
  const errorDate = Number(webhook.body?.result?.last_error_date || 0);
  const recentError =
    errorDate > 0 && Date.now() / 1000 - errorDate < 5 * 60;
  const pendingUpdates = Number(
    webhook.body?.result?.pending_update_count ?? Number.MAX_SAFE_INTEGER,
  );
  report.telegram = {
    ok:
      identity.ok &&
      webhook.ok &&
      commands.ok &&
      menu.ok &&
      webhook.body?.result?.url === expectedWebhook &&
      pendingUpdates === 0 &&
      !recentError &&
      expectedCommands.every((command) => actualCommands.has(command)) &&
      menu.body?.result?.type === "web_app" &&
      menuOrigin === origin,
    identity: {
      ok: identity.ok,
      username: identity.body?.result?.username,
      canJoinGroups: identity.body?.result?.can_join_groups,
    },
    webhook: {
      ok: webhook.ok,
      matchesProduction: webhook.body?.result?.url === expectedWebhook,
      pendingUpdates,
      deliveryHealthy: pendingUpdates === 0 && !recentError,
      lastErrorPresent: Boolean(webhook.body?.result?.last_error_message),
      lastErrorDate: errorDate || null,
      lastErrorRecent: recentError,
    },
    commands: {
      ok: commands.ok,
      expected: expectedCommands.length,
      present: expectedCommands.filter((command) =>
        actualCommands.has(command),
      ).length,
    },
    miniAppMenu: {
      ok: menu.ok,
      matchesProduction:
        menu.body?.result?.type === "web_app" &&
        menuOrigin === origin,
      type: menu.body?.result?.type,
    },
  };
} else report.telegram = { ok: false, configured: false };

const discordToken = process.env.DISCORD_BOT_TOKEN,
  applicationId = process.env.DISCORD_CLIENT_ID,
  publicKey = process.env.DISCORD_PUBLIC_KEY;
if (discordToken && applicationId && publicKey) {
  const headers = { Authorization: `Bot ${discordToken}` },
    [identity, commands, bot] = await Promise.all([
      read("https://discord.com/api/v10/oauth2/applications/@me", headers),
      read(
        `https://discord.com/api/v10/applications/${encodeURIComponent(applicationId)}/commands`,
        headers,
      ),
      read("https://discord.com/api/v10/users/@me", headers),
    ]);
  const prediction = (commands.body || []).find(
    (command: { name?: string }) => command.name === "prediction",
  );
  const subcommands = (prediction?.options || []).map(
    (option: { name?: string }) => option.name,
  );
  const expectedSubcommands = [
    "create",
    "import",
    "room",
    "leaderboard",
    "challenge",
    "link",
    "connect",
  ];
  const endpoint = origin + "/api/platform/discord/interactions";
  report.discord = {
    ok:
      identity.ok &&
      commands.ok &&
      bot.ok &&
      String(identity.body?.id) === applicationId &&
      identity.body?.verify_key === publicKey &&
      identity.body?.interactions_endpoint_url === endpoint &&
      expectedSubcommands.every((command) => subcommands.includes(command)),
    application: {
      ok: identity.ok && String(identity.body?.id) === applicationId,
      publicKeyMatches: identity.body?.verify_key === publicKey,
      interactionsEndpointMatches:
        identity.body?.interactions_endpoint_url === endpoint,
    },
    bot: {
      ok: bot.ok,
      username: bot.body?.username,
      applicationIdMatches: String(bot.body?.id) === applicationId,
    },
    slashCommand: {
      ok:
        commands.ok &&
        expectedSubcommands.every((command) => subcommands.includes(command)),
      name: prediction?.name,
      expected: expectedSubcommands.length,
      present: expectedSubcommands.filter((command) =>
        subcommands.includes(command),
      ).length,
    },
    activityMapping: "Requires verification in Discord Developer Portal",
  };
} else report.discord = { ok: false, configured: false };

mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/platform-verification.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
if (
  [report.telegram, report.discord].some(
    (result) =>
      !result ||
      typeof result !== "object" ||
      !("ok" in result) ||
      result.ok !== true,
  )
)
  process.exitCode = 1;
