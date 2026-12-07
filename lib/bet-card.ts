import type { Arena, State } from "./domain";

export type BetSide = { names: string[]; people: number; atomic: bigint };
export type BetCard = {
  title: string;
  group: string;
  yes: BetSide;
  no: BetSide;
  /** YES share of the funded pool in [0, 1], or null before anyone has funded. */
  yesShare: number | null;
  status: string;
  closes: string;
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "Someone";
const dateLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

/**
 * What a bet card shows, built only from recorded, funded predictions: who backed each
 * side and how much verified USDC they committed. Nothing is estimated.
 */
export function betCard(state: State, arena: Arena, now = Date.now()): BetCard {
  const sides = { YES: emptySide(), NO: emptySide() };
  for (const p of state.predictions) {
    if (p.arenaId !== arena.id || !p.revealed || !p.funding) continue;
    const side = sides[p.revealed.side];
    if (!side) continue;
    const profile = state.profiles.find((v) => v.id === p.userId);
    side.people += 1;
    side.atomic += BigInt(p.funding.amountAtomic);
    if (side.names.length < 3) side.names.push(firstName(profile?.name || ""));
  }
  const total = sides.YES.atomic + sides.NO.atomic;
  const status = arena.resolution
    ? `Resolved ${arena.resolution.side}`
    : arena.stage === "VOIDED"
      ? "Voided, funds refundable"
      : now < Date.parse(arena.commitDeadline)
        ? arena.vaultAddress
          ? "Open for bets"
          : "Waiting for the pool to open"
        : now < Date.parse(arena.deadline)
          ? "Bets closed, waiting for the result"
          : "Waiting for the result";
  return {
    title: arena.title,
    group: arena.group,
    yes: sides.YES,
    no: sides.NO,
    yesShare: total > 0n ? Number((sides.YES.atomic * 10000n) / total) / 10000 : null,
    status,
    closes: `Bets close ${dateLabel.format(new Date(arena.commitDeadline))}`,
  };
}

function emptySide(): BetSide {
  return { names: [], people: 0, atomic: 0n };
}

export function usdcLabel(atomic: bigint) {
  const whole = atomic / 1_000_000n;
  const cents = (atomic % 1_000_000n) / 10_000n;
  return `${whole.toLocaleString("en-US")}${cents ? `.${cents.toString().padStart(2, "0")}` : ""} USDC`;
}
