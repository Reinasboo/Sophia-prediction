import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import { sessionUser, sameOrigin } from "@/lib/auth";
import { db, hash, mutate, rateLimit } from "@/lib/store";
import { z } from "zod";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const userId = await sessionUser(req);
    if (!userId)
      return NextResponse.json(
        { error: "Create a points profile first" },
        { status: 401 },
      );
    if (!sameOrigin(req)) throw Error("Origin rejected");
    await rateLimit(`wallet:${userId}`, 20);
    const data = await req.json();
    const address = new PublicKey(
      z.string().min(32).max(44).parse(data.address),
    );
    if (!PublicKey.isOnCurve(address))
      throw Error("Wallet address is not on curve");
    if (data.action === "challenge") {
      const token = randomBytes(24).toString("hex");
      const message = `Sophia wallet verification\nOrigin: ${req.nextUrl.origin}\nWallet: ${address.toBase58()}\nProfile: ${userId}\nCluster: Solana devnet\nNonce: ${token}\nIssued: ${new Date().toISOString()}\nThis message does not authorise a transfer.`;
      await db
        .prepare("INSERT INTO challenges VALUES(?,?,?)")
        .run(hash(`${userId}:${token}`), message, Date.now() + 300000);
      return NextResponse.json({ token, message });
    }
    if (data.action !== "verify") throw Error("Invalid wallet action");
    const token = z.string().length(48).parse(data.token);
    const key = hash(`${userId}:${token}`);
    const challenge = (await db
      .prepare("SELECT message,expires FROM challenges WHERE token=?")
      .get(key)) as { message: string; expires: number } | undefined;
    if (!challenge || challenge.expires < Date.now())
      throw Error("Wallet challenge expired");
    const signature = Uint8Array.from(
      z
        .array(z.number().int().min(0).max(255))
        .length(64)
        .parse(data.signature),
    );
    if (
      !challenge.message.includes(`Wallet: ${address.toBase58()}\n`) ||
      !nacl.sign.detached.verify(
        new TextEncoder().encode(challenge.message),
        signature,
        address.toBytes(),
      )
    )
      throw Error("Wallet signature verification failed");
    const consumed = await db
      .prepare(
        "DELETE FROM challenges WHERE token=? AND expires>? RETURNING token",
      )
      .get(key, Date.now());
    if (!consumed) throw Error("Wallet challenge was already used or expired");
    const targetUserId = await mutate((s) => {
      const existing = s.profiles.find((p) => p.wallet === address.toBase58());
      if (existing && existing.id !== userId) return existing.id;
      const p = s.profiles.find((p) => p.id === userId)!;
      p.wallet = address.toBase58();
      return userId;
    });
    const response = NextResponse.json({
      verified: true,
      restored: targetUserId !== userId,
    });
    if (targetUserId !== userId) {
      const token = randomBytes(32).toString("hex");
      await db
        .prepare("INSERT INTO sessions VALUES(?,?,?)")
        .run(hash(token), targetUserId, Date.now() + 30 * 86400000);
      response.cookies.set("sophia-session", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 30 * 86400,
      });
    }
    return response;
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
