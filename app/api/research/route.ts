import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, sessionUser } from "@/lib/auth";
import { runResearch } from "@/lib/research";
import { z } from "zod";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET() {
  return NextResponse.json(
    { configured: !!process.env.OPENAI_API_KEY },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) throw Error("Origin rejected");
    const user = await sessionUser(req);
    if (!user)
      return NextResponse.json({ error: "Sign in first" }, { status: 401 });
    const d = z
      .object({ arenaId: z.string().min(1).max(100), consent: z.literal(true) })
      .parse(await req.json());
    return NextResponse.json(
      { report: await runResearch(user, d.arenaId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
