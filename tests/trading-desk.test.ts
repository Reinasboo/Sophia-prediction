import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PublicKey, Connection } from "@solana/web3.js";
import type { Arena } from "../lib/domain";
import type { Strategy, Catalyst } from "../lib/desk-types";
import type { TransactionIntent } from "../lib/transaction-types";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-desk-"));
const { act, publicState } = await import("../lib/services");
const { mutate, readState, hash } = await import("../lib/store");
const { deskCommand, deskView, catalystMovements } =
  await import("../lib/trading-desk");
const { prepareTransaction } = await import("../lib/transactions");
const { prepareTransactionSchema } = await import("../lib/transaction-builder");
const { strategyKey } = await import("../lib/desk-types");
const { verifyFundedLifecycle } = await import("../lib/lifecycle-proof");
const { readNetworkExposure, quoteStrategy } = await import("../lib/portfolio");
const wallet = new PublicKey(new Uint8Array(32).fill(8)).toBase58();
const owner = "desk-owner",
  reviewer = "desk-reviewer",
  outsider = "desk-outsider";
let root: Arena, action: Arena, asset: Arena, strategy: Strategy;
const rules = {
  title: "Will the official policy event happen before the deadline?",
  description:
    "A connected network for real trading-desk service verification.",
  category: "Economics",
  group: "Desk circle",
  source: "private",
  visibility: "private",
  deadline: new Date(Date.now() + 86400000).toISOString(),
  commitDeadline: new Date(Date.now() + 3600000).toISOString(),
  minimum: 2,
  asset: "BTC",
  window: 900,
  yesCondition: "The official published record confirms this outcome.",
  noCondition: "The official published record does not confirm this outcome.",
  resolutionSource: "Official published release and measurable observation",
};
test("private strategy allocation and retry state preserve partial execution without duplicate payments", async () => {
  await mutate((s) => {
    for (const id of [owner, reviewer, outsider])
      s.profiles.push({
        id,
        name: id,
        bio: "",
        joined: new Date().toISOString(),
        wallet: id === owner ? wallet : undefined,
      });
  });
  root = (await act(owner, "create", rules)) as Arena;
  action = (await act(owner, "create", {
    ...rules,
    title: "Will the institution announce an official response?",
    parentArenaId: root.id,
    marketDimension: "action",
  })) as Arena;
  asset = (await act(owner, "create", {
    ...rules,
    title: "Will the measurable asset outcome happen?",
    parentArenaId: root.id,
    marketDimension: "consequence",
  })) as Arena;
  for (const a of [root, action, asset])
    await act(reviewer, "join-invite", { code: a.invite });
  const definition = {
    rootId: root.id,
    name: "Policy-response thesis",
    thesis:
      "The announced policy may produce a response and an observable asset consequence.",
    invalidation:
      "The original policy is withdrawn or the institution rules out a response.",
    legs: [
      { arenaId: action.id, side: "YES", amount: "1.000001" },
      { arenaId: asset.id, side: "NO", amount: "2" },
    ],
  };
  await assert.rejects(
    () =>
      deskCommand(outsider, { action: "strategy-create", data: definition }),
    /Join/,
  );
  await assert.rejects(
    () =>
      deskCommand(owner, {
        action: "strategy-create",
        data: { ...definition, legs: [definition.legs[0], definition.legs[0]] },
      }),
    /distinct/,
  );
  await assert.rejects(
    () =>
      deskCommand(owner, {
        action: "strategy-create",
        data: {
          ...definition,
          legs: definition.legs.map((l) => ({ ...l, amount: "600" })),
        },
      }),
    /at most/,
  );
  strategy = (await deskCommand(owner, {
    action: "strategy-create",
    data: definition,
  })) as Strategy;
  assert.equal(strategy.legs[0].amount, "1.000001");
  assert.equal((await deskView(reviewer, root.id)).strategies.length, 0);
  const publicRecords = await publicState(owner);
  for (const key of ["strategies", "catalysts", "networkWatches"])
    assert.equal(key in publicRecords, false);
  const leg = strategy.legs[0],
    input = prepareTransactionSchema.parse({
      arenaId: action.id,
      kind: "buy-yes",
      amount: leg.amount,
      idempotencyKey: strategyKey(strategy.id, leg.id, 0),
      strategy: { id: strategy.id, legId: leg.id, attempt: 0 },
    });
  await mutate((s) => {
    (s.transactionIntents ??= []).push({
      id: crypto.randomUUID(),
      userId: owner,
      wallet,
      arenaId: action.id,
      layer: "event",
      kind: "buy-yes",
      idempotencyKey: input.idempotencyKey,
      requestHash: hash(JSON.stringify(input)),
      status: "APPLIED",
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
      blockhash: wallet,
      lastValidBlockHeight: 1,
      messageHash: "fixture",
      unsignedTransaction: "",
      summary: {
        cluster: "devnet",
        currency: "USDC",
        label: "Fixture only",
        feePayer: wallet,
        recipient: wallet,
        amountAtomic: "1000001",
        estimatedFeeLamports: 5000,
        simulationUnits: 1,
      },
    });
  });
  const existing = await prepareTransaction(owner, {
    ...input,
    idempotencyKey: "caller-key-one",
  });
  assert.equal(existing.status, "APPLIED");
  assert.equal(
    (
      await prepareTransaction(owner, {
        ...input,
        idempotencyKey: "caller-key-two",
      })
    ).id,
    existing.id,
    "Changing the caller key never pays a completed strategy leg twice",
  );
  await assert.rejects(
    () => prepareTransaction(owner, { ...input, amount: "8" }),
    /different transaction/,
  );
  await assert.rejects(
    () =>
      deskCommand(owner, {
        action: "strategy-retry",
        data: { id: strategy.id, legId: leg.id },
      }),
    /cannot be replaced/,
  );
  await mutate((s) => {
    s.transactionIntents!.find((i) => i.id === existing.id)!.status = "SIGNED";
  });
  await assert.rejects(
    () =>
      deskCommand(owner, {
        action: "strategy-retry",
        data: { id: strategy.id, legId: leg.id },
      }),
    /cannot be replaced/,
  );
  await mutate((s) => {
    s.transactionIntents!.find((i) => i.id === existing.id)!.status =
      "CANCELLED";
  });
  const retried = (await deskCommand(owner, {
    action: "strategy-retry",
    data: { id: strategy.id, legId: leg.id },
  })) as Strategy;
  assert.equal(retried.legs[0].attempt, 1);
  mock.method(
    Connection.prototype,
    "getGenesisHash",
    async () => "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
  );
  await assert.rejects(
    () =>
      prepareTransaction(owner, {
        ...input,
        strategy: { ...input.strategy!, attempt: 1 },
        kind: "buy-no",
      }),
    /does not match/,
  );
});
test("source-backed catalysts and following retain same-millisecond updates and private review cursors", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  await deskCommand(owner, {
    action: "watch",
    data: { rootId: root.id, enabled: true },
  });
  const before = await deskView(owner, root.id);
  const d = {
    rootId: root.id,
    arenaIds: [action.id, asset.id],
    title: "The institution's scheduled policy decision",
    actor: "Central institution",
    dueAt: new Date(Date.now() + 3600000).toISOString(),
    sourceUrl: "https://example.com/official-decision",
    expected:
      "Watch whether the official record confirms the announced policy response.",
  };
  const c = (await deskCommand(owner, {
    action: "catalyst-create",
    data: d,
  })) as Catalyst;
  const view = await deskView(owner, root.id);
  assert.equal(
    view.alerts.length,
    1,
    "An update at the exact follow timestamp is still unread",
  );
  await deskCommand(owner, {
    action: "watch",
    data: { rootId: root.id, enabled: true },
  });
  assert.equal(
    (await deskView(owner, root.id)).alerts.length,
    1,
    "An idempotent follow retry never erases unread changes",
  );
  await deskCommand(owner, {
    action: "mark-read",
    data: {
      rootId: root.id,
      through: before.asOf,
      boundaryIds: before.boundaryIds,
    },
  });
  assert.equal(
    (await deskView(owner, root.id)).alerts.length,
    1,
    "Reviewing an earlier snapshot cannot acknowledge a concurrent update",
  );
  await deskCommand(owner, {
    action: "mark-read",
    data: {
      rootId: root.id,
      through: view.asOf,
      boundaryIds: view.boundaryIds,
    },
  });
  assert.equal((await deskView(owner, root.id)).alerts.length, 0);
  await assert.rejects(
    () =>
      deskCommand(reviewer, {
        action: "catalyst-update",
        data: {
          id: c.id,
          status: "OCCURRED",
          reason: "An official source confirms the actual occurrence.",
          sourceUrl: d.sourceUrl,
          occurredAt: new Date().toISOString(),
        },
      }),
    /Only/,
  );
  await assert.rejects(
    () =>
      deskCommand(owner, {
        action: "catalyst-update",
        data: {
          id: c.id,
          status: "OCCURRED",
          reason: "An official source confirms the actual occurrence.",
          sourceUrl: d.sourceUrl,
          occurredAt: new Date(Date.now() + 60000).toISOString(),
        },
      }),
    /actual occurrence time/,
  );
  const updated = (await deskCommand(owner, {
    action: "catalyst-update",
    data: {
      id: c.id,
      status: "OCCURRED",
      reason: "An official source confirms the actual occurrence.",
      sourceUrl: "https://example.com/new-record",
      occurredAt: new Date().toISOString(),
    },
  })) as Catalyst;
  assert.equal(updated.history.length, 2);
  assert.equal(updated.history[0].sourceUrl, d.sourceUrl);
  assert.equal(
    (await deskView(owner, root.id)).alerts.length,
    1,
    "A new history entry at the same timestamp has its own identity",
  );
  assert.equal((await deskView(reviewer, root.id)).alerts.length, 0);
  await assert.rejects(() => deskView(outsider, root.id), /Join/);
  const observed = {
    ...action,
    marketObservations: [
      {
        at: new Date(Date.now() - 1000).toISOString(),
        yes: 40,
        source: "predict" as const,
        sourceId: "fixture-market",
      },
      {
        at: new Date(Date.now() + 1000).toISOString(),
        yes: 48,
        source: "predict" as const,
        sourceId: "fixture-market",
      },
    ],
  };
  assert.equal(catalystMovements(updated, [observed])[0].changePp, 8);
  observed.marketObservations[1].sourceId = "other-market";
  assert.equal(
    catalystMovements(updated, [observed]).length,
    0,
    "Different sources never produce a catalyst-movement claim",
  );
  mock.timers.reset();
});
test("unfunded acceptance never passes and position reads never invent balances", async () => {
  const proof = await verifyFundedLifecycle(owner, root.id, async () => {
    throw Error("No RPC should be called for an unfunded room");
  });
  assert.equal(proof.complete, false);
  assert.equal(proof.gates[0].passed, false);
  await assert.rejects(() => verifyFundedLifecycle(outsider, root.id), /Join/);
  await assert.rejects(
    () => readNetworkExposure(reviewer, root.id),
    /Verify your devnet wallet/,
  );
  await assert.rejects(() => quoteStrategy(reviewer, strategy.id), /not found/);
  assert.equal(
    (await readState()).verifiedFunding?.filter((r) => r.arenaId === root.id)
      .length || 0,
    0,
  );
});
