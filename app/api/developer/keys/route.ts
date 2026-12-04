import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/store";
import {
  createDeveloperKey,
  listDeveloperKeys,
  revokeDeveloperKey,
  DEVELOPER_SCOPES,
} from "@/lib/developer-api";
import { z } from "zod";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const user = await sessionUser(req);
  if (!user)
    return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  return NextResponse.json(
    { keys: await listDeveloperKeys(user) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) throw Error("Origin rejected");
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    await rateLimit(`keys:${user}`, 10);
    const d = z
      .object({
        action: z.enum(["create", "revoke"]),
        name: z.string().optional(),
        scopes: z
          .array(z.enum(DEVELOPER_SCOPES))
          .max(DEVELOPER_SCOPES.length)
          .optional(),
        id: z.string().optional(),
      })
      .parse(await req.json());
    if (d.action === "create")
      return NextResponse.json(
        await createDeveloperKey(user, d.name || "", d.scopes || []),
        { headers: { "Cache-Control": "private, no-store" } },
      );
    if (!d.id) throw Error("Choose a key");
    await revokeDeveloperKey(user, d.id);
    return NextResponse.json({ revoked: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
