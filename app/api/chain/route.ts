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
    if (!input.arenaId) throw Error("Arena required");
    if (input.action === "read") {
      const a = (await readState()).arenas.find((a) => a.id === input.arenaId);
      if (!a?.members.includes(userId) || !a.vaultAddress)
        throw Error("Vault not available");
      const client = await predictClient();
      const v = await client.fetchVault(new PublicKey(a.vaultAddress));
      if (!v) throw Error("Vault unavailable");
      return NextResponse.json({
        yesAtomic: v.yesTotal.toString(),
        noAtomic: v.noTotal.toString(),
        launched: v.launched,
        commitEndTs: v.commitEndTs.toNumber(),
        marketEndTs: v.marketEndTs.toNumber(),
        market: a.marketAddress ? await marketRead(a.marketAddress) : null,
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
      ),
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
