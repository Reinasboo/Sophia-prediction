import { fundingFixture } from "./usdc-fixtures";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-tests-"));
const { act, publicState, completeSophia, primeSophia } =
  await import("../lib/services");
const { mutate, readState } = await import("../lib/store");
const alice = "test-alice",
  bob = "test-bob";
before(
  async () =>
    await mutate((s) => {
      for (const id of [alice, bob])
        s.profiles.push({
          id,
          name: id,
          bio: "",
          points: 1000,
          joined: new Date().toISOString(),
        });
    }),
);
const definition = {
  title: "Will the verified test event resolve YES?",
  description: "A test arena with objective and fixed rules.",
  category: "Other",
  group: "Test circle",
  visibility: "private",
  source: "private",
  deadline: new Date(Date.now() + 86400000).toISOString(),
  commitDeadline: new Date(Date.now() + 3600000).toISOString(),
  minimum: 2,
  asset: "BTC",
  window: 900,
  yesCondition: "The official record confirms the stated event.",
  noCondition: "The official record disproves the stated event.",
  resolutionSource: "Official test event source",
};
test("consequence forecasts keep separate membership, originals and scores and cannot expose a private parent", async () => {
  await mutate((s) => {
    for (const id of ["consequence-owner", "consequence-outsider"])
      s.profiles.push({
        id,
        name: id,
        bio: "",
        points: 1000,
        joined: new Date().toISOString(),
      });
  });
  const parent = (await act("consequence-owner", "create", definition)) as {
    id: string;
  };
  await assert.rejects(
    () =>
      act("consequence-outsider", "create", {
        ...definition,
        parentArenaId: parent.id,
      }),
    /invitation required/,
  );
  await assert.rejects(
    () =>
      act("consequence-owner", "create", {
        ...definition,
        parentArenaId: parent.id,
        visibility: "public",
      }),
    /remain private/,
  );
  const child = (await act("consequence-owner", "create", {
    ...definition,
    parentArenaId: parent.id,
    title: "Will the independently verified consequence follow this outcome?",
  })) as { id: string; parentArenaId: string };
  assert.equal(child.parentArenaId, parent.id);
  assert.equal(
    (await publicState("consequence-outsider")).arenas.some(
      (a) => a.id === child.id,
    ),
    false,
  );
  const childFunding = await fundingFixture(
    "consequence-owner",
    child.id,
    "YES",
    "10",
  );
  await act("consequence-owner", "predict", {
    ...childFunding,
    arenaId: child.id,
    side: "YES",
    confidence: 80,
    reason: "Independent evidence for this separately resolved consequence.",
    stake: 100,
  });
  const state = await readState();
  assert.equal(
    state.predictions.filter((p) => p.arenaId === parent.id).length,
    0,
  );
  assert.equal(
    state.predictions.filter((p) => p.arenaId === child.id).length,
    1,
  );
});
test("evidence discussions retain questions, counter-evidence, assumptions and outdated flags with room permissions", async () => {
  const room = (await act(alice, "create", definition)) as { id: string };
  const evidence = (await act(alice, "evidence", {
    arenaId: room.id,
    side: "YES",
    title: "Official source evidence",
    body: "This independently verifiable observation supports the stated outcome.",
    url: "https://example.com/source",
  })) as { id: string }[];
  for (const kind of ["question", "counter", "assumption", "outdated"])
    await act(alice, "evidence-discuss", {
      arenaId: room.id,
      id: evidence[0].id,
      kind,
      body: `A recorded ${kind} contribution with its own supporting reasoning.`,
      url: "https://example.com/context",
    });
  await assert.rejects(
    () =>
      act(bob, "evidence-discuss", {
        arenaId: room.id,
        id: evidence[0].id,
        kind: "question",
        body: "An outsider must not be allowed to post.",
        url: "",
      }),
    /invitation required/,
  );
  const stored = (await readState()).arenas.find((a) => a.id === room.id)!
    .evidence[0];
  assert.deepEqual(
    stored.discussion!.map((e) => e.kind),
    ["question", "counter", "assumption", "outdated"],
  );
  assert.equal(
    stored.body,
    "This independently verifiable observation supports the stated outcome.",
  );
  assert.equal(
    (await publicState(bob)).arenas.some((a) => a.id === room.id),
    false,
  );
});
test("group challenges lock membership on acceptance and seasons preserve their chosen questions", async () => {
  const ga = (await act(alice, "group-create", {
    name: "Alice original group",
    description: "Independent original forecasters.",
  })) as { id: string };
  const gb = (await act(bob, "group-create", {
    name: "Bob challenger group",
    description: "Independent challenger forecasters.",
  })) as { id: string };
  const arena = (await act(alice, "create", definition)) as { id: string };
  const battle = (await act(alice, "battle", {
    groupA: ga.id,
    groupB: gb.id,
    arenaId: arena.id,
  })) as { id: string };
  await act(bob, "battle-accept", { id: battle.id });
  await assert.rejects(() => act(bob, "battle-accept", { id: battle.id }));
  assert.ok(
    (await readState()).arenas
      .find((a) => a.id === arena.id)!
      .members.includes(bob),
  );
  const league = (await act(alice, "league-create", {
    name: "Original forecasting season",
    groupId: ga.id,
    arenaIds: [arena.id],
    starts: new Date().toISOString(),
    ends: new Date(Date.now() + 86400000).toISOString(),
    cadence: "weekly",
  })) as { arenaIds: string[]; memberIds: string[] };
  assert.deepEqual(league.arenaIds, [arena.id]);
  assert.deepEqual(league.memberIds, [alice]);
  await assert.rejects(() =>
    act(bob, "league-create", {
      name: "Unauthorized season",
      groupId: ga.id,
      arenaIds: [arena.id],
      starts: new Date().toISOString(),
      ends: new Date(Date.now() + 86400000).toISOString(),
      cadence: "weekly",
    }),
  );
});
test("verified USDC lifecycle preserves sealing, immutable snapshots, resolution and idempotent scoring", async () => {
  const a = (await act(alice, "create", { ...definition, forecastVisibility: "sealed" })) as {
    id: string;
    invite: string;
  };
  assert.equal(
    (await publicState(bob)).arenas.some((v) => v.id === a.id),
    false,
  );
  await act(bob, "join-invite", { code: a.invite });
  await act(bob, "join", { arenaId: a.id });
  assert.equal(
    (await readState()).arenas.find((v) => v.id === a.id)!.members.length,
    2,
  );
  await act(alice, "predict", {
    ...(await fundingFixture(alice, a.id, "YES", "10")),
    arenaId: a.id,
    side: "YES",
    confidence: 80,
    reason: "The official evidence supports this outcome.",
    stake: 100,
  });
  await assert.rejects(
    async () =>
      await act(alice, "predict", {
        arenaId: a.id,
        side: "NO",
        confidence: 70,
        reason: "Duplicate submission must be rejected.",
        stake: 100,
      }),
  );
  assert.equal(
    (await publicState(bob)).predictions.find(
      (p) => p.userId === alice && p.arenaId === a.id,
    )?.revealed,
    undefined,
  );
  assert.equal(
    (await publicState(alice)).predictions.find((p) => p.arenaId === a.id)
      ?.sealed,
    "",
  );
  await assert.rejects(
    async () => await act(alice, "reveal", { arenaId: a.id }),
  );
  await act(bob, "predict", {
    ...(await fundingFixture(bob, a.id, "NO", "5")),
    arenaId: a.id,
    side: "NO",
    confidence: 75,
    reason: "A separate independent test prediction.",
    stake: 50,
  });
  await act(alice, "reveal", { arenaId: a.id });
  const snapshot = (await readState()).arenas.find(
    (v) => v.id === a.id,
  )!.snapshot!;
  assert.equal(snapshot.share, (100 * 100) / 150);
  assert.equal(snapshot.participants, 2);
  await act(alice, "mindshift", {
    arenaId: a.id,
    side: "NO",
    confidence: 60,
    reason: "New evidence changed the reasoning behind my view.",
  });
  assert.equal(
    (await readState()).predictions.find(
      (p) => p.userId === alice && p.arenaId === a.id,
    )!.revealed!.side,
    "YES",
  );
  await assert.rejects(
    async () =>
      await act(alice, "resolve", {
        arenaId: a.id,
        side: "YES",
        url: "https://example.com/result",
        reason: "Verified official evidence meets the published rule.",
      }),
  );
  await mutate((s) => {
    const market = s.arenas.find((v) => v.id === a.id)!;
    market.marketAddress = "fixture-market";
    market.chainResolution = {
      side: "YES",
      marketAddress: "fixture-market",
      at: new Date().toISOString(),
    };
    market.deadline = new Date(Date.now() - 1000).toISOString();
  });
  await assert.rejects(
    async () =>
      await act(bob, "resolve", {
        arenaId: a.id,
        side: "YES",
        url: "https://example.com/result",
        reason: "An unauthorised participant cannot resolve it.",
      }),
  );
  await act(alice, "resolve", {
    arenaId: a.id,
    side: "YES",
    url: "https://example.com/result",
    reason: "Verified official evidence meets the published rule.",
  });
  assert.equal(
    (await readState()).profiles.find((p) => p.id === alice)!.points,
    1000,
  );
  await assert.rejects(
    async () =>
      await act(alice, "resolve", {
        arenaId: a.id,
        side: "YES",
        url: "https://example.com/result",
        reason: "Duplicate resolution must be rejected.",
      }),
  );
  const opening = (await readState()).arenas.find(
    (v) => v.id === a.id,
  )!.sophia!;
  await assert.rejects(
    async () => await act(alice, "sophia", { arenaId: a.id, side: "UP" }),
  );
  await assert.rejects(
    () =>
      primeSophia(a.id, {
        asset: "BTC",
        feedId: "btc-test",
        price: "10000",
        expo: -2,
        conf: "1",
        publishTime: opening.referenceTime,
        retrievedAt: opening.referenceTime,
      }),
    /pool opens/,
  );
  await mutate((s) => {
    const round = s.arenas.find((v) => v.id === a.id)!.sophia!;
    round.status = "OPEN";
  });
  await act(alice, "sophia", {
    arenaId: a.id,
    side: "UP",
    ...(await fundingFixture(alice, a.id, "UP", "1", "sophia")),
  });
  await act(bob, "sophia", {
    arenaId: a.id,
    side: "DOWN",
    ...(await fundingFixture(bob, a.id, "DOWN", "1", "sophia")),
  });
  await assert.rejects(
    async () => await act(alice, "sophia", { arenaId: a.id, side: "UP" }),
  );
  await mutate((s) => {
    const r = s.arenas.find((v) => v.id === a.id)!.sophia!;
    r.referenceTime = Math.floor(Date.now() / 1000) - 1000;
    r.deadline = new Date(Date.now() - 950000).toISOString();
  });
  const r = (await readState()).arenas.find((v) => v.id === a.id)!.sophia!;
  const ref = {
    asset: "BTC",
    feedId: "btc-test",
    price: "10000",
    expo: -2,
    conf: "1",
    publishTime: r.referenceTime,
    retrievedAt: r.referenceTime,
  };
  const end = { ...ref, price: "10100", publishTime: r.referenceTime + 900 };
  assert.equal((await completeSophia(a.id, ref, end)).result, "UP");
  assert.equal(
    (await readState()).profiles.find((p) => p.id === alice)!.points,
    1000,
  );
  await assert.rejects(async () => await completeSophia(a.id, ref, end));
});
test("invalid deadlines, unfunded predictions and untrusted actions are rejected", async () => {
  await assert.rejects(
    async () =>
      await act(alice, "create", {
        ...definition,
        commitDeadline: new Date(Date.now() - 10000).toISOString(),
      }),
  );
  const a = (await act(alice, "create", definition)) as { id: string };
  await assert.rejects(
    async () =>
      await act(bob, "predict", {
        arenaId: a.id,
        side: "YES",
        confidence: 90,
        reason: "Cannot join a private room without invitation.",
        stake: 100,
      }),
  );
  await assert.rejects(
    async () =>
      await act(alice, "predict", {
        arenaId: a.id,
        side: "YES",
        confidence: 120,
        reason: "Invalid confidence.",
        stake: 100,
      }),
  );
});
test("voiding is idempotent and never credits an app balance", async () => {
  const a = (await act(alice, "create", definition)) as { id: string };
  const before = (await readState()).profiles.find(
    (p) => p.id === alice,
  )!.points;
  await act(alice, "predict", {
    ...(await fundingFixture(alice, a.id, "YES", "5")),
    arenaId: a.id,
    side: "YES",
    confidence: 80,
    reason: "A prediction in a room that will not reach its threshold.",
    stake: 50,
  });
  await mutate(
    (s) =>
      (s.arenas.find((v) => v.id === a.id)!.commitDeadline = new Date(
        Date.now() - 1000,
      ).toISOString()),
  );
  await act(alice, "void", { arenaId: a.id });
  assert.equal(
    (await readState()).profiles.find((p) => p.id === alice)!.points,
    before,
  );
  await assert.rejects(async () => await act(alice, "void", { arenaId: a.id }));
});

