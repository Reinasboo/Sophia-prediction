import { NextRequest, NextResponse } from "next/server";
import { randomBytes, randomUUID } from "node:crypto";
import { db, mutate, hash, rateLimit } from "@/lib/store";
import { z } from "zod";
export const runtime = "nodejs";
import { sessionUser, sameOrigin } from "@/lib/auth";
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    await rateLimit(
      `session:${req.headers.get("x-forwarded-for") || "local"}`,
      20,
    );
    const { name } = z
      .object({ name: z.string().trim().min(2).max(40) })
      .parse(await req.json());
    const existing = await sessionUser(req);
    if (existing) return NextResponse.json({ id: existing });
    const user = {
      id: randomUUID(),
      name,
      bio: "",
      points: 1000,
      joined: new Date().toISOString(),
    };
    await mutate((s) => s.profiles.push(user));
    const token = randomBytes(32).toString("hex");
    await db
      .prepare("INSERT INTO sessions VALUES(?,?,?)")
      .run(hash(token), user.id, Date.now() + 30 * 86400000);
    const res = NextResponse.json({ id: user.id });
    res.cookies.set("sophia-session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 30 * 86400,
    });
    return res;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Invalid request" },
      { status: 400 },
    );
  }
}
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
  const token = req.cookies.get("sophia-session")?.value;
  if (token)
    await db.prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("sophia-session");
  return res;
}
