import { NextRequest, NextResponse } from "next/server";
import { publicState } from "@/lib/services";
import { sessionUser } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    return NextResponse.json(await publicState(await sessionUser(req)), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Sophia storage is unavailable. Check the database connection; Supabase direct connections require IPv6, while its pooler supports IPv4.",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
