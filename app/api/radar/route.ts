import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/store";
import { radarEvents } from "@/lib/radar";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json(
        { error: "Sign in to load source events" },
        { status: 401 },
      );
    await rateLimit(`radar:${user}`, 10);
    return NextResponse.json(await radarEvents(), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
