import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit, readState } from "@/lib/store";
import { apiError } from "@/lib/api-error";
import { teamTopUp, teamWallet } from "@/lib/team-wallet";
import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { heliusRpcUrl, rpcUrl } from "@/lib/helius";

/**
 * Make sure the wallet can pay network fees. A wallet with no SOL cannot sign anything, and
 * PREDICT's faucet only sometimes includes SOL. Try a devnet airdrop through Helius first,
 * then the public RPC. Returns the SOL now held.
 */
async function ensureFeeSol(wallet: string) {
  const key = new PublicKey(wallet);
  const read = new Connection(rpcUrl(), "confirmed");
  const have = await read.getBalance(key);
  if (have >= 0.01 * LAMPORTS_PER_SOL) return have / LAMPORTS_PER_SOL;
  for (const url of [heliusRpcUrl(), "https://api.devnet.solana.com"].filter(Boolean)) {
    try {
      const rpc = new Connection(url, "confirmed");
      const signature = await rpc.requestAirdrop(key, 0.05 * LAMPORTS_PER_SOL);
      const latest = await rpc.getLatestBlockhash("confirmed");
      await rpc.confirmTransaction({ signature, ...latest }, "confirmed");
      return (await read.getBalance(key)) / LAMPORTS_PER_SOL;
    } catch {
      /* Airdrops are rate-limited; try the next source. */
    }
  }
  return have / LAMPORTS_PER_SOL;
}
export const runtime = "nodejs";

/**
 * Test funds for a verified wallet from PREDICT's devnet faucet: 1,000 mock USDC and a small
 * amount of devnet SOL for fees, once per wallet per hour. No real value. This is what lets
 * a friend who joins a bet from a chat take part without hunting for devnet tokens.
 */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Create your profile first" }, { status: 401 });
    await rateLimit(`faucet:${user}`, 2, 3600_000);
    const wallet = (await readState()).profiles.find((p) => p.id === user)?.wallet;
    if (!wallet) throw Error("Connect and verify your wallet first");
    const response = await fetch("https://pm-amm-devnet.vercel.app/api/faucet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet, role: "player" }),
      signal: AbortSignal.timeout(20000),
    });
    const body = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      amount?: number;
      sol?: number;
      signature?: string;
      error?: string;
    };
    if (!response.ok || !body.ok) {
      // PREDICT's faucet is capped or down: fall back to a small top-up from the team's
      // devnet wallet, once per wallet per day, so an invited friend can still join.
      if (teamWallet()) {
        await rateLimit(`team-top-up:${wallet}`, 1, 24 * 3600_000);
        const sent = await teamTopUp(wallet).catch(() => null);
        if (sent?.usdc)
          return NextResponse.json({ amount: sent.usdc, sol: sent.sol, signature: sent.signature, source: "team" });
      }
      // No USDC source right now, but SOL for fees still helps: it lets the wallet act once
      // someone sends test USDC.
      const sol = await ensureFeeSol(wallet).catch(() => 0);
      if (sol >= 0.005)
        throw Error(
          `The test USDC faucet has reached its limit for now. Your wallet has ${sol.toFixed(3)} SOL for fees, so ask the person who invited you to send test USDC, or try again later.`,
        );
      if (response.status === 429)
        throw Error("The devnet faucet has reached its limit for now. Try again later, or ask the person who invited you to send test USDC.");
      throw Error(body.error || "The devnet faucet is unavailable right now. Try again shortly.");
    }
    const sol = await ensureFeeSol(wallet).catch(() => body.sol ?? 0);
    return NextResponse.json({
      amount: body.amount ?? 1000,
      sol,
      signature: body.signature,
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
