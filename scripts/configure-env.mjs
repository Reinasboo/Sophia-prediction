import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (!existsSync(".env.local")) {
  const secret = existsSync(".data/local-secret")
    ? readFileSync(".data/local-secret", "utf8").trim()
    : randomBytes(32).toString("hex");
  const content = readFileSync(".env.example", "utf8")
    .replace(
      /^CRON_SECRET=.*$/m,
      `CRON_SECRET=${randomBytes(32).toString("hex")}`,
    )
    .replace(/^SOPHIA_SECRET=.*$/m, `SOPHIA_SECRET=${secret}`)
    .replace(
      /^TELEGRAM_WEBHOOK_SECRET=.*$/m,
      `TELEGRAM_WEBHOOK_SECRET=${randomBytes(24).toString("hex")}`,
    );
  writeFileSync(".env.local", content, { mode: 0o600 });
  console.log(
    "Created .env.local with generated application/webhook secrets and the current verified defaults.",
  );
} else console.log(".env.local already exists; preserved all existing values.");