test("Oracle challenges freeze eligible benchmarks, preserve privacy, and score independently", async () => {
  const { oracleResult } = await import("../lib/domain");
  const a = (await act(alice, "create", definition)) as { id: string };
  const challenge = {
    arenaId: a.id,
    target: "crowd",
    probability: 30,
    reason: "The probability ignores newly published evidence.",
    evidenceUrl: "https://example.com/evidence",
  };
  await mutate((s) => {
    const room = s.arenas.find((v) => v.id === a.id)!;
    room.crowd = 75;
    room.crowdAt = new Date(Date.now() - 120000).toISOString();
  });
  await assert.rejects(() => act(alice, "oracle-create", challenge), /Refresh/);
  await mutate((s) => {
    s.arenas.find((v) => v.id === a.id)!.crowdAt = new Date().toISOString();
  });
  const recorded = (await act(
    alice,
    "oracle-create",
    challenge,
  )) as import("../lib/domain").OracleChallenge;
  assert.equal(recorded.benchmark, 0.75);
  assert.equal(recorded.probability, 0.3);
  await assert.rejects(
    () => act(alice, "oracle-create", { ...challenge, targetUserId: "bypass" }),
    /already recorded/,
  );
  assert.equal(
    (await publicState(bob)).oracleChallenges?.some(
      (c) => c.id === recorded.id,
    ),
    false,
  );
  await assert.rejects(() => act(bob, "oracle-create", challenge));
  const state = await readState();
  assert.equal(oracleResult(state, recorded), null);
  const room = state.arenas.find((v) => v.id === a.id)!;
  room.crowd = 10;
  room.resolution = {
    side: "NO",
    reason: "Published final evidence",
    url: "https://example.com/result",
    at: new Date().toISOString(),
    by: alice,
  };
  const scored = oracleResult(state, recorded)!;
  assert.equal(scored.score, 0.09);
  assert.equal(scored.benchmark, 0.5625);
  assert.equal(scored.improved, true);
  room.stage = "DISPUTED";
  assert.equal(oracleResult(state, recorded), null);
  await mutate((s) => {
    s.arenas.find((v) => v.id === a.id)!.referenceClosed = true;
  });
  await assert.rejects(
    () => act(alice, "oracle-create", { ...challenge, target: "group" }),
    /before the event/,
  );
  assert.equal(
    (await readState()).oracleChallenges!.find((c) => c.id === recorded.id)!
      .benchmark,
    0.75,
  );
});

