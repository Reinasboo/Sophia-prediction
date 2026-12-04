import { NextResponse } from "next/server";
import { apiError } from "./api-error";
import { act } from "./services";
import { verifyUsdcFunding } from "./usdc-funding";
import { z } from "zod";
import { reconcileArenaTransactions } from "./transactions";
import { readState } from "./store";
import { completeSophia } from "./services";
import { priceAt } from "./integrations";
export const AGENT_ACTIONS = {
  join: "arenas:write",
  "join-invite": "arenas:write",
  reveal: "arenas:write",
  predict: "forecasts:write",
  sophia: "forecasts:write",
  mindshift: "forecasts:write",
  evidence: "evidence:write",
  "evidence-discuss": "evidence:write",
  "evidence-vote": "evidence:write",
  path: "evidence:write",
  "path-vote": "evidence:write",
  settle: "forecasts:write",
  "relationship-create": "evidence:write",
  "relationship-review": "evidence:write",
} as const;
export const agentActionSchema = z.object({
  action: z.enum(
    Object.keys(AGENT_ACTIONS) as [
      keyof typeof AGENT_ACTIONS,
      ...(keyof typeof AGENT_ACTIONS)[],
    ],
  ),
  data: z.record(z.string(), z.unknown()).default({}),
});
export async function agentAction(
  userId: string,
  action: keyof typeof AGENT_ACTIONS,
  data: Record<string, unknown>,
) {
  if (action === "settle") {
    const arenaId = z.string().parse(data.arenaId);
    await reconcileArenaTransactions(userId, arenaId, "sophia");
    const a = (await readState()).arenas.find((a) => a.id === arenaId);
    if (!a?.sophia?.vaultAddress || a.sample || !a.members.includes(userId))
      throw Error("Reaction pool not available");
    const r = a.sophia;
    if (Date.now() / 1000 < r.referenceTime + r.window)
      throw Error("The measurement window is still open");
    const [reference, ending] = await Promise.all([
      priceAt(r.asset, r.referenceTime),
      priceAt(r.asset, r.referenceTime + r.window),
    ]);
    return completeSophia(arenaId, reference, ending);
  }
  if (action === "reveal")
    await reconcileArenaTransactions(userId, String(data.arenaId), "event");
  if (action === "predict" || action === "sophia")
    await verifyUsdcFunding(
      userId,
      data,
      action === "predict" ? "event" : "sophia",
    );
  return act(userId, action, data);
}
export function agentError(error: unknown) {
  const rawMessage = error instanceof Error ? error.message : "";
  const unauthorized = /token|scope|Bearer|revoked/i.test(rawMessage);
  const message = unauthorized
    ? "A valid developer token with the required scope is required."
    : apiError(error);
  const limited = message.includes("Too many");
  return NextResponse.json(
    {
      error: {
        code: limited
          ? "RATE_LIMITED"
          : unauthorized
            ? "UNAUTHORIZED"
            : "INVALID_REQUEST",
        message,
      },
    },
    {
      status: limited ? 429 : unauthorized ? 401 : 400,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
