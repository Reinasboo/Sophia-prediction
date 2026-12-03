import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../lib/seed";
import {
  recordMarketObservation,
  freezeCrowdBenchmark,
} from "../lib/market-observations";
test("crowd history preserves opening price, rejects post-close prices and freezes its scoring benchmark", () => {
  const arena = {
    ...seed().arenas[0],
    sample: false,
    source: "polymarket" as const,
    sourceId: "123",
    deadline: new Date(Date.now() + 10000).toISOString(),
    resolution: undefined,
  };
  const first = new Date(Date.now() - 5000).toISOString(),
    second = new Date(Date.now() - 1000).toISOString();
  assert.equal(
    recordMarketObservation(arena, { crowd: 35, crowdAt: first }),
    true,
  );
  assert.equal(
    recordMarketObservation(arena, { crowd: 42, crowdAt: second }),
    true,
  );
  assert.equal(
    recordMarketObservation(arena, { crowd: 90, crowdAt: first }),
    false,
  );
  assert.equal(
    recordMarketObservation(arena, {
      crowd: 100,
      crowdAt: new Date().toISOString(),
      referenceClosed: true,
    }),
    false,
  );
  assert.equal(arena.crowdOpening!.yes, 35);
  freezeCrowdBenchmark(arena);
  assert.equal(arena.crowdClosing!.yes, 42);
  arena.crowd = 99;
  freezeCrowdBenchmark(arena);
  assert.equal(
    arena.crowdClosing!.yes,
    42,
    "later refreshes cannot rewrite the score benchmark",
  );
  assert.equal(arena.marketObservations!.length, 2);
  arena.deadline = new Date(Date.now() - 50000).toISOString();
  assert.equal(
    recordMarketObservation(arena, {
      crowd: 62,
      crowdAt: new Date().toISOString(),
    }),
    false,
  );
});
