import { NextRequest, NextResponse } from "next/server";
import { sessionUser } from "@/lib/auth";
import { invitationPreview } from "@/lib/invitations";
import { rateLimit, hash } from "@/lib/store";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  };
  try {
    await rateLimit(
      `invite-preview:${hash(req.headers.get("x-forwarded-for") || "local")}`,
      80,
    );
    const preview = await invitationPreview(
      req.nextUrl.searchParams.get("code") || "",
      await sessionUser(req),
    );
    if (!preview)
      return NextResponse.json(
        {
          error:
            "This invitation is no longer available. Ask the person who invited you for a new link.",
        },
        { status: 404, headers },
      );
    if (preview.unavailable)
      return NextResponse.json(
        {
          error:
            "This invitation has expired or reached its member limit. Ask the arena creator for a new link.",
        },
        { status: 410, headers },
      );
    return NextResponse.json(preview, { headers });
  } catch {
    return NextResponse.json(
      { error: "We couldn’t open this invitation. Please try again." },
      { status: 503, headers },
    );
  }
}
