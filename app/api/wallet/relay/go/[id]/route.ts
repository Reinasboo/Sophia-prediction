import { NextRequest, NextResponse } from "next/server";
import { loadRelay } from "@/lib/wallet-relay";
export const runtime = "nodejs";

/** QR target: a phone that scans the code is sent on to the current wallet request. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const record = await loadRelay(id);
  if (!record?.link || record.status !== "waiting")
    return new NextResponse(
      "This wallet request has finished or expired. Start again in Sophia.",
      { status: 410, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  return NextResponse.redirect(record.link, {
    status: 302,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
