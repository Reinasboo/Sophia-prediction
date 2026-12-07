/**
 * Registers Sophia's bot commands only: Telegram's command list and Discord's /prediction
 * command. It leaves each bot's name, description, avatar and webhook untouched.
 *
 *   node --env-file=.env.local --import tsx scripts/register-bot-commands.ts
 *
 * Needs TELEGRAM_BOT_TOKEN, and DISCORD_BOT_TOKEN with DISCORD_CLIENT_ID.
 */
import { TELEGRAM_COMMANDS, DISCORD_PREDICTION_COMMAND } from "../lib/bot-commands";

async function call(url: string, init: RequestInit) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.ok === false) throw Error(`${r.status} ${body.description || body.message || ""}`.trim());
  return body;
}

const tg = process.env.TELEGRAM_BOT_TOKEN;
if (tg) {
  try {
    await call(`https://api.telegram.org/bot${tg}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commands: TELEGRAM_COMMANDS }),
    });
    const listed = await call(`https://api.telegram.org/bot${tg}/getMyCommands`, { method: "GET" });
    console.log("Telegram commands:", listed.result.map((c: { command: string }) => `/${c.command}`).join(" "));
  } catch (e) {
    console.error("Telegram registration failed:", (e as Error).message);
    process.exitCode = 1;
  }
} else console.log("Telegram skipped: TELEGRAM_BOT_TOKEN is not set");

const dc = process.env.DISCORD_BOT_TOKEN, appId = process.env.DISCORD_CLIENT_ID;
if (dc && appId) {
  try {
    const headers = { Authorization: `Bot ${dc}`, "Content-Type": "application/json" };
    await call(`https://discord.com/api/v10/applications/${appId}/commands`, {
      method: "POST",
      headers,
      body: JSON.stringify(DISCORD_PREDICTION_COMMAND),
    });
    const list = (await call(`https://discord.com/api/v10/applications/${appId}/commands`, { method: "GET", headers })) as {
      name: string;
      options?: { name: string }[];
    }[];
    const prediction = list.find((c) => c.name === "prediction");
    console.log("Discord /prediction subcommands:", (prediction?.options || []).map((o) => o.name).join(" "));
  } catch (e) {
    console.error("Discord registration failed:", (e as Error).message);
    process.exitCode = 1;
  }
} else console.log("Discord skipped: DISCORD_BOT_TOKEN or DISCORD_CLIENT_ID is not set");
