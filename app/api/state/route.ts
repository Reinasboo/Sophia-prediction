import { NextRequest, NextResponse, after } from "next/server";
import { rateLimit } from "@/lib/store";
import { runKeeper } from "@/lib/keeper";
import { sweepReminders } from "@/lib/reminders";
import { publicState } from "@/lib/services";
import { sessionUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/site-metadata";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  // Lifecycle work rides on normal traffic, at most once every five minutes across all
  // instances, after the response is sent: keeper duties first, then reminders.
  after(async () => {
    if (!process.env.VERCEL && process.env.LIFECYCLE_SWEEP !== "on") return;
    try {
      await rateLimit("lifecycle-sweep", 1, 5 * 60_000);
    } catch {
      return;
    }
    try {
      await runKeeper();
      await sweepReminders();
    } catch (error) {
      console.error("Lifecycle sweep failed", (error as Error).message);
    }
  });
  try {
    return NextResponse.json(
      {
        ...(await publicState(
          await sessionUser(req),
          req.nextUrl.searchParams.get("examples") === "1",
        )),
        publicOrigin: ["localhost", "127.0.0.1"].includes(req.nextUrl.hostname)
          ? `${req.nextUrl.protocol}//${/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get("host") || "") ? req.headers.get("host") : req.nextUrl.host}`
          : siteOrigin().origin,
      },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch {
    return NextResponse.json(
      {
        error: "We couldn’t load your workspace. Please try again in a moment.",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
