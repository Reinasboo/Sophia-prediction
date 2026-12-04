import { NextRequest, NextResponse } from "next/server";
import { authenticateDeveloper } from "@/lib/developer-api";
import {
  transactionCommandSchema,
  transactionCommand,
  listTransactions,
} from "@/lib/transactions";
import { agentError } from "@/lib/agent-api";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  try {
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      "transactions:read",
    );
    return NextResponse.json(
      { version: "1", data: await listTransactions(user) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
export async function POST(req: NextRequest) {
  try {
    const command = transactionCommandSchema.parse(await req.json());
    const scope =
      command.action === "prepare" || command.action === "cancel"
        ? "transactions:prepare"
        : command.action === "submit"
          ? "transactions:submit"
          : "transactions:read";
    const requirements =
      command.action === "prepare" && command.data.kind.startsWith("commit-")
        ? ([scope, "forecasts:write"] as const)
        : scope;
    const user = await authenticateDeveloper(
      req.headers.get("authorization"),
      requirements,
    );
    return NextResponse.json(
      { version: "1", data: await transactionCommand(user, command) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return agentError(error);
  }
}
