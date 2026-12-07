/**
 * Registers (or updates) the Helius devnet webhook that tells Sophia about every transaction
 * touching the PREDICT program, so bet cards in chats refresh as soon as anyone trades.
 *
 *   node --env-file=.env.local --import tsx scripts/register-helius-webhook.ts
 *
 * Needs HELIUS_API_KEY, HELIUS_WEBHOOK_SECRET and APP_URL (the public https origin).
 */
import { PROGRAM } from "../lib/integrations";

const key = process.env.HELIUS_API_KEY;
const secret = process.env.HELIUS_WEBHOOK_SECRET;
const app = process.env.APP_URL?.replace(/\/$/, "");
if (!key || !secret || !app?.startsWith("https://")) {
  console.error("Set HELIUS_API_KEY, HELIUS_WEBHOOK_SECRET and an https APP_URL first.");
  process.exit(1);
}
const base = "https://api.helius.xyz/v0/webhooks";
const target = `${app}/api/helius/webhook`;
const body = {
  webhookURL: target,
  transactionTypes: ["ANY"],
  accountAddresses: [PROGRAM],
  webhookType: "rawDevnet",
  authHeader: secret,
};
const existing = (await fetch(`${base}?api-key=${key}`).then((r) => r.json())) as {
  webhookID: string;
  webhookURL: string;
}[];
const match = Array.isArray(existing)
  ? existing.find((w) => w.webhookURL === target)
  : undefined;
const response = await fetch(
  match ? `${base}/${match.webhookID}?api-key=${key}` : `${base}?api-key=${key}`,
  {
    method: match ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  },
);
const result = await response.json();
if (!response.ok) {
  console.error("Helius rejected the webhook:", response.status, result);
  process.exit(1);
}
console.log(
  `${match ? "Updated" : "Created"} Helius webhook ${result.webhookID} → ${target}`,
);
