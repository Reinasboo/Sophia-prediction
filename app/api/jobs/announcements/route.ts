import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dispatchAnnouncements } from "@/lib/announcements";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return NextResponse.json(
      { error: "Scheduler is not configured" },
      { status: 503 },
    );
  const digest = (v: string) => createHash("sha256").update(v).digest();
  if (
    !timingSafeEqual(
      digest(req.headers.get("authorization") || ""),
      digest(`Bearer ${secret}`),
    )
  )
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ results: await dispatchAnnouncements() });
}
export const GET = POST;
