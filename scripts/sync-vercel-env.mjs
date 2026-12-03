import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
const env = parseEnv(readFileSync(".env.local", "utf8"));
const publicKeys = [
  "APP_URL",
  "SOLANA_RPC_URL",
  "NEXT_PUBLIC_SOLANA_RPC_URL",
  "NEXT_PUBLIC_TELEGRAM_BOT_NAME",
  "DISCORD_CLIENT_ID",
  "DISCORD_PUBLIC_KEY",
  "NEXT_PUBLIC_DISCORD_CLIENT_ID",
  "PYTH_API_URL",
  "DATABASE_SSL",
  "RESEARCH_MODEL",
];
const secretKeys = [
  "SOPHIA_SECRET",
  "DATABASE_URL",
  "DATABASE_PASSWORD",
  "RESOLVER_WALLETS",
  "PYTH_API_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "DISCORD_CLIENT_SECRET",
  "DISCORD_BOT_TOKEN",
  "CRON_SECRET",
  "OPENAI_API_KEY",
];
const appUrl = process.argv.find((a) => a.startsWith("--app-url="))?.slice(10);
if (!appUrl || new URL(appUrl).protocol !== "https:")
  throw Error("Supply --app-url=https://YOUR_VERIFIED_DEPLOYMENT_DOMAIN");
env.APP_URL = new URL(appUrl).origin;
for (const key of [...publicKeys, ...secretKeys]) {
  if (!env[key]) continue;
  const args = [
    "env",
    "add",
    key,
    "--environment",
    "production,preview",
    "--force",
    "--yes",
    secretKeys.includes(key) ? "--sensitive" : "--no-sensitive",
  ];
  const command = process.platform === "win32" ? process.execPath : "vercel";
  const entry = join(
    process.env.APPDATA || "",
    "npm/node_modules/vercel/dist/vc.js",
  );
  const result = spawnSync(
    command,
    process.platform === "win32" ? [entry, ...args] : args,
    {
      input: env[key] + "\n",
      encoding: "utf8",
      timeout: 60000,
      windowsHide: true,
    },
  );
  if (result.status !== 0) {
    console.error(
      `Failed to configure ${key}. Vercel CLI status ${result.status}.`,
    );
    process.exitCode = 1;
    break;
  }
  console.log(
    `Configured ${key} (${secretKeys.includes(key) ? "secret" : "config"}).`,
  );
}
