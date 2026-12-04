import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { readNetworkExposure, quoteStrategy } from "@/lib/portfolio";
import { rateLimit } from "@/lib/store";
import { apiError } from "@/lib/api-error";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`portfolio:${user}`, 12);
    const strategyId = req.nextUrl.searchParams.get("strategyId");
    return NextResponse.json(
      strategyId
        ? await quoteStrategy(user, strategyId)
        : await readNetworkExposure(
            user,
            req.nextUrl.searchParams.get("rootId") || "",
          ),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
