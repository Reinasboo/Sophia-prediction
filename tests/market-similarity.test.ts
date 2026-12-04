import test from "node:test";
import assert from "node:assert/strict";
import { findSimilarMarkets } from "../lib/market-similarity";

test("market overlap identifies exact questions after punctuation and case normalize", () => {
  const matches = findSimilarMarkets(
    "Will China Retaliate Against US Tariffs?",
    [
      {
        id: "same",
        title: "WILL CHINA RETALIATE AGAINST US TARIFFS!",
      },
    ],
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, "same");
  assert.match(matches[0].reason, /wording matches/i);
});

test("near matches explain shared terms and never claim the outcomes are identical", () => {
  const matches = findSimilarMarkets(
    "Will China retaliate against US tariffs this week?",
    [
      {
        id: "near",
        title: "Will China retaliate against new US tariffs?",
      },
    ],
  );
  assert.equal(matches.length, 1);
  assert.match(matches[0].reason, /china/i);
  assert.match(matches[0].reason, /rules and timing/i);
});

test("market overlap avoids generic matches and bounds advisory results", () => {
  const matches = findSimilarMarkets(
    "Will Bitcoin rise by the end of this month?",
    [
      { id: "generic", title: "Will Bitcoin fall by the end of this month?" },
      { id: "other", title: "Will the Fed change interest rates in June?" },
      { id: "same-2", title: "Will Bitcoin rise by the end of this month?" },
      { id: "same-3", title: "Will Bitcoin rise by the end of this month!" },
      { id: "same-4", title: "Will Bitcoin rise by the end of this month." },
    ],
    2,
  );
  assert.equal(matches.length, 2);
  assert.deepEqual(
    matches.map((match) => match.id),
    ["same-2", "same-3"],
  );
  assert.deepEqual(findSimilarMarkets("Will it happen?", []), []);
});
