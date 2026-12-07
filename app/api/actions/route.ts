import { NextRequest, NextResponse, after } from "next/server";
import { sessionUser, sameOrigin } from "@/lib/auth";
import {
  act,
  completeSophia,
  createImportedArena,
  primeSophia,
} from "@/lib/services";
import { mutate, rateLimit, readState } from "@/lib/store";
import {
  importMarket,
  priceAt,
  marketRead,
  polymarketReference,
} from "@/lib/integrations";
import { z } from "zod";
import { dispatchAnnouncements } from "@/lib/announcements";
import { recordMarketObservation } from "@/lib/market-observations";
import { verifyUsdcFunding, checkFundingIntent } from "@/lib/usdc-funding";
import { verifyEventResolution } from "@/lib/chain";
import { apiError } from "@/lib/api-error";
import { reconcileArenaTransactions } from "@/lib/transactions";
import { refreshChatCards } from "@/lib/chat-bets";
export const runtime = "nodejs";
function respond(result: unknown, reminders = false) {
  after(async () => {
    try {
      const s = await readState();
      if (
        reminders ||
        s.announcements?.some(
          (j) => j.status === "PENDING" && j.nextAttempt <= Date.now(),
        )
      )
        await dispatchAnnouncements(fetch, 3);
    } catch {
      console.error("Announcement dispatch deferred to scheduler");
    }
  });
  return NextResponse.json({ result });
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    const userId = await sessionUser(req);
    if (!userId)
      return NextResponse.json(
        { error: "Create a profile to continue" },
        { status: 401 },
      );
    await rateLimit(`action:${userId}`);
    const { action, data } = z
      .object({
        action: z.string().max(40),
        data: z.record(z.string(), z.unknown()).default({}),
      })
      .parse(await req.json());
    if (
      typeof data.arenaId === "string" &&
      ["predict", "reveal", "resolve", "join", "void", "settle"].includes(action)
    ) {
      const arenaId = data.arenaId;
      // Redraw any bet cards posted in Telegram or Discord once this response is sent.
      after(() => refreshChatCards(arenaId).catch(() => {}));
    }
    if (action === "funding-check") {
      const layer = z.enum(["event", "sophia"]).parse(data.layer);
      return respond(await checkFundingIntent(userId, data, layer));
    }
    if (action === "reveal")
      await reconcileArenaTransactions(
        userId,
        z.string().parse(data.arenaId),
        "event",
      );
    if (action === "predict" || action === "sophia") {
      await verifyUsdcFunding(
        userId,
        data,
        action === "predict" ? "event" : "sophia",
      );
      return respond(await act(userId, action, data));
    }
    if (action === "import") {
      const { url, group } = z
        .object({
          url: z.string().url(),
          group: z.string().trim().min(2).max(60),
        })
        .parse(data);
      const market = await importMarket(url);
      const arena = await createImportedArena(userId, market, group);
      return NextResponse.json({ result: arena });
    }
    if (action === "prime-sophia") {
      const arenaId = z.string().parse(data.arenaId);
      const a = (await readState()).arenas.find((a) => a.id === arenaId);
      if (!a?.sophia || !a.members.includes(userId))
        throw Error("Round not available");
      return respond(
        await primeSophia(
          arenaId,
          await priceAt(a.sophia.asset, a.sophia.referenceTime),
        ),
        true,
      );
    }
    if (action === "resolve") {
      await verifyEventResolution(
        userId,
        String(data.arenaId),
        String(data.side),
      );
      const result = await act(userId, action, data);
      const arenaId = z.string().parse(data.arenaId);
      const a = (await readState()).arenas.find((a) => a.id === arenaId)!;
      if (process.env.PYTH_API_KEY && a.sophia) {
        try {
          await primeSophia(
            arenaId,
            await priceAt(a.sophia.asset, a.sophia.referenceTime),
          );
        } catch {
          /* Keep the published reference time and pending state; an explicit retry can obtain the eligible observation. */
        }
      }
      return respond(result);
    }
    if (action === "settle") {
      const arenaId = z.string().parse(data.arenaId);
      await reconcileArenaTransactions(userId, arenaId, "sophia");
      const a = (await readState()).arenas.find((a) => a.id === arenaId);
      if (!a?.sophia || !a.members.includes(userId) || a.sample)
        throw Error("Round not available");
      const r = a.sophia;
      const [reference, ending] = await Promise.all([
        priceAt(r.asset, r.referenceTime),
        priceAt(r.asset, r.referenceTime + r.window),
      ]);
      return respond(await completeSophia(arenaId, reference, ending));
    }
    if (action === "market-read") {
      const address = z.string().min(32).max(44).parse(data.address);
      return NextResponse.json({ result: await marketRead(address) });
    }
    if (["refresh-reference", "oracle-create", "mindshift"].includes(action)) {
      const arenaId = z.string().parse(data.arenaId);
      const arena = (await readState()).arenas.find((a) => a.id === arenaId);
      if (!arena || !arena.members.includes(userId))
        throw Error("Join this market first");
      if (
        !arena.sample &&
        (arena.source === "polymarket" || arena.marketAddress)
      ) {
        const reference =
          arena.source === "polymarket"
            ? await polymarketReference(arena.sourceId || "")
            : await marketRead(arena.marketAddress!).then((m) => ({
                crowd: m.price * 100,
                crowdAt: new Date().toISOString(),
                referenceClosed: m.resolved || m.expired,
              }));
        await mutate((s) => {
          const current = s.arenas.find((a) => a.id === arenaId)!;
          if (
            current.sourceId !== arena.sourceId ||
            current.marketAddress !== arena.marketAddress
          )
            throw Error("Source changed; retry");
          recordMarketObservation(current, reference);
          current.referenceClosed = reference.referenceClosed;
        });
      } else if (action === "refresh-reference")
        throw Error("This market has no live external reference");
      if (action === "refresh-reference")
        return NextResponse.json({ result: true });
    }
    return respond(await act(userId, action, data));
  } catch (e) {
    return NextResponse.json(
      {
        error: apiError(e),
      },
      { status: 400 },
    );
  }
}
