import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import {
  AGENT_ACTIONS,
  agentActionSchema,
  agentAction,
  agentError,
} from "@/lib/agent-api";
export const runtime = "nodejs";
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const command = agentActionSchema.parse(await req.json());
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      AGENT_ACTIONS[command.action],
    );
    const { id } = await context.params;
    return NextResponse.json(
      {
        version: "1",
        data: await agentAction(user, command.action, {
          ...command.data,
          arenaId: id,
        }),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
