import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Arena } from "../lib/domain";
import { networkMembers, correlationOutcome } from "../lib/market-network";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-networks-"));
const { act, publicState } = await import("../lib/services");
const { mutate } = await import("../lib/store");
test("AND and OR evaluate every verified YES/NO combination and asymmetric requirements", () => {
  const start = "2026-01-01T00:00:00.000Z",
    end = "2026-01-02T00:00:00.000Z";
  const make = (id: string, side: "YES" | "NO") =>
    ({
      id,
      created: start,
      observationStart: start,
      deadline: end,
      stage: "COMPLETED",
      marketAddress: id,
      resolution: { side },
      chainResolution: { side, marketAddress: id },
    }) as Arena;
  for (const first of ["YES", "NO"] as const)
    for (const second of ["YES", "NO"] as const) {
      const markets = [make("first", first), make("second", second)];
      const d = {
        operator: "ALL" as const,
        windowStart: start,
        windowEnd: end,
        legs: [
          { arenaId: "first", side: "YES" as const },
          { arenaId: "second", side: "YES" as const },
        ],
      };
      assert.equal(
        correlationOutcome(d, markets).side,
        first === "YES" && second === "YES" ? "YES" : "NO",
      );
      assert.equal(
        correlationOutcome({ ...d, operator: "ANY" }, markets).side,
        first === "YES" || second === "YES" ? "YES" : "NO",
      );
      assert.equal(
        correlationOutcome(
          {
            ...d,
            legs: [
              { arenaId: "first", side: "NO" },
              { arenaId: "second", side: "NO" },
            ],
          },
          markets,
        ).side,
        first === "NO" && second === "NO" ? "YES" : "NO",
      );
      assert.equal(
        correlationOutcome(
          {
            ...d,
            legs: [
              { arenaId: "first", side: "YES" },
              { arenaId: "second", side: "NO" },
            ],
          },
          markets,
        ).side,
        first === "YES" && second === "NO" ? "YES" : "NO",
      );
    }
});
test("four market dimensions share an event network but retain separate pools, rules and access", async () => {
  const user = "network-owner";
  await mutate((s) =>
    s.profiles.push({
      id: user,
      name: "Network operator",
      bio: "",
      joined: new Date().toISOString(),
    }),
  );
  const deadline = new Date(Date.now() + 86400000).toISOString();
  const rules = {
    title: "Will the announced China tariffs take effect?",
    description:
      "A policy event with independently verifiable connected outcomes.",
    category: "Economics",
    group: "Macro network",
    source: "private",
    visibility: "private",
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    deadline,
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official published record confirms the condition.",
    noCondition: "The official published record disproves the condition.",
    resolutionSource:
      "Official government publication and stated observation sources",
  };
  const root = (await act(user, "create", {
    ...rules,
    marketDimension: "event",
  })) as Arena;
  const action = (await act(user, "create", {
    ...rules,
    title: "Will China impose trade restrictions within the stated window?",
    parentArenaId: root.id,
    marketDimension: "action",
  })) as Arena;
  const asset = (await act(user, "create", {
    ...rules,
    title: "Will gold rise under the specified closing-price comparison?",
    parentArenaId: root.id,
    marketDimension: "consequence",
  })) as Arena;
  const definition = {
    operator: "ALL",
    windowStart: new Date(Date.now() - 60000).toISOString(),
    windowEnd: deadline,
    legs: [
      { arenaId: action.id, side: "YES" },
      { arenaId: asset.id, side: "YES" },
    ],
  };
  const composite = (await act(user, "create", {
    ...rules,
    title: "Will restrictions occur AND gold rise within the defined window?",
    parentArenaId: root.id,
    marketDimension: "correlation",
    correlation: definition,
  })) as Arena;
  const all = [root, action, asset, composite];
  assert.equal(networkMembers(asset, all).length, 4);
  assert.equal(new Set(all.map((a) => a.marketDimension)).size, 4);
  assert.equal(
    all.every(
      (a) => a.currency === "USDC" && !a.vaultAddress && !a.marketAddress,
    ),
    true,
  );
  assert.equal(
    (await publicState()).arenas.some((a) => all.some((b) => b.id === a.id)),
    false,
  );
  assert.equal(correlationOutcome(composite.correlation!, all).side, null);
  await assert.rejects(
    () =>
      act(user, "create", {
        ...rules,
        parentArenaId: root.id,
        marketDimension: "correlation",
      }),
    /at least two/,
  );
  await assert.rejects(
    () =>
      act(user, "create", {
        ...rules,
        parentArenaId: root.id,
        marketDimension: "correlation",
        correlation: {
          ...definition,
          legs: [definition.legs[0], definition.legs[0]],
        },
      }),
    /different markets/,
  );
  const otherRoot = (await act(user, "create", rules)) as Arena;
  await assert.rejects(
    () =>
      act(user, "create", {
        ...rules,
        parentArenaId: root.id,
        marketDimension: "correlation",
        correlation: {
          ...definition,
          legs: [definition.legs[0], { arenaId: otherRoot.id, side: "YES" }],
        },
      }),
    /same event network/,
  );
  await assert.rejects(
    () =>
      act(user, "create", {
        ...rules,
        visibility: "public",
        parentArenaId: root.id,
        marketDimension: "correlation",
        correlation: definition,
      }),
    /remain private/,
  );
  const result = (arena: Arena, side: "YES" | "NO") => {
    arena.marketAddress = `verified-${arena.id}`;
    arena.chainResolution = {
      side,
      marketAddress: arena.marketAddress,
      at: new Date().toISOString(),
    };
    arena.resolution = {
      side,
      at: new Date().toISOString(),
      by: user,
      url: "https://example.com/official-record",
      reason: "The published evidence confirms the stated outcome.",
    };
  };
  result(action, "YES");
  result(asset, "YES");
  assert.equal(correlationOutcome(composite.correlation!, all).side, "YES");
  result(asset, "NO");
  assert.equal(
    correlationOutcome({ ...composite.correlation!, operator: "ANY" }, all)
      .side,
    "YES",
    "OR has a distinct payoff from AND",
  );
  assert.equal(correlationOutcome(composite.correlation!, all).side, "NO");
  action.stage = "DISPUTED";
  assert.equal(correlationOutcome(composite.correlation!, all).side, null);
  assert.equal(
    correlationOutcome(
      {
        ...composite.correlation!,
        legs: [...composite.correlation!.legs].reverse(),
      },
      all,
    ).side,
    null,
    "Disputed sources cannot be bypassed by leg order",
  );
  action.stage = "COMPLETED";
  asset.stage = "VOIDED";
  assert.equal(correlationOutcome(composite.correlation!, all).side, null);
});
