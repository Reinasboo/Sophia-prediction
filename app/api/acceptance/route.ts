import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { verifyFundedLifecycle } from "@/lib/lifecycle-proof";
import { rateLimit } from "@/lib/store";
import { apiError } from "@/lib/api-error";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  try {
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`acceptance:${user}`, 4);
    return NextResponse.json(
      await verifyFundedLifecycle(
        user,
        req.nextUrl.searchParams.get("arenaId") || "",
      ),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
