import { test } from "node:test";
import assert from "node:assert/strict";
import { poolLifecycle, predictScheduleError } from "../lib/pool-lifecycle";
const base = {
  yesAtomic: "1000000",
  noAtomic: "1000000",
  minimumAtomic: "2000000",
  commitEndTs: 100,
  marketEndTs: 700,
  launched: false,
  settled: false,
  voided: false,
  voidEligibleAt: 1000,
};
test("launch needs closed funding, the minimum, valid odds and an unexpired market", () => {
  assert.equal(poolLifecycle(base, 99_000).canLaunch, false);
  assert.equal(poolLifecycle(base, 100_000).canLaunch, true);
  assert.equal(poolLifecycle(base, 400_000).canLaunch, false);
  assert.equal(poolLifecycle(base, 400_000).canRefund, true);
  assert.equal(
    poolLifecycle({ ...base, refunding: true }, 100_000).canLaunch,
    false,
  );
  assert.equal(
    poolLifecycle({ ...base, refunding: true }, 100_000).canRefund,
    true,
  );
  assert.equal(
    poolLifecycle({ ...base, yesAtomic: "2000000", noAtomic: "0" }, 100_000)
      .canLaunch,
    false,
  );
  assert.equal(
    poolLifecycle(
      { ...base, yesAtomic: "999000000", noAtomic: "1000000" },
      100_000,
    ).canRefund,
    true,
  );
  assert.equal(
    poolLifecycle(
      { ...base, yesAtomic: "99000000", noAtomic: "1000000" },
      100_000,
    ).canLaunch,
    true,
  );
  assert.equal(
    poolLifecycle({ ...base, yesAtomic: "100" }, 100_000).canRefund,
    true,
  );
});
test("expired and voided pools never show trading and void refunds remain claimable", () => {
  const launched = { ...base, launched: true, market: { resolved: false } };
  assert.equal(poolLifecycle(launched, 300_000).canTrade, true);
  assert.equal(poolLifecycle(launched, 700_000).label, "Awaiting outcome");
  assert.equal(poolLifecycle(launched, 999_000).canVoid, false);
  assert.equal(poolLifecycle(launched, 1000_000).canVoid, true);
  assert.equal(
    poolLifecycle({ ...launched, voided: true }, 701_000).canClaim,
    true,
  );
  assert.equal(
    poolLifecycle({ ...launched, voided: true }, 300_000).canTrade,
    false,
  );
});

test("rejects market schedules that PREDICT can never fund", () => {
  const now = Date.parse("2026-12-06T12:00:00Z");
  const at = (hours: number) => new Date(now + hours * 3600000).toISOString();
  assert.equal(predictScheduleError(at(2), at(24), now), null);
  assert.equal(predictScheduleError(at(7 * 24), at(7 * 24 + 1), now), null);
  assert.match(predictScheduleError(at(-1), at(24), now)!, /future/);
  assert.match(predictScheduleError(at(2), at(1), now)!, /after predictions close/);
  assert.match(predictScheduleError(at(7 * 24 + 1), at(8 * 24), now)!, /7 days/);
  assert.match(predictScheduleError(at(2), at(2.1), now)!, /ten minutes/);
  assert.match(predictScheduleError(at(2), at(2 + 31 * 24), now)!, /30 days/);
  // The live gold/yuan network markets: predictions closing four months out.
  assert.match(
    predictScheduleError("2027-03-31T23:30:00Z", "2027-04-01T00:00:00Z", now)!,
    /7 days/,
  );
});
