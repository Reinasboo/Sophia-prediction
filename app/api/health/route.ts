import { NextResponse } from "next/server";
import { db, storageKind } from "@/lib/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await db.prepare("SELECT 1").get();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        storage: storageKind,
        error:
          "Storage is unavailable. Check the configured database connection and network access.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    {
      ok: true,
      storage: storageKind,
      cluster: "devnet",
      services: {
        points: true,
        predict: true,
        pyth: !!process.env.PYTH_API_KEY,
        telegram: !!process.env.TELEGRAM_BOT_TOKEN,
        discord:
          !!process.env.DISCORD_CLIENT_ID &&
          !!process.env.DISCORD_CLIENT_SECRET,
        perps: false,
        research: !!process.env.OPENAI_API_KEY,
        announcements: !!process.env.CRON_SECRET,
        developerApi: true,
      },
      notes: {
        predict:
          "Requires a connected wallet, devnet funds, and successful simulation; no transaction is implied by readiness.",
        pyth: "Configured means a key is present; connectivity is verified during a price request.",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
