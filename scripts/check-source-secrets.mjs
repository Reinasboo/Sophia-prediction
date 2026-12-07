import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const env = parseEnv(readFileSync(".env.local", "utf8"));
const sensitive = [
  "SOPHIA_SECRET",
  "DATABASE_URL",
  "DATABASE_PASSWORD",
  "PYTH_API_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "DISCORD_CLIENT_SECRET",
  "SUPABASE_SERVICE_ROLE_KEY",
  "OPENAI_API_KEY",
  "DISCORD_BOT_TOKEN",
  "CRON_SECRET",
]
  .map((key) => env[key])
  .filter((value) => value && value.length >= 12);
const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
for (const file of files) {
  if (
    file === ".env.local" ||
    file.startsWith(".data/") ||
    file === "Sophia.pdf" ||
    file === "requirements-source.txt"
  )
    throw Error(`Private input staged unexpectedly: ${file}`);
  // A sparse checkout leaves some tracked files (videos) off disk; nothing to scan there.
  if (!existsSync(file)) continue;
  const bytes = readFileSync(file);
  if (sensitive.some((value) => bytes.includes(Buffer.from(value))))
    throw Error(`A configured secret appears in source: ${file}`);
}
console.log(
  `Secret scan passed for ${files.length} source files. The environment file and local data are excluded.`,
);
