import type { Arena } from "./domain";

/** The single wording for a market's state, from recorded app and chain fields. Used on cards, maps, badges and the spotlight. */
export function marketState(a: Arena, now = Date.now()) {
  if (a.resolution)
    return { text: `Resolved ${a.resolution.side}`, tone: "done" };
  if (a.stage === "VOIDED") return { text: "Voided", tone: "done" };
  if (a.marketAddress && Date.parse(a.deadline) > now)
    return a.crowd === undefined
      ? { text: "Trading", tone: "live" }
      : { text: `${Math.round(a.crowd)}% YES`, tone: "live" };
  if (Date.parse(a.deadline) <= now)
    return { text: "Awaiting result", tone: "quiet" };
  if (a.vaultAddress && Date.parse(a.commitDeadline) > now)
    return { text: "Funding open", tone: "open" };
  if (a.vaultAddress) return { text: "Awaiting launch", tone: "quiet" };
  return { text: "Needs a USDC pool", tone: "quiet" };
}
