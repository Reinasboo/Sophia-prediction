import { NextRequest, NextResponse } from "next/server";
import { sessionUser, sameOrigin } from "@/lib/auth";
import {
  prepareAccountLink,
  listAccountLinks,
  approveAccountLink,
} from "@/lib/account-links";
import { rateLimit, db } from "@/lib/store";
import { z } from "zod";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const id = await sessionUser(req);
  if (!id)
    return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  return NextResponse.json(await listAccountLinks(id), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) throw Error("Origin rejected");
    const id = await sessionUser(req);
    if (!id)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`account-link:${id}`, 15);
    const data = z
      .object({
        action: z.enum(["prepare", "approve", "cancel"]),
        platform: z.enum(["telegram", "discord"]).optional(),
        requestId: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
      })
      .parse(await req.json());
    if (data.action === "prepare") {
      if (!data.platform) throw Error("Choose a platform");
      return NextResponse.json(await prepareAccountLink(id, data.platform));
    }
    if (!data.requestId) throw Error("Choose a verified link request");
    if (data.action === "approve")
      return NextResponse.json(await approveAccountLink(id, data.requestId));
    await db
      .prepare(
        "DELETE FROM platform_links WHERE token_hash=? AND user_id=? AND confirmed=0",
      )
      .run(data.requestId, id);
    return NextResponse.json({ cancelled: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
