import { db, readState } from "./store";
import type { Arena, State } from "./domain";

/**
 * Lifecycle reminders by Telegram direct message, sent once per person, market and event.
 * They carry the loop for people who started in a chat: each message says what changed and
 * what to do, with a button that opens the market. Only people who signed in with Telegram,
 * or linked it, and who have started the bot can receive them.
 */
export type ReminderKind =
  | "funding-soon"
  | "pool-missing"
  | "launch-ready"
  | "trading-open"
  | "resolve-due"
  | "resolved";

export type Reminder = { kind: ReminderKind; arena: Arena; userId: string; text: string };

const HOUR = 3600_000;

/** Every reminder that is due now. Pure, so it can be tested without a database. */
export function dueReminders(state: State, now = Date.now()): Reminder[] {
  const out: Reminder[] = [];
  const funded = (a: Arena, userId: string) =>
    state.predictions.some((p) => p.arenaId === a.id && p.userId === userId && p.funding);
  for (const a of state.arenas) {
    if (a.sample || a.currency !== "USDC" || a.stage === "VOIDED") continue;
    const commit = Date.parse(a.commitDeadline),
      deadline = Date.parse(a.deadline);
    const q = `“${a.title}”`;
    if (a.vaultAddress && !a.marketAddress && commit > now && commit - now <= HOUR)
      for (const m of a.members)
        if (!funded(a, m))
          out.push({ kind: "funding-soon", arena: a, userId: m, text: `Funding for ${q} closes within the hour. Back a side before it does.` });
    if (!a.vaultAddress && commit > now && now - Date.parse(a.created) > 10 * 60_000)
      out.push({ kind: "pool-missing", arena: a, userId: a.creatorId, text: `Your market ${q} has no USDC pool yet, so nobody can bet. Open its pool in Sophia.` });
    if (a.vaultAddress && !a.marketAddress && commit <= now && deadline > now)
      out.push({ kind: "launch-ready", arena: a, userId: a.creatorId, text: `Funding has closed on ${q}. Launch trading so people can buy and sell.` });
    if (a.marketAddress && !a.resolution && deadline > now)
      for (const m of a.members)
        out.push({ kind: "trading-open", arena: a, userId: m, text: `Trading is open on ${q}. You can buy or sell YES and NO until the deadline.` });
    if (!a.resolution && deadline <= now)
      out.push({ kind: "resolve-due", arena: a, userId: a.creatorId, text: `${q} has passed its deadline. Resolve it with evidence so payouts can be claimed.` });
    if (a.resolution)
      for (const m of a.members)
        if (funded(a, m))
          out.push({ kind: "resolved", arena: a, userId: m, text: `${q} resolved ${a.resolution.side}. Open the market to check and claim your payout.` });
  }
  return out;
}

/** Send due reminders by Telegram, at most `limit` per sweep. Returns how many were sent. */
export async function sweepReminders(limit = 25, now = Date.now(), fetcher: typeof fetch = fetch) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return 0;
  const accounts = (await db
    .prepare("SELECT external_id,user_id FROM platform_accounts WHERE platform=?")
    .all("telegram")) as { external_id: string; user_id: string }[];
  if (!accounts.length) return 0;
  const chatOf = new Map(accounts.map((a) => [a.user_id, a.external_id]));
  const app = (process.env.APP_URL || "").replace(/\/$/, "");
  let sent = 0;
  for (const r of dueReminders(await readState(), now)) {
    if (sent >= limit) break;
    const chat = chatOf.get(r.userId);
    if (!chat) continue;
    const claim = await db
      .prepare("INSERT INTO platform_updates(id,created_at) VALUES(?,?) ON CONFLICT(id) DO NOTHING RETURNING id")
      .get(`reminder:${r.kind}:${r.arena.id}:${r.userId}`, now);
    if (!claim) continue;
    try {
      const res = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chat,
          text: r.text,
          reply_markup: app.startsWith("https://")
            ? { inline_keyboard: [[{ text: "Open the market", web_app: { url: `${app}/arena/${r.arena.id}` } }]] }
            : undefined,
          link_preview_options: { is_disabled: true },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) sent++;
    } catch {
      /* The person may not have started the bot; the reminder is not retried. */
    }
  }
  return sent;
}
