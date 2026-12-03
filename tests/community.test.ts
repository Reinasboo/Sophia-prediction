import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "../lib/seed";
import { communityIntelligence } from "../lib/community";
test("community comparisons use shared resolved events once, frozen independent groups, and minimum samples", () => {
  const s = seed();
  const original = s.arenas.find((a) => a.id === "btc-close")!;
  const prediction = s.predictions.find(
    (p) => p.arenaId === original.id && p.revealed,
  )!;
  s.arenas = [];
  s.predictions = [];
  s.battles = [];
  const [ga, gb] = s.groups;
  for (let i = 0; i < 5; i++) {
    const id = `history-${i}`;
    s.arenas.push({
      ...original,
      id,
      sample: false,
      stage: "COMPLETED",
      resolution: {
        side: "YES",
        url: "https://example.com",
        reason: "Published final result",
        by: "a",
        at: new Date().toISOString(),
      },
    });
    s.predictions.push(
      {
        ...prediction,
        id: `a-${i}`,
        arenaId: id,
        userId: "a",
        created: "2026-01-01T00:00:00Z",
        revealed: {
          side: "YES",
          confidence: 80,
          reason: "Original",
          salt: "salt",
        },
      },
      {
        ...prediction,
        id: `b-${i}`,
        arenaId: id,
        userId: "b",
        created: "2026-01-02T00:00:00Z",
        revealed: {
          side: "NO",
          confidence: 60,
          reason: "Original",
          salt: "salt",
        },
      },
    );
    s.battles.push({
      id: `battle-${i}`,
      groupA: ga.id,
      groupB: gb.id,
      arenaId: id,
      status: "COMPLETED",
      createdBy: "a",
      membersA: ["a"],
      membersB: ["b"],
    });
  }
  let row = communityIntelligence(s)[0];
  assert.equal(row.n, 5);
  assert.equal(row.qualified, true);
  assert.equal(row.agreement, 0);
  assert.equal(row.a === ga.id ? row.earlierA : row.earlierB, 5);
  assert.ok((row.a === ga.id ? row.scoreA : row.scoreB) < 0.05);
  s.battles.push({
    ...s.battles[0],
    id: "duplicate",
    groupA: gb.id,
    groupB: ga.id,
    membersA: ["b"],
    membersB: ["a"],
  });
  assert.equal(communityIntelligence(s)[0].n, 5);
  ga.members = ["unrelated"];
  gb.members = ["unrelated"];
  assert.equal(communityIntelligence(s)[0].n, 5);
  s.arenas[0].stage = "DISPUTED";
  row = communityIntelligence(s)[0];
  assert.equal(row.n, 4);
  assert.equal(row.qualified, false);
  s.arenas[1].sample = true;
  assert.equal(communityIntelligence(s)[0].n, 3);
  s.battles.forEach((b) => (b.membersB = [...b.membersA!]));
  assert.equal(communityIntelligence(s).length, 0);
});
