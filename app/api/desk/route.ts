import { NextRequest, NextResponse } from "next/server";
import { sessionUser, sameOrigin } from "@/lib/auth";
import { deskCommand, deskView } from "@/lib/trading-desk";
import { rateLimit } from "@/lib/store";
import { apiError } from "@/lib/api-error";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`desk:${user}`, 80);
    return NextResponse.json(
      await deskView(user, req.nextUrl.searchParams.get("rootId") || ""),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`desk-write:${user}`, 40);
    return NextResponse.json(
      { result: await deskCommand(user, await req.json()) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
