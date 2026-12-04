import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import { verifyFundedLifecycle } from "@/lib/lifecycle-proof";
import { rateLimit } from "@/lib/store";
import { agentError } from "@/lib/agent-api";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  try {
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      "arenas:read",
    );
    await rateLimit(`acceptance:${user}`, 4);
    return NextResponse.json(
      {
        version: "1",
        data: await verifyFundedLifecycle(
          user,
          req.nextUrl.searchParams.get("arenaId") || "",
        ),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
