import type { Arena, Side } from "./domain";
import type { ExposureReport, ExposureRow } from "./portfolio-types";
import type { MarketRelationship } from "./relationships";
export function exposureDirection(
  rows: ExposureRow[],
  arenaId: string,
): Side | "BOTH" | null {
  const entries = rows.filter(
    (r) =>
      r.arenaId === arenaId &&
      r.layer === "event" &&
      r.status === "READ" &&
      !r.voided &&
      !r.resolvedSide,
  );
  const yes = entries.some(
      (r) =>
        BigInt(r.yesTokens || "0") > 0n || BigInt(r.yesCommitted || "0") > 0n,
    ),
    no = entries.some(
      (r) =>
        BigInt(r.noTokens || "0") > 0n || BigInt(r.noCommitted || "0") > 0n,
    );
  return yes && no ? "BOTH" : yes ? "YES" : no ? "NO" : null;
}
export function relationshipExposure(
  rows: ExposureRow[],
  r: MarketRelationship,
) {
  const source = exposureDirection(rows, r.sourceId),
    target = exposureDirection(rows, r.targetId);
  if (!source || !target) return "No shared unsettled directional position";
  if (r.status === "INVALIDATED")
    return "The shared thesis has been invalidated";
  if (source === "BOTH" || target === "BOTH")
    return "Two-sided exposure — inspect the amounts";
  if (r.type === "contradictory" && source === "YES" && target === "YES")
    return "Potential contradiction between held YES outcomes";
  if (r.direction === "positive" || r.direction === "negative") {
    const reinforcing =
      r.direction === "positive" ? source === target : source !== target;
    return reinforcing
      ? "Reinforcing exposure to the declared relationship"
      : "Opposing directions — a hedge is not established";
  }
  return "Shared assumption — review its conditions";
}
export function scenarioOutcome(
  arenaId: string,
  layer: "event" | "sophia",
  report: ExposureReport,
  arenas: Arena[],
  choices: Record<string, Side>,
): Side | null {
  const row = report.rows.find(
    (r) => r.arenaId === arenaId && r.layer === layer,
  );
  if (row?.resolvedSide) return row.resolvedSide;
  if (layer === "sophia") return choices[`${arenaId}:${layer}`] || "NO";
  const arena = arenas.find((a) => a.id === arenaId);
  if (
    !arena ||
    arena.stage === "DISPUTED" ||
    arena.stage === "VOIDED" ||
    row?.voided
  )
    return null;
  if (!arena.correlation) return choices[`${arenaId}:event`] || "NO";
  const matches: boolean[] = [];
  for (const leg of arena.correlation.legs) {
    const source = arenas.find((a) => a.id === leg.arenaId);
    if (
      !source ||
      source.correlation ||
      source.stage === "DISPUTED" ||
      source.stage === "VOIDED"
    )
      return null;
    const sourceRow = report.rows.find(
      (r) => r.arenaId === leg.arenaId && r.layer === "event",
    );
    if (sourceRow?.voided) return null;
    matches.push(
      (sourceRow?.resolvedSide || choices[`${source.id}:event`] || "NO") ===
        leg.side,
    );
  }
  return (
    arena.correlation.operator === "ANY"
      ? matches.some(Boolean)
      : matches.every(Boolean)
  )
    ? "YES"
    : "NO";
}
export function scenarioPayout(
  report: ExposureReport,
  arenas: Arena[],
  choices: Record<string, Side>,
) {
  let atomic = 0n;
  const excluded: string[] = [];
  for (const row of report.rows.filter((r) => r.status === "READ")) {
    const side = scenarioOutcome(
      row.arenaId,
      row.layer,
      report,
      arenas,
      choices,
    );
    if (!side) {
      if (BigInt(row.yesTokens || "0") + BigInt(row.noTokens || "0") > 0n)
        excluded.push(row.arenaId);
      continue;
    }
    atomic += BigInt(
      side === "YES" ? row.yesTokens || "0" : row.noTokens || "0",
    );
  }
  return { atomic: atomic.toString(), excluded };
}
