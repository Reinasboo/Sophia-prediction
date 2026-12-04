import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { agentError } from "@/lib/agent-api";
import { authenticateDeveloper } from "@/lib/developer-api";
import { findSimilarMarkets } from "@/lib/market-similarity";
import { publicState } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.string().trim().min(12).max(160);

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateDeveloper(
        request.headers.get("authorization"),
        "arenas:read",
      ),
      title = querySchema.parse(request.nextUrl.searchParams.get("title")),
      state = await publicState(user),
      matches = findSimilarMarkets(
        title,
        state.arenas.filter(
          (arena) => !arena.sample && arena.currency === "USDC",
        ),
      );

    return NextResponse.json(
      { version: "1", data: matches },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
