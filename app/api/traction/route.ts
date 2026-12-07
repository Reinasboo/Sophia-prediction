import { NextResponse } from "next/server";
import { readState } from "@/lib/store";
import { traction } from "@/lib/traction";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public traction figures: real users and the team's test activity, kept separate. */
export async function GET() {
  return NextResponse.json(traction(await readState()), {
    headers: { "Cache-Control": "public, max-age=60" },
  });
}
