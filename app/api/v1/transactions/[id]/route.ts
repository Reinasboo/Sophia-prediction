import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import { getTransaction } from "@/lib/transactions";
import { agentError } from "@/lib/agent-api";
export const runtime = "nodejs";
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      "transactions:read",
    );
    return NextResponse.json(
      {
        version: "1",
        data: await getTransaction(user, (await context.params).id),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
