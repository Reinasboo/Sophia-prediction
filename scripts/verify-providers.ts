import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { priceAt } from "../lib/integrations";
import { validateObservation } from "../lib/domain";
const report: Record<string, unknown> = { checkedAt: new Date().toISOString() };
if (process.env.PYTH_API_KEY) {
  try {
    const target = Math.floor(Date.now() / 1000) - 120;
    const price = await priceAt("BTC", target);
    validateObservation(price, target);
    report.pyth = {
      ok: true,
      asset: price.asset,
      feedId: price.feedId,
      publishTime: price.publishTime,
      rawPrice: price.price,
      exponent: price.expo,
      confidence: price.conf,
      validated: true,
    };
  } catch (e) {
    report.pyth = { ok: false, error: (e as Error).message };
  }
} else report.pyth = { configured: false };
if (process.env.TELEGRAM_BOT_TOKEN) {
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getMe`,
      { signal: AbortSignal.timeout(15000) },
    );
    if (!response.ok) report.telegram = { ok: false, status: response.status };
    else {
      const data = await response.json();
      report.telegram = {
        ok: !!data.ok,
        id: data.result?.id,
        username: data.result?.username,
        canJoinGroups: data.result?.can_join_groups,
      };
      if (data.ok && /^[A-Za-z0-9_]{5,32}$/.test(data.result.username)) {
        let env = readFileSync(".env.local", "utf8");
        if (/^NEXT_PUBLIC_TELEGRAM_BOT_NAME=[ \t]*$/m.test(env)) {
          env = env.replace(
            /^NEXT_PUBLIC_TELEGRAM_BOT_NAME=[ \t]*$/m,
            `NEXT_PUBLIC_TELEGRAM_BOT_NAME=${data.result.username}`,
          );
          writeFileSync(".env.local", env, { mode: 0o600 });
        }
      }
    }
  } catch {
    report.telegram = {
      ok: false,
      error: "Telegram read-only connectivity check failed",
    };
  }
} else report.telegram = { configured: false };
mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/provider-verification.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
