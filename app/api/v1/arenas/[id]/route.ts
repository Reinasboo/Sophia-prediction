import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import { publicState } from "@/lib/services";
export const runtime = "nodejs";
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await authenticateDeveloper(
        req.headers.get("authorization"),
        "arenas:read",
      ),
      { id } = await context.params,
      s = await publicState(user),
      a = s.arenas.find((a) => a.id === id);
    if (!a)
      return NextResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Arena not found or unavailable to this token owner",
          },
        },
        { status: 404 },
      );
    return NextResponse.json(
      {
        version: "1",
        data: {
          id: a.id,
          parentArenaId: a.parentArenaId,
          marketDimension:
            a.marketDimension || (a.parentArenaId ? "consequence" : "event"),
          correlation: a.correlation,
          relationships: s.marketRelationships.filter(
            (r) =>
              r.sourceId === a.id || r.targetId === a.id || r.rootId === a.id,
          ),
          currency: a.currency,
          vaultAddress: a.vaultAddress,
          marketAddress: a.marketAddress,
          title: a.title,
          description: a.description,
          category: a.category,
          source: a.source,
          sourceUrl: a.sourceUrl,
          visibility: a.visibility,
          stage: a.stage,
          deadline: a.deadline,
          observationStart: a.observationStart,
          commitDeadline: a.commitDeadline,
          rules: {
            yes: a.yesCondition,
            no: a.noCondition,
            resolutionSource: a.resolutionSource,
          },
          snapshot: a.snapshot,
          reference:
            a.crowd === undefined
              ? null
              : {
                  probability: a.crowd / 100,
                  at: a.crowdAt,
                  closed: a.referenceClosed,
                },
          resolution: a.resolution,
          evidence: a.evidence,
          path: a.path,
          predictions: s.predictions
            .filter((p) => p.arenaId === id && p.revealed)
            .map((p) => ({
              id: p.id,
              userId: p.userId,
              hash: p.hash,
              created: p.created,
              side: p.revealed!.side,
              confidence: p.revealed!.confidence,
              reason: p.revealed!.reason,
              updates: p.updates,
            })),
          illustrative: !!a.sample,
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    const message = (e as Error).message;
    return NextResponse.json(
      {
        error: {
          code: message.includes("Too many") ? "RATE_LIMITED" : "UNAUTHORIZED",
          message,
        },
      },
      { status: message.includes("Too many") ? 429 : 401 },
    );
  }
}
