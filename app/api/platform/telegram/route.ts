import { NextRequest, NextResponse } from "next/server";
import { verifyTelegram, platformUser } from "@/lib/platform";
import { db, hash, rateLimit } from "@/lib/store";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { sameOrigin } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req))
      return NextResponse.json({ error: "Origin rejected" }, { status: 403 });
    if (!process.env.TELEGRAM_BOT_TOKEN)
      return NextResponse.json(
        { error: "Telegram is not configured" },
        { status: 503 },
      );
    await rateLimit(
      `telegram:${req.headers.get("x-forwarded-for") || "local"}`,
      20,
    );
    const { initData } = z
      .object({ initData: z.string().max(10000) })
      .parse(await req.json());
    const identity = verifyTelegram(initData, process.env.TELEGRAM_BOT_TOKEN);
    const userId = await platformUser("telegram", identity.id, identity.name);
    const token = randomBytes(32).toString("hex");
    await db
      .prepare("INSERT INTO sessions VALUES(?,?,?)")
      .run(hash(token), userId, Date.now() + 86400000);
    const res = NextResponse.json({
      userId,
      chatInstance: identity.chatInstance,
    });
    res.cookies.set("sophia-session", token, {
      httpOnly: true,
      sameSite: "none",
      secure: true,
      path: "/",
      maxAge: 86400,
      partitioned: true,
    });
    return res;
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 401 });
  }
}
