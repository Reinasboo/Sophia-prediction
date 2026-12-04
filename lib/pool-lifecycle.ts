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
      ? "Trading opens after funding closes, eligible opening odds and the 2 USDC minimum are met, and the creator signs the launch."
      : !enoughFunding
        ? "Minimum funding was not reached. Committers can request a refund."
        : !validOdds
          ? "Opening odds must be between 1% and 99%, with funding on both sides. Committers can request a refund."
          : launchWindowClosed
            ? "Fewer than five trading minutes remain. The launch window has closed; committers can request a refund."
            : "The creator can launch this funded market before its event deadline.",
  };
}
