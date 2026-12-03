import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../lib/seed";
import {
  groupForecast,
  leagueStandings,
  stats,
  type League,
} from "../lib/domain";
test("battles separate the group consensus from individual Brier and show sample size", () => {
  const s = seed();
  const ids = ["sample-0", "sample-1"];
  const score = groupForecast(s, "btc-close", ids);
  assert.equal(score.n, 2);
  assert.ok(score.brier !== null);
  assert.ok(score.consensusBrier !== null);
  assert.notEqual(score.brier, score.consensusBrier);
  const a = s.arenas.find((a) => a.id === "btc-close")!;
  a.stage = "DISPUTED";
  assert.equal(groupForecast(s, a.id, ids).brier, null);
});
test("season qualification requires every resolved question and never ranks financial size", () => {
  const s = seed();
  const league: League = {
    id: "test",
    name: "Test season",
    groupId: "contrarians",
    creatorId: "sample-0",
    arenaIds: ["btc-close"],
    memberIds: ["sample-0", "sample-1", "missing-user"],
    starts: new Date().toISOString(),
    ends: new Date(Date.now() + 10000).toISOString(),
    cadence: "weekly",
  };
  const rows = leagueStandings(s, league);
  assert.equal(rows[2].userId, "missing-user");
  assert.equal(rows[2].eligible, false);
  assert.equal(rows[2].n, 0);
  assert.equal(rows[0].eligible, true);
  assert.equal(rows[0].available, 1);
});
test("reputation dimensions use minimum samples and mindshift never changes the original score", () => {
  const s = seed();
  const initial = stats(s, "sample-0");
  assert.equal(initial.calibration, null);
  assert.equal(initial.adaptability, null);
  const a = s.arenas.find((a) => a.id === "btc-close")!,
    p = s.predictions.find(
      (p) => p.arenaId === a.id && p.userId === "sample-0",
    )!;
  const before = initial.brier;
  p.updates.push({
    side: "YES",
    confidence: 99,
    reason: "Better evidence changed this assessment.",
    created: new Date().toISOString(),
  });
  assert.equal(stats(s, "sample-0").brier, before);
  for (let i = 0; i < 20; i++) {
    const id = `reputation-${i}`;
    s.arenas.push({ ...a, id });
    s.predictions.push({
      ...p,
      id: `rep-${i}`,
      arenaId: id,
      revealed: { ...p.revealed!, side: "YES", confidence: 80 },
      updates: [],
    });
  }
  const record = stats(s, "sample-0");
  assert.equal(typeof record.calibration, "number");
  assert.ok(record.titles.includes("Crypto Oracle"));
  assert.equal(
    record.bins.reduce((n, b) => n + b.n, 0),
    record.event.n,
  );
});
