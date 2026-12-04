import { test } from "node:test";
import assert from "node:assert/strict";
import { scenarioPayout, relationshipExposure } from "../lib/exposure-risk";
import type { Arena } from "../lib/domain";
import type { ExposureReport, ExposureRow } from "../lib/portfolio-types";
import type { MarketRelationship } from "../lib/relationships";
test("scenario payouts preserve binary combination rules, exact amounts and settled outcomes", () => {
  const a = { id: "a", stage: "LIVE" } as Arena,
    b = { id: "b", stage: "LIVE" } as Arena,
    combo = {
      id: "combo",
      stage: "LIVE",
      correlation: {
        operator: "ALL",
        legs: [
          { arenaId: "a", side: "YES" },
          { arenaId: "b", side: "NO" },
        ],
      },
    } as Arena;
  const row = (id: string, yes: string, no: string) =>
    ({
      arenaId: id,
      layer: "event",
      status: "READ",
      yesTokens: yes,
      noTokens: no,
    }) as ExposureRow;
  const report = {
    rows: [
      row("a", "1000001", "3000000"),
      row("b", "4000000", "5000000"),
      row("combo", "7000000", "2000000"),
    ],
  } as ExposureReport;
  assert.equal(
    scenarioPayout(report, [a, b, combo], {
      "a:event": "YES",
      "b:event": "NO",
      "combo:event": "NO",
    }).atomic,
    "13000001",
    "The combination outcome follows its sources, not a contradictory manual override",
  );
  assert.equal(
    scenarioPayout(report, [a, b, combo], { "a:event": "NO", "b:event": "NO" })
      .atomic,
    "10000000",
  );
  report.rows[0].resolvedSide = "YES";
  assert.equal(
    scenarioPayout(report, [a, b, combo], { "a:event": "NO", "b:event": "NO" })
      .atomic,
    "13000001",
    "A verified settled result cannot be changed by a scenario input",
  );
  b.stage = "DISPUTED";
  assert.deepEqual(scenarioPayout(report, [a, b, combo], {}).excluded.sort(), [
    "b",
    "combo",
  ]);
  report.rows.push({
    arenaId: "unknown",
    layer: "event",
    status: "UNAVAILABLE",
    yesTokens: "9000000000",
  } as ExposureRow);
  assert.equal(
    scenarioPayout(report, [a, b, combo], {}).atomic,
    "1000001",
    "Unavailable rows never contribute invented balances",
  );
});
test("relationship exposure distinguishes reinforcement, opposing directions and declared contradictions", () => {
  const rows = ["a", "b"].map(
    (arenaId) =>
      ({
        arenaId,
        layer: "event",
        status: "READ",
        yesTokens: "1000000",
        noTokens: "0",
      }) as ExposureRow,
  );
  const r = {
    sourceId: "a",
    targetId: "b",
    type: "correlated",
    direction: "positive",
    status: "ACTIVE",
  } as MarketRelationship;
  assert.match(relationshipExposure(rows, r), /Reinforcing/);
  assert.match(
    relationshipExposure(rows, { ...r, direction: "negative" }),
    /Opposing/,
  );
  assert.match(
    relationshipExposure(rows, { ...r, type: "contradictory" }),
    /Potential contradiction/,
  );
  assert.match(
    relationshipExposure(rows, { ...r, status: "INVALIDATED" }),
    /invalidated/,
  );
  rows[0].resolvedSide = "YES";
  assert.match(relationshipExposure(rows, r), /No shared unsettled/);
});
