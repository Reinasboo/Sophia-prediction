import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { publicState } from "@/lib/services";
import { arenaCalendar } from "@/lib/calendar";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const user = await sessionUser(req);
  if (!user)
    return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const s = await publicState(user);
  return new NextResponse(
    arenaCalendar(
      s.arenas.filter((a) => a.members.includes(user)),
      process.env.APP_URL || "http://127.0.0.1:3000",
    ),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="sophia-deadlines.ics"',
        "Cache-Control": "private, no-store",
      },
    },
  );
}
