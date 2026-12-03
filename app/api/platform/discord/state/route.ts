import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { sameOrigin } from "@/lib/auth";
import { db, hash, rateLimit } from "@/lib/store";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET)
      return NextResponse.json(
        { error: "Discord is not configured" },
        { status: 503 },
      );
    await rateLimit(
      `discord-state:${req.headers.get("x-forwarded-for") || "local"}`,
      20,
    );
    const state = randomBytes(24).toString("hex"),
      verifier = randomBytes(32).toString("base64url");
    await db
      .prepare("INSERT INTO challenges VALUES(?,?,?)")
      .run(`discord:${hash(state)}`, verifier, Date.now() + 300000);
    const response = NextResponse.json(
      {
        state,
        challenge: createHash("sha256").update(verifier).digest("base64url"),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    response.cookies.set("sophia-discord-state", state, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: 300,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Could not start Discord authentication. Please retry." },
      { status: 503 },
    );
  }
}
