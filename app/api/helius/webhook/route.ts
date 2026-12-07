import { NextRequest, NextResponse, after } from "next/server";
import { verifyHeliusWebhook, webhookAccounts } from "@/lib/helius";
import { readState, rateLimit } from "@/lib/store";
import { refreshChatCards } from "@/lib/chat-bets";
export const runtime = "nodejs";

/**
 * Helius calls this for every transaction touching the PREDICT program. When one touches a
 * Sophia pool or market, the bet cards in Telegram and Discord are redrawn straight away,
 * whoever made the trade and wherever they made it.
 */
export async function POST(req: NextRequest) {
  if (!verifyHeliusWebhook(req.headers.get("authorization")))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const payload = await req.json().catch(() => null);
  if (!payload) return NextResponse.json({ ok: true });
  const accounts = webhookAccounts(payload);
  const state = await readState();
  const touched = state.arenas.filter(
    (a) =>
      !a.sample &&
      ((a.vaultAddress && accounts.has(a.vaultAddress)) ||
        (a.marketAddress && accounts.has(a.marketAddress))),
  );
  if (touched.length)
    after(async () => {
      for (const arena of touched) {
        try {
          // Coalesce bursts: at most one redraw per bet every ten seconds.
          await rateLimit(`helius-card:${arena.id}`, 1, 10_000);
          await refreshChatCards(arena.id);
        } catch {
          /* rate-limited or a chat edit failed; the next event redraws it */
        }
      }
    });
  return NextResponse.json({ ok: true, matched: touched.length });
}
