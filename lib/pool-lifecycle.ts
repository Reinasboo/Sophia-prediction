type Pool = {
  yesAtomic: string;
  noAtomic: string;
  minimumAtomic: string;
  commitEndTs: number;
  marketEndTs: number;
  launched: boolean;
  refunding?: boolean;
  settled: boolean;
  voided: boolean;
  voidEligibleAt?: number;
  market?: { resolved: boolean } | null;
};

/** PREDICT Bet Vault v2 accepts commitments for at most 7 days. */
export const MAX_COMMIT_MS = 7 * 24 * 60 * 60 * 1000;
/** PREDICT markets run at most 30 days after funding closes. */
export const MAX_MARKET_MS = 30 * 24 * 60 * 60 * 1000;
/** The market must stay open at least ten minutes after funding closes. */
export const MIN_MARKET_MS = 10 * 60 * 1000;

/**
 * Returns why a USDC market with these deadlines could never get a PREDICT pool,
 * or null when the schedule is fundable. Used at creation so unfundable markets
 * are rejected up front instead of failing later at pool setup.
 */
export function predictScheduleError(
  commitDeadline: string,
  deadline: string,
  now = Date.now(),
): string | null {
  const commit = Date.parse(commitDeadline),
    end = Date.parse(deadline);
  if (!Number.isFinite(commit) || commit <= now)
    return "Choose a prediction closing time in the future.";
  if (!Number.isFinite(end) || end <= commit)
    return "The event deadline must be after predictions close.";
  if (commit - now > MAX_COMMIT_MS)
    return "USDC pools accept predictions for up to 7 days. Choose a prediction closing time within the next 7 days.";
  if (end - commit < MIN_MARKET_MS)
    return "Allow at least ten minutes between predictions closing and the event deadline so the USDC market can launch.";
  if (end - commit > MAX_MARKET_MS)
    return "USDC markets can trade for up to 30 days after predictions close. Move the event deadline closer.";
  return null;
}

/** PREDICT requires opening odds within 1–99%, in addition to the funding minimum. */
export function poolLifecycle(pool: Pool, now = Date.now()) {
  const yes = BigInt(pool.yesAtomic),
    no = BigInt(pool.noAtomic),
    total = yes + no;
  const fundingClosed = now >= pool.commitEndTs * 1000;
  const expired = now >= pool.marketEndTs * 1000;
  const launchWindowClosed = now + 300_000 >= pool.marketEndTs * 1000;
  const enoughFunding = total >= BigInt(pool.minimumAtomic);
  const validOdds = total > 0n && yes * 100n >= total && no * 100n >= total;
  const refundable =
    !pool.launched &&
    fundingClosed &&
    (!!pool.refunding || !enoughFunding || !validOdds || launchWindowClosed);
  return {
    canLaunch:
      !pool.launched &&
      !pool.refunding &&
      fundingClosed &&
      !launchWindowClosed &&
      enoughFunding &&
      validOdds,
    canTrade:
      pool.launched && !expired && !pool.market?.resolved && !pool.voided,
    canRefund: refundable,
    canVoid:
      pool.launched &&
      !pool.market?.resolved &&
      !pool.voided &&
      pool.voidEligibleAt !== undefined &&
      now >= pool.voidEligibleAt * 1000,
    canClaim: pool.settled || pool.voided,
    label: pool.voided
      ? "Refunds available"
      : pool.settled
        ? "Ready to claim"
        : pool.market?.resolved
          ? "Resolved"
          : pool.launched
            ? expired
              ? "Awaiting outcome"
              : "Trading"
            : !fundingClosed
              ? "Funding"
              : refundable
                ? "Funding failed"
                : expired
                  ? "Launch expired"
                  : "Ready to launch",
    launchHelp: !fundingClosed
      ? yes === 0n || no === 0n
        ? `No one has funded ${yes === 0n ? "YES" : "NO"} yet. This pool can only launch with USDC on both sides; if funding closes one-sided, committers are refunded.`
        : "Trading opens after funding closes, eligible opening odds and the 2 USDC minimum are met, and the creator signs the launch."
      : !enoughFunding
        ? "Minimum funding was not reached. Committers can request a refund."
        : !validOdds
          ? "Opening odds must be between 1% and 99%, with funding on both sides. Committers can request a refund."
          : launchWindowClosed
            ? "Fewer than five trading minutes remain. The launch window has closed; committers can request a refund."
            : "The creator can launch this funded market before its event deadline.",
  };
}
