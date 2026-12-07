import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { TELEGRAM_COMMANDS, DISCORD_PREDICTION_COMMAND } from "../lib/bot-commands";
const apply = process.argv.includes("--apply");
const appArg = process.argv.find((a) => a.startsWith("--app-url="))?.slice(10);
if (!appArg || new URL(appArg).protocol !== "https:")
  throw Error("Supply --app-url=https://YOUR_DEPLOYED_DOMAIN");
const app = new URL(appArg).origin;
if (!apply) {
  console.log(
    JSON.stringify({
      mode: "plan",
      app,
      telegram: ["webhook", "commands", "menu Mini App", "brand profile"],
      discord: [
        "application identity",
        "interaction endpoint",
        "slash commands",
        "bot avatar",
      ],
    }),
  );
  process.exit(0);
}
const report: Record<string, unknown> = {
  checkedAt: new Date().toISOString(),
  app,
};
const tgToken = process.env.TELEGRAM_BOT_TOKEN,
  dcToken = process.env.DISCORD_BOT_TOKEN,
  dcId = process.env.DISCORD_CLIENT_ID;
async function jsonCall(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
  method = "POST",
) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.ok === false)
    throw Error(
      `Provider rejected configuration (${response.status}, ${data?.error_code || data?.code || "unknown"})`,
    );
  return data;
}
if (tgToken && process.env.TELEGRAM_WEBHOOK_SECRET) {
  try {
    const base = `https://api.telegram.org/bot${tgToken}/`;
    const identity = await jsonCall(base + "getMe", undefined, {}, "GET");
    const commands = TELEGRAM_COMMANDS;
    await jsonCall(base + "setMyName", { name: "Sophia" });
    await jsonCall(base + "setMyDescription", {
      description:
        "Sophia turns one news event into a network of connected prediction markets. Type /bet in any group to start a USDC bet with your friends: Sophia posts a live card that redraws as people pick sides. Connect Phantom or Solflare, or start with an instant test wallet. Solana devnet, test USDC.",
    });
    await jsonCall(base + "setMyShortDescription", {
      short_description:
        "Bet with friends on what happens next. USDC prediction markets on Solana devnet.",
    });
    await jsonCall(base + "setMyCommands", { commands });
    await jsonCall(base + "setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Open Sophia",
        web_app: { url: app },
      },
    });
    await jsonCall(base + "setWebhook", {
      url: app + "/api/platform/telegram/webhook",
      secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message"],
      drop_pending_updates: false,
      max_connections: 20,
    });
    const browser = await chromium.launch().catch(() => chromium.launch({ channel: "msedge" }));
    let photo: Buffer;
    try {
      const p = await browser.newPage({
        viewport: { width: 640, height: 640 },
      });
      await p.setContent(
        `<style>body{margin:0}svg{width:640px;height:640px;display:block}</style>${readFileSync("public/brand/social/sophia-avatar.svg", "utf8")}`,
      );
      photo = await p.screenshot({ type: "jpeg", quality: 95 });
    } finally {
      await browser.close();
    }
    const form = new FormData();
    form.set(
      "photo",
      JSON.stringify({ type: "static", photo: "attach://avatar" }),
    );
    form.set(
      "avatar",
      new Blob([new Uint8Array(photo!)], { type: "image/jpeg" }),
      "sophia-avatar.jpg",
    );
    const photoResponse = await fetch(base + "setMyProfilePhoto", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20000),
    });
    const uploaded = await photoResponse.json();
    const webhook = await jsonCall(
      base + "getWebhookInfo",
      undefined,
      {},
      "GET",
    );
    report.telegram = {
      ok: true,
      username: identity.result.username,
      webhook: webhook.result.url,
      commands: commands.length,
      menuApp: app,
      avatar: photoResponse.ok && uploaded.ok,
      pendingUpdates: webhook.result.pending_update_count,
      lastError: webhook.result.last_error_message || null,
    };
  } catch (e) {
    report.telegram = { ok: false, error: (e as Error).message };
  }
}
if (dcToken && dcId) {
  try {
    const headers = { Authorization: `Bot ${dcToken}` };
    const current = await jsonCall(
      "https://discord.com/api/v10/oauth2/applications/@me",
      undefined,
      headers,
      "GET",
    );
    if (
      String(current.id) !== dcId ||
      current.verify_key !== process.env.DISCORD_PUBLIC_KEY
    )
      throw Error("Discord application credentials do not match");
    const icon =
      "data:image/png;base64," +
      readFileSync("public/brand/icons/sophia-icon-512.png").toString("base64");
    const application = await jsonCall(
      "https://discord.com/api/v10/applications/@me",
      {
        description:
          "Sophia: one event, multiple connected markets. Use /prediction bet to start a USDC bet with your channel, and Sophia posts a live card that redraws as people pick sides. Built on Solana and PREDICT's pm-AMM. Devnet, test USDC.",
        icon,
        interactions_endpoint_url: app + "/api/platform/discord/interactions",
        install_params: {
          scopes: ["bot", "applications.commands"],
          permissions: "19456",
        },
        integration_types_config: {
          "0": {
            oauth2_install_params: {
              scopes: ["bot", "applications.commands"],
              permissions: "19456",
            },
          },
          "1": {
            oauth2_install_params: {
              scopes: ["applications.commands"],
              permissions: "0",
            },
          },
        },
        tags: ["prediction markets", "betting", "solana", "community"],
      },
      headers,
      "PATCH",
    );
    await jsonCall(
      "https://discord.com/api/v10/users/@me",
      {
        avatar:
          "data:image/png;base64," +
          readFileSync("public/brand/social/sophia-avatar.png").toString(
            "base64",
          ),
      },
      headers,
      "PATCH",
    );
    await jsonCall(
      `https://discord.com/api/v10/applications/${dcId}/commands`,
      DISCORD_PREDICTION_COMMAND,
      headers,
    );
    const commands = await jsonCall(
      `https://discord.com/api/v10/applications/${dcId}/commands`,
      undefined,
      headers,
      "GET",
    );
    report.discord = {
      ok: true,
      applicationId: dcId,
      interactionEndpoint: application.interactions_endpoint_url,
      command: commands.find((c: { name: string }) => c.name === "prediction")
        ?.name,
      subcommands: DISCORD_PREDICTION_COMMAND.options.length,
      installUrl: `https://discord.com/oauth2/authorize?client_id=${dcId}&scope=bot%20applications.commands&permissions=19456`,
      activityMappingRequired: { prefix: "/", target: new URL(app).host },
    };
  } catch (e) {
    report.discord = { ok: false, error: (e as Error).message };
  }
}
mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/platform-activation.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
if (
  Object.values(report).some(
    (v) => v && typeof v === "object" && "ok" in v && v.ok === false,
  )
)
  process.exitCode = 1;
