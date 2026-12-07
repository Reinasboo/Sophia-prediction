import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit, readState } from "@/lib/store";
import { apiError } from "@/lib/api-error";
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
    if (response.status === 429)
      throw Error("This wallet already received test USDC in the last hour. Try again later.");
    if (!response.ok || !body.ok)
      throw Error(body.error || "The devnet faucet is unavailable right now. Try again shortly.");
    return NextResponse.json({
      amount: body.amount ?? 1000,
      sol: body.sol ?? 0,
      signature: body.signature,
    });
  } catch (error) {
    return NextResponse.json({ error: apiError(error) }, { status: 400 });
  }
}
