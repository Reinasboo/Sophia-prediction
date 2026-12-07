import { NextRequest, NextResponse } from "next/server";
import { sessionUser, sameOrigin } from "@/lib/auth";
import { recordProof, syncChain } from "@/lib/chain";
import { rateLimit, readState } from "@/lib/store";
import { predictClient, marketRead } from "@/lib/integrations";
import { PublicKey } from "@solana/web3.js";
import { z } from "zod";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) throw Error("Origin rejected");
    const userId = await sessionUser(req);
    if (!userId)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`chain:${userId}`, 20);
    const input = z
      .object({
        action: z.enum(["proof", "attach", "sync", "read"]),
        layer: z.enum(["event", "sophia"]).default("event"),
        arenaId: z.string().optional(),
        predictionId: z.string().optional(),
        vaultAddress: z.string().min(32).max(44).optional(),
        signature: z.string().min(64).max(100).optional(),
      })
      .parse(await req.json());
    if (input.action === "proof") {
      if (!input.signature || !input.predictionId) throw Error("Missing proof");
      return NextResponse.json(
        await recordProof(userId, input.predictionId, input.signature),
      );
    }
    if (!input.arenaId) throw Error("Market required");
    if (input.action === "read") {
      const a = (await readState()).arenas.find((a) => a.id === input.arenaId);
      const pool = input.layer === "event" ? a : a?.sophia;
      if (!a ||
        (!a.members.includes(userId) && a.visibility !== "public") ||
        !pool?.vaultAddress)
        throw Error("Vault not available");
      const client = await predictClient();
      const v =
        a.currency === "USDC"
          ? await client.fetchBetVault(new PublicKey(pool.vaultAddress))
          : await client.fetchVault(new PublicKey(pool.vaultAddress));
      if (!v) throw Error("Vault unavailable");
      return NextResponse.json({
        yesAtomic: v.yesTotal.toString(),
        noAtomic: v.noTotal.toString(),
        minimumAtomic: v.minTotal.toString(),
        launched: v.launched,
        refunding: "refunding" in v ? v.refunding : false,
        settled: "settled" in v ? v.settled : false,
        voided: "voided" in v ? v.voided : false,
        voidEligibleAt:
          "voidGraceSecs" in v
            ? v.marketEndTs.toNumber() + v.voidGraceSecs.toNumber()
            : undefined,
        commitEndTs: v.commitEndTs.toNumber(),
        marketEndTs: v.marketEndTs.toNumber(),
        market: pool.marketAddress
          ? await marketRead(pool.marketAddress)
          : null,
      });
    }
    if (!input.vaultAddress || !input.signature)
      throw Error("A vault and confirmed transaction are required");
    return NextResponse.json(
      await syncChain(
        userId,
        input.arenaId,
        input.vaultAddress,
        input.signature,
        input.action === "attach",
        input.layer,
      ),
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
