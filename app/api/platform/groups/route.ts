import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/store";
import {
  listGroupLinks,
  prepareGroupLink,
  approveGroupLink,
  disconnectGroup,
} from "@/lib/group-links";
import { z } from "zod";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    return NextResponse.json(
      await listGroupLinks(
        user,
        z.string().min(1).parse(req.nextUrl.searchParams.get("groupId")),
      ),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) throw Error("Origin rejected");
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`group-link:${user}`, 15);
    const d = z
      .object({
        action: z.enum(["prepare", "approve", "disconnect"]),
        groupId: z.string().optional(),
        platform: z.enum(["telegram", "discord"]).optional(),
        id: z.string().optional(),
      })
      .parse(await req.json());
    if (d.action === "prepare") {
      if (!d.groupId || !d.platform) throw Error("Choose a group and platform");
      return NextResponse.json(
        await prepareGroupLink(user, d.groupId, d.platform),
      );
    }
    if (!d.id) throw Error("Choose a connection");
    if (d.action === "approve")
      return NextResponse.json(await approveGroupLink(user, d.id));
    await disconnectGroup(user, d.id);
    return NextResponse.json({ disconnected: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
