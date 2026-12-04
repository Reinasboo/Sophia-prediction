import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import { readNetworkExposure, quoteStrategy } from "@/lib/portfolio";
import { rateLimit } from "@/lib/store";
import { agentError } from "@/lib/agent-api";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await authenticateDeveloper(req.headers.get("authorization"), [
      "profile:read",
      "arenas:read",
    ]);
    await rateLimit(`portfolio:${user}`, 12);
    const strategyId = req.nextUrl.searchParams.get("strategyId");
    const result = strategyId
      ? await quoteStrategy(user, strategyId)
      : await readNetworkExposure(
          user,
          req.nextUrl.searchParams.get("rootId") || "",
        );
    return NextResponse.json(
      { version: "1", data: result },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
