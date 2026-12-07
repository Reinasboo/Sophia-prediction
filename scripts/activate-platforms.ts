import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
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
    const commands = [
      ["start", "Open Sophia"],
      ["bet", "Start a USDC bet with this chat: /bet Question? | 2d"],
      ["create", "Create a forecasting arena"],
      ["import", "Import a Polymarket URL"],
      ["room", "Open your latest room"],
      ["leaderboard", "View forecasting records"],
      ["challenge", "Explore group battles"],
      ["link", "Verify your account with a link code"],
      ["connect", "Verify an administrator-approved group connection"],
      ["help", "How to use Sophia"],
    ].map(([command, description]) => ({ command, description }));
    await jsonCall(base + "setMyName", { name: "Sophia" });
    await jsonCall(base + "setMyDescription", {
      description:
        "Conviction, on record. Create a room, seal an independent forecast, compare your circle with the crowd, and predict what happens next. USDC predictions on Solana devnet and separate accuracy scores.",
    });
    await jsonCall(base + "setMyShortDescription", {
      short_description:
        "The collective forecasting arena. Independent minds. Shared perspective.",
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
    const browser = await chromium.launch();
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
          "Sophia — Conviction, on record. The collective forecasting arena. USDC predictions on Solana devnet; independent forecasts and separate reaction pools.",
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
        tags: ["forecasting", "community", "prediction"],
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
    const subcommands = [
      ["bet", "Start a USDC bet with this channel"],
      ["create", "Create an independent forecasting room"],
      ["import", "Import a source market"],
      ["room", "Open Sophia"],
      ["leaderboard", "View forecasting records"],
      ["challenge", "Explore group battles"],
      ["link", "Verify your Sophia account"],
      ["connect", "Connect an administrator-approved group"],
    ].map(([name, description]) => ({
      type: 1,
      name,
      description,
      ...(name === "bet"
        ? {
            options: [
              {
                type: 3,
                name: "question",
                description: "What are you betting on? For example: Will Arsenal win on Saturday?",
                required: true,
                min_length: 8,
                max_length: 160,
              },
              {
                type: 3,
                name: "closes_in",
                description: "How long the bet runs: 6h, 2d or 1w (default 1 day, up to 7 days)",
                required: false,
                max_length: 12,
              },
            ],
          }
        : ["link", "connect"].includes(name)
        ? {
            options: [
              {
                type: 3,
                name: "code",
                description: "The unexpired verification code from Sophia",
                required: true,
                min_length: 48,
                max_length: 48,
              },
            ],
          }
        : {}),
    }));
    await jsonCall(
      `https://discord.com/api/v10/applications/${dcId}/commands`,
      {
        name: "prediction",
        description: "Sophia · Bets and connected prediction markets",
        type: 1,
        options: subcommands,
        integration_types: [0, 1],
        contexts: [0, 1, 2],
      },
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
      subcommands: subcommands.length,
      installUrl: `https://discord.com/oauth2/authorize?client_id=${dcId}&scope=bot%20applications.commands&permissions=19456`,
      activityMappingRequired: { prefix: "/", target: new URL(app).host },
    };
  } catch (e) {
    report.discord = { ok: false, error: (e as Error).message };
  }
}
writeFileSync(
  "docs/platform-activation.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
if (
  Object.values(report).some(
    (v) => v && typeof v === "object" && "ok" in v && v.ok === false,
  )
)
  process.exitCode = 1;
