import { NextRequest, NextResponse } from "next/server";
import { publicState } from "@/lib/services";
import { sessionUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/site-metadata";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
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
