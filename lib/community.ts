import { groupForecast, type State } from "./domain";

export const COMMUNITY_MINIMUM = 5;
/** Compare accepted battles using their original, frozen membership lists. */
export function communityIntelligence(state: State) {
  const pairs = new Map<
    string,
    {
      a: string;
      b: string;
      events: Set<string>;
      agreements: number;
      decisive: number;
      scoreA: number;
      scoreB: number;
      earlierA: number;
      earlierB: number;
    }
  >();
  for (const battle of state.battles) {
    const arena = state.arenas.find((a) => a.id === battle.arenaId);
    if (
      !arena ||
      arena.sample ||
      !arena.resolution ||
      ["DISPUTED", "VOIDED"].includes(arena.stage) ||
      battle.status === "OPEN" ||
      !battle.membersA ||
      !battle.membersB ||
      battle.groupA === battle.groupB
    )
      continue;
    // Shared membership would make a group comparison dependent on the same records.
    if (battle.membersA.some((id) => battle.membersB!.includes(id))) continue;
    const ids = [battle.groupA, battle.groupB].sort();
    if (!ids.every((id) => state.groups.some((g) => g.id === id))) continue;
    const members =
      ids[0] === battle.groupA
        ? [battle.membersA, battle.membersB]
        : [battle.membersB, battle.membersA];
    const [fa, fb] = members.map((m) => groupForecast(state, arena.id, m));
    if (
      fa.consensus === null ||
      fb.consensus === null ||
      fa.consensusBrier === null ||
      fb.consensusBrier === null
    )
      continue;
    const key = JSON.stringify(ids);
    const row = pairs.get(key) || {
      a: ids[0],
      b: ids[1],
      events: new Set<string>(),
      agreements: 0,
      decisive: 0,
      scoreA: 0,
      scoreB: 0,
      earlierA: 0,
      earlierB: 0,
    };
    if (row.events.has(arena.id)) continue;
    row.events.add(arena.id);
    if (fa.consensus !== 0.5 && fb.consensus !== 0.5) {
      row.decisive++;
      if (fa.consensus > 0.5 === fb.consensus > 0.5) row.agreements++;
    }
    row.scoreA += fa.consensusBrier;
    row.scoreB += fb.consensusBrier;
    const first = members.map((m) =>
      Math.min(
        ...state.predictions
          .filter(
            (p) => p.arenaId === arena.id && m.includes(p.userId) && p.revealed,
          )
          .map((p) => Date.parse(p.created)),
      ),
    );
    if (first[0] < first[1]) row.earlierA++;
    if (first[1] < first[0]) row.earlierB++;
    pairs.set(key, row);
  }
  return [...pairs.values()]
    .map((row) => ({
      a: row.a,
      b: row.b,
      n: row.events.size,
      qualified: row.events.size >= COMMUNITY_MINIMUM,
      agreement: row.decisive ? row.agreements / row.decisive : null,
      decisive: row.decisive,
      scoreA: row.scoreA / row.events.size,
      scoreB: row.scoreB / row.events.size,
      earlierA: row.earlierA,
      earlierB: row.earlierB,
    }))
    .sort(
      (a, b) => b.n - a.n || a.a.localeCompare(b.a) || a.b.localeCompare(b.b),
    );
}
