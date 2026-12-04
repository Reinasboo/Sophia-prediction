import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Arena } from "../lib/domain";
process.env.SOPHIA_DATA_DIR = mkdtempSync(
  join(tmpdir(), "sophia-relationships-"),
);
const { act, publicState } = await import("../lib/services");
const { mutate, readState } = await import("../lib/store");
test("typed relationships retain provenance and history, enforce access and support explicit invalidation", async () => {
  await mutate((s) => {
    for (const id of ["edge-owner", "edge-reviewer", "edge-outsider"])
      s.profiles.push({
        id,
        name: id,
        bio: "",
        joined: new Date().toISOString(),
      });
  });
  const rules = {
    title: "Will the central policy announcement occur?",
    description: "An event network for typed relationship evidence.",
    category: "Economics",
    source: "private",
    visibility: "private",
    group: "Relationship circle",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official published record confirms this outcome.",
    noCondition: "The official published record disproves this outcome.",
    resolutionSource: "Official release and observation sources",
  };
  const root = (await act("edge-owner", "create", rules)) as Arena;
  const response = (await act("edge-owner", "create", {
    ...rules,
    title: "Will the institution respond with a formal announcement?",
    parentArenaId: root.id,
    marketDimension: "action",
  })) as Arena;
  await act("edge-reviewer", "join-invite", { code: root.invite });
  await act("edge-reviewer", "join-invite", { code: response.invite });
  const proposal = {
    arenaId: root.id,
    sourceId: root.id,
    targetId: response.id,
    type: "causal-hypothesis",
    direction: "positive",
    condition:
      "A policy announcement may create pressure for the institution to respond.",
    invalidation:
      "The institution publicly rules out a response or the policy is withdrawn.",
    confidence: 65,
    windowStart: root.created,
    windowEnd: root.deadline,
    evidence: [
      {
        title: "Official policy discussion",
        url: "https://example.com/official-release",
      },
    ],
    provenance: {
      kind: "human-submitted",
      method:
        "An explicitly stated human assessment of the published policy evidence.",
    },
  };
  await assert.rejects(
    () => act("edge-outsider", "relationship-create", proposal),
    /Join both/,
  );
  await assert.rejects(
    () =>
      act("edge-owner", "relationship-create", {
        ...proposal,
        targetId: root.id,
      }),
    /different markets/,
  );
  await assert.rejects(
    () =>
      act("edge-owner", "relationship-create", {
        ...proposal,
        provenance: {
          kind: "model-suggested",
          method:
            "An externally generated relationship suggestion with supporting sources.",
        },
      }),
    /Identify the model/,
  );
  const created = (await act(
    "edge-owner",
    "relationship-create",
    proposal,
  )) as import("../lib/relationships").MarketRelationship;
  assert.equal(created.status, "ACTIVE");
  assert.equal(created.history.length, 1);
  assert.equal(created.confidence, 65);
  await assert.rejects(
    () => act("edge-owner", "relationship-create", proposal),
    /already recorded/,
  );
  const review = {
    id: created.id,
    action: "challenge",
    reason:
      "The original source does not establish the timing of this response.",
  };
  await assert.rejects(
    () => act("edge-outsider", "relationship-review", review),
    /Join both/,
  );
  await assert.rejects(
    () =>
      act("edge-reviewer", "relationship-review", {
        ...review,
        confidence: 90,
      }),
    /Only the author/,
  );
  await act("edge-reviewer", "relationship-review", review);
  await assert.rejects(
    () =>
      act("edge-reviewer", "relationship-review", {
        ...review,
        action: "invalidate",
      }),
    /Only the relationship author/,
  );
  const invalidated = (await act("edge-owner", "relationship-review", {
    ...review,
    action: "invalidate",
    confidence: 20,
  })) as typeof created;
  assert.equal(invalidated.status, "INVALIDATED");
  assert.equal(invalidated.history[0].confidence, 65);
  assert.equal(invalidated.confidence, 20);
  assert.equal(
    invalidated.condition,
    created.condition,
    "Reviews never rewrite the original connection definition",
  );
  await assert.rejects(
    () =>
      act("edge-owner", "relationship-review", {
        ...review,
        action: "restore",
      }),
    /new supporting evidence/,
  );
  const restored = (await act("edge-owner", "relationship-review", {
    ...review,
    action: "restore",
    evidenceUrl: "https://example.com/updated-statement",
  })) as typeof created;
  assert.equal(restored.status, "ACTIVE");
  assert.equal(restored.history.length, 4);
  assert.equal(
    (await publicState("edge-outsider")).marketRelationships.length,
    0,
  );
  assert.equal(
    (await publicState("edge-reviewer")).marketRelationships.length,
    1,
  );
  assert.equal(
    (await readState()).predictions.some(
      (p) => p.arenaId === root.id || p.arenaId === response.id,
    ),
    false,
    "A hypothesis never creates a wager or payout",
  );
  await act("edge-owner", "relationship-review", {
    ...review,
    action: "invalidate",
  });
  await act("edge-owner", "relationship-create", proposal);
  await assert.rejects(
    () =>
      act("edge-owner", "relationship-review", {
        ...review,
        action: "restore",
        evidenceUrl: "https://example.com/replacement-review",
      }),
    /active replacement/,
  );
});
