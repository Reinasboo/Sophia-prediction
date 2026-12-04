import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import { deskCommand, deskCommandSchema, deskView } from "@/lib/trading-desk";
import { agentError } from "@/lib/agent-api";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await authenticateDeveloper(req.headers.get("authorization"), [
      "profile:read",
      "arenas:read",
    ]);
    return NextResponse.json(
      {
        version: "1",
        data: await deskView(
          user,
          req.nextUrl.searchParams.get("rootId") || "",
        ),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
export async function POST(req: NextRequest) {
  try {
    const command = deskCommandSchema.parse(await req.json());
    const scope = command.action.startsWith("catalyst-")
      ? "evidence:write"
      : "arenas:write";
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      scope,
    );
    return NextResponse.json(
      { version: "1", data: await deskCommand(user, command) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
