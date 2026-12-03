import { NextRequest, NextResponse } from "next/server";
import { publicState } from "@/lib/services";
import { sessionUser } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    return NextResponse.json(
      await publicState(
        await sessionUser(req),
        req.nextUrl.searchParams.get("examples") === "1",
      ),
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
