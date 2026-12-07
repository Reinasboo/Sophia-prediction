import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit, readState } from "@/lib/store";
import { apiError } from "@/lib/api-error";
import { teamTopUp, teamWallet, TOP_UP_USDC } from "@/lib/team-wallet";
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
        const signature = await teamTopUp(wallet);
        return NextResponse.json({ amount: TOP_UP_USDC, sol: 0.02, signature, source: "team" });
      }
      if (response.status === 429)
        throw Error("The devnet faucet has reached its limit for now. Try again later, or ask the person who invited you to send test USDC.");
      throw Error(body.error || "The devnet faucet is unavailable right now. Try again shortly.");
    }
    return NextResponse.json({
      amount: body.amount ?? 1000,
      sol: body.sol ?? 0,
      signature: body.signature,
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