test("saved arenas do not require participation, toggle independently, and respect private-room permissions", async () => {
  const visible = (await readState()).arenas.find((a) => a.sample)!;
  const before = visible.members.length;
  await act(alice, "template", { arenaId: visible.id });
  await act(alice, "template", { arenaId: visible.id });
  assert.equal(
    (await publicState(alice)).templates.filter(
      (t) => t.arena.id === visible.id,
    ).length,
    1,
  );
  assert.equal(
    (await publicState(bob)).templates.some((t) => t.arena.id === visible.id),
    false,
  );
  assert.equal(
    (await readState()).arenas.find((a) => a.id === visible.id)!.members.length,
    before,
  );
  await act(alice, "template-remove", { arenaId: visible.id });
  assert.equal(
    (await publicState(alice)).templates.some((t) => t.arena.id === visible.id),
    false,
  );
  const privateRoom = (await act(alice, "create", definition)) as {
    id: string;
  };
  await assert.rejects(() => act(bob, "template", { arenaId: privateRoom.id }));
});

test("invitation rotation enforces owner, expiry, usage limits and duplicate-join idempotency", async () => {
  const room = (await act(alice, "create", definition)) as {
    id: string;
    invite: string;
  };
  await assert.rejects(
    () =>
      act(bob, "invitation-rotate", {
        arenaId: room.id,
        hours: 24,
        maxUses: 1,
      }),
    /invitation required/,
  );
  const link = (await act(alice, "invitation-rotate", {
    arenaId: room.id,
    hours: 24,
    maxUses: 1,
  })) as { invite: string };
  assert.notEqual(link.invite, room.invite);
  await assert.rejects(
    () => act(bob, "join-invite", { code: room.invite }),
    /not found/,
  );
  await act(bob, "join-invite", { code: link.invite });
  await act(bob, "join-invite", { code: link.invite });
  assert.equal(
    (await readState()).arenas.find((a) => a.id === room.id)!.invitation!.uses,
    1,
  );
  await assert.rejects(
    () =>
      act(bob, "invitation-rotate", {
        arenaId: room.id,
        hours: 24,
        maxUses: 1,
      }),
    /Only the market creator/,
  );
  const next = (await act(alice, "invitation-rotate", {
    arenaId: room.id,
    hours: 1,
    maxUses: 25,
  })) as { invite: string };
  await mutate((s) => {
    s.arenas.find((a) => a.id === room.id)!.invitation!.expires = new Date(
      Date.now() - 1000,
    ).toISOString();
  });
  await assert.rejects(
    () => act("consequence-outsider", "join-invite", { code: next.invite }),
    /expired/,
  );
  assert.equal(
    (await readState()).arenas.find((a) => a.id === room.id)!.members.length,
    2,
  );
});
test("creation rejects USDC market schedules that PREDICT can never fund", async () => {
  await assert.rejects(
    () =>
      act(alice, "create", {
        ...definition,
        commitDeadline: new Date(Date.now() + 8 * 86400000).toISOString(),
        deadline: new Date(Date.now() + 9 * 86400000).toISOString(),
      }),
    /7 days/,
  );
  await assert.rejects(
    () =>
      act(alice, "create", {
        ...definition,
        deadline: new Date(Date.now() + 40 * 86400000).toISOString(),
      }),
    /30 days/,
  );
});
