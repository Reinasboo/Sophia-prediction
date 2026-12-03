import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import { publicState } from "@/lib/services";
import { stats } from "@/lib/domain";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await authenticateDeveloper(
        req.headers.get("authorization"),
        "profile:read",
      ),
      s = await publicState(user);
    return NextResponse.json(
      {
        version: "1",
        data: {
          id: s.me!.id,
          name: s.me!.name,
          bio: s.me!.bio,
          joined: s.me!.joined,
          statistics: stats(s, user),
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    const message = (e as Error).message;
    return NextResponse.json(
      {
        error: {
          code: message.includes("Too many") ? "RATE_LIMITED" : "UNAUTHORIZED",
          message,
        },
      },
      { status: message.includes("Too many") ? 429 : 401 },
    );
  }
}
