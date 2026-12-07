import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { runKeeper } from "@/lib/keeper";
import { sweepReminders } from "@/lib/reminders";
export const runtime = "nodejs";
export const maxDuration = 60;

/** Scheduled lifecycle work: keeper duties, then reminders. Bearer CRON_SECRET required. */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return NextResponse.json({ error: "Scheduler is not configured" }, { status: 503 });
  const digest = (v: string) => createHash("sha256").update(v).digest();
  if (!timingSafeEqual(digest(req.headers.get("authorization") || ""), digest(`Bearer ${secret}`)))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const keeper = await runKeeper();
  const reminders = await sweepReminders();
  return NextResponse.json({ keeper, reminders });
}
export const GET = POST;
