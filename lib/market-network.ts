import type { Arena, Side } from "./domain";
export const MARKET_DIMENSIONS = [
  "event",
  "action",
  "consequence",
  "correlation",
] as const;
export type MarketDimension = (typeof MARKET_DIMENSIONS)[number];
export const DIMENSION_COPY: Record<
  MarketDimension,
  { title: string; question: string; description: string }
> = {
  event: {
    title: "Event markets",
    question: "What will happen?",
    description: "Outcomes that define how the original event unfolds.",
  },
  action: {
    title: "Action markets",
    question: "Who will respond, and how?",
    description:
      "Responses from governments, companies, institutions and individuals.",
  },
  consequence: {
    title: "Asset & consequence markets",
    question: "What will move or change?",
    description:
      "Prices, policies, economic indicators and other measurable effects.",
  },
  correlation: {
    title: "Correlation markets",
    question: "What will happen together?",
    description:
      "Trade a combination of independently resolved outcomes within a defined window.",
  },
};
export type CorrelationDefinition = {
  operator: "ALL" | "ANY";
  windowStart: string;
  windowEnd: string;
  legs: { arenaId: string; side: Side }[];
};
export function networkRoot(arena: Arena, arenas: Arena[]) {
  let current = arena;
  const visited = new Set<string>();
  while (current.parentArenaId && !visited.has(current.id)) {
    visited.add(current.id);
    const parent = arenas.find((a) => a.id === current.parentArenaId);
    if (!parent) break;
    current = parent;
  }
  return current;
}
export function networkMembers(arena: Arena, arenas: Arena[]) {
  const root = networkRoot(arena, arenas);
  return arenas.filter((a) => networkRoot(a, arenas).id === root.id);
}
export function correlationOutcome(
  definition: CorrelationDefinition,
  arenas: Arena[],
): { side: Side | null; reason: string } {
  let pending = false,
    mismatch = false,
    match = false;
  for (const leg of definition.legs) {
    const a = arenas.find((a) => a.id === leg.arenaId);
    if (!a || a.stage === "DISPUTED" || a.stage === "VOIDED")
      return {
        side: null,
        reason:
          "A linked outcome is unavailable, disputed or void. This combination cannot be resolved yet.",
      };
    if (
      Date.parse(a.observationStart || a.created) <
        Date.parse(definition.windowStart) ||
      Date.parse(a.deadline) > Date.parse(definition.windowEnd)
    )
      return {
        side: null,
        reason:
          "A linked outcome falls outside the published measurement window.",
      };
    if (
      !a.resolution ||
      a.chainResolution?.side !== a.resolution.side ||
      a.chainResolution.marketAddress !== a.marketAddress
    )
      pending = true;
    else if (a.resolution.side !== leg.side) mismatch = true;
    else match = true;
  }
  if (pending)
    return {
      side: null,
      reason: "Waiting for verified outcomes from every linked market.",
    };
  if (definition.operator === "ANY")
    return match
      ? {
          side: "YES",
          reason:
            "At least one linked market resolved to its required outcome; every source outcome is verified.",
        }
      : {
          side: "NO",
          reason:
            "None of the linked markets resolved to its required outcome.",
        };
  return mismatch
    ? {
        side: "NO",
        reason:
          "At least one linked outcome resolved against the required combination.",
      }
    : pending
      ? {
          side: null,
          reason: "Waiting for verified outcomes from the linked markets.",
        }
      : {
          side: "YES",
          reason:
            "Every linked market resolved to its required outcome under the published window rules.",
        };
}
export function validateCorrelation(
  arena: Arena,
  arenas: Arena[],
  userId: string,
) {
  const d = arena.correlation;
  if (!d || arena.marketDimension !== "correlation") return;
  if (new Set(d.legs.map((l) => l.arenaId)).size !== d.legs.length)
    throw Error("Choose different markets for each correlation condition");
  if (
    Date.parse(d.windowStart) >= Date.parse(d.windowEnd) ||
    Date.parse(d.windowEnd) !== Date.parse(arena.deadline)
  )
    throw Error(
      "The correlation window must end at this market’s event deadline",
    );
  const root = networkRoot(arena, arenas);
  for (const leg of d.legs) {
    const linked = arenas.find((a) => a.id === leg.arenaId);
    if (
      !linked ||
      linked.sample ||
      linked.currency !== "USDC" ||
      !linked.members.includes(userId)
    )
      throw Error(
        "Join every linked USDC market before combining its outcomes",
      );
    if (linked.marketDimension === "correlation")
      throw Error(
        "Combine original outcomes rather than nesting correlation markets",
      );
    if (networkRoot(linked, arenas).id !== root.id)
      throw Error(
        "Correlation conditions must belong to the same event network",
      );
    if (arena.visibility === "public" && linked.visibility === "private")
      throw Error("A public combination cannot expose a private market");
    if (
      Date.parse(linked.observationStart || linked.created) <
        Date.parse(d.windowStart) ||
      Date.parse(linked.deadline) > Date.parse(d.windowEnd)
    )
      throw Error(
        "Each linked market’s full observation window must fall within the correlation window",
      );
    if (Date.parse(arena.commitDeadline) >= Date.parse(linked.deadline))
      throw Error(
        "Close combination predictions before the first linked event deadline",
      );
  }
}
