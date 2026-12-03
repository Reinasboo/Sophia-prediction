import type { Arena, MarketObservation } from "./domain";

/** Only server-fetched, pre-close prices may enter the crowd scoring history. */
export function recordMarketObservation(
  arena: Arena,
  input: {
    crowd: number;
    crowdAt: string;
    referenceClosed?: boolean;
    volume?: string;
  },
) {
  if (arena.sample || arena.resolution || input.referenceClosed) return false;
  const at = Date.parse(input.crowdAt);
  if (
    !Number.isFinite(at) ||
    at > Date.now() + 2000 ||
    at > Date.parse(arena.deadline)
  )
    return false;
  if (!Number.isFinite(input.crowd) || input.crowd < 0 || input.crowd > 100)
    throw Error("Invalid market observation");
  const source = arena.source === "polymarket" ? "polymarket" : "predict";
  const sourceId =
    source === "polymarket" ? arena.sourceId : arena.marketAddress;
  if (!sourceId) return false;
  const entry: MarketObservation = {
    at: input.crowdAt,
    yes: input.crowd,
    source,
    sourceId,
    volume: input.volume,
  };
  const history = (arena.marketObservations ??= []);
  const last = history.at(-1);
  if (last && at <= Date.parse(last.at)) return false;
  if (last && (last.source !== source || last.sourceId !== sourceId))
    throw Error("Market observation source cannot change");
  history.push(entry);
  arena.crowdOpening ??= { ...entry };
  // Preserve the opening benchmark and the most recent observations without unbounded records.
  if (history.length > 2000) history.splice(1, history.length - 2000);
  arena.crowd = entry.yes;
  arena.crowdAt = entry.at;
  return true;
}
export function freezeCrowdBenchmark(arena: Arena) {
  if (arena.crowdClosing) return;
  const close = Date.parse(arena.deadline);
  const last = arena.marketObservations
    ?.filter((o) => Date.parse(o.at) <= close)
    .at(-1);
  if (last) arena.crowdClosing = { ...last };
}
