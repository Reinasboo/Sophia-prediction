import { NextRequest, NextResponse } from "next/server";
import { platformUser } from "@/lib/platform";
import { db, hash, rateLimit } from "@/lib/store";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { sameOrigin } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET)
      return NextResponse.json(
        { error: "Discord OAuth is not configured" },
        { status: 503 },
      );
    await rateLimit(
      `discord:${req.headers.get("x-forwarded-for") || "local"}`,
      20,
    );
    const { code, state } = z
      .object({
        code: z.string().min(8).max(1000),
        state: z.string().regex(/^[a-f0-9]{48}$/),
      })
      .parse(await req.json());
    if (req.cookies.get("sophia-discord-state")?.value !== state)
      throw Error("Discord authentication state does not match this browser");
    const challenge = await db
      .prepare(
        "DELETE FROM challenges WHERE token=? AND expires>? RETURNING message",
      )
      .get(`discord:${hash(state)}`, Date.now());
    if (!challenge)
      throw Error("Discord authentication expired or was already used");
    const form = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      code_verifier: String(challenge.message),
    });
    const token = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    if (!token.ok) throw Error("Discord token exchange failed");
    const auth = await token.json();
    const res = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${auth.access_token}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("Discord user verification failed");
    const user = await res.json();
    if (!/^\d+$/.test(user.id)) throw Error("Invalid Discord identity");
    const userId = await platformUser(
      "discord",
      user.id,
      String(user.global_name || user.username).slice(0, 40),
    );
    const session = randomBytes(32).toString("hex");
    await db
      .prepare("INSERT INTO sessions VALUES(?,?,?)")
      .run(hash(session), userId, Date.now() + 86400000);
    const response = NextResponse.json({
      access_token: auth.access_token,
      userId,
    });
    response.cookies.set("sophia-session", session, {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      path: "/",
      maxAge: 86400,
      partitioned: true,
    });
    response.cookies.delete("sophia-discord-state");
    return response;
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 401 });
  }
}
