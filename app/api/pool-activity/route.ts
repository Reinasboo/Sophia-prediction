import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { readState, rateLimit } from "@/lib/store";
import { addressActivity, heliusKey } from "@/lib/helius";
import { MINT } from "@/lib/integrations";
import { apiError } from "@/lib/api-error";
export const runtime = "nodejs";

/** Recent on-chain activity for a market's pool and trading market, parsed by Helius. */
export async function GET(req: NextRequest) {
  try {
    const arenaId = req.nextUrl.searchParams.get("arenaId") || "";
    const user = await sessionUser(req);
    await rateLimit(`pool-activity:${user || req.headers.get("x-forwarded-for") || "anon"}`, 30);
    const arena = (await readState()).arenas.find((a) => a.id === arenaId);
    if (
      !arena ||
      arena.sample ||
      (arena.visibility !== "public" && !arena.members.includes(user || ""))
    )
      return NextResponse.json({ error: "Market not found" }, { status: 404 });
    if (!heliusKey())
      return NextResponse.json({ available: false, activity: [] });
    const addresses = [arena.vaultAddress, arena.marketAddress].filter(
      (v): v is string => !!v,
    );
    const lists = await Promise.all(
      addresses.map((a) => addressActivity(a, MINT).catch(() => [])),
    );
    const seen = new Set<string>();
    const activity = lists
      .flat()
      .filter((t) => !seen.has(t.signature) && seen.add(t.signature))
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 15);
    return NextResponse.json(
      { available: true, activity },
      { headers: { "Cache-Control": "private, max-age=15" } },
    );
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
