import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { PublicKey, type ParsedTransactionWithMeta } from "@solana/web3.js";
import { usdcAtomic, formatUsdc } from "../lib/usdc";
import { fundingFixture } from "./usdc-fixtures";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-usdc-"));
const { mutate, readState } = await import("../lib/store");
const { act, publicState } = await import("../lib/services");
const { matchesCommitInstruction, checkFundingIntent } =
  await import("../lib/usdc-funding");

test("USDC amounts preserve six-decimal precision and reject invalid or oversized amounts", () => {
  assert.equal(usdcAtomic("1.000001"), "1000001");
  assert.equal(usdcAtomic("1000"), "1000000000");
  assert.equal(formatUsdc("1000001"), "1.000001 USDC");
  for (const value of [
    "0",
    "0.99",
    "1001",
    "1e2",
    "1.0000001",
    "-1",
    "01",
    "NaN",
    Infinity,
    {},
    null,
  ])
    assert.throws(() => usdcAtomic(value));
});

test("transaction matching uses the actual SDK instruction and rejects a changed side, amount, mint account or program", async () => {
  const { PmAmmClient } = createRequire(import.meta.url)(
    "@pm-amm/sdk",
  ) as typeof import("@pm-amm/sdk");
  const { Connection } = await import("@solana/web3.js");
  const { utils } = createRequire(import.meta.url)(
    "@anchor-lang/core",
  ) as typeof import("@anchor-lang/core");
  const program = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
  const mint = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
  const signer = new PublicKey("11111111111111111111111111111111");
  const client = PmAmmClient.readOnly(
    new Connection("http://127.0.0.1:8899"),
    program,
    mint,
  );
  const params = {
    signer,
    betVault: new PublicKey(new Uint8Array(32).fill(7)),
    side: "yes" as const,
    amount: 1_000_001n,
    collateralMint: mint,
  };
  const expected = await client.ix.betCommit(params);
  const tx = (ix: typeof expected) =>
    ({
      transaction: {
        message: {
          instructions: [
            {
              programId: ix.programId,
              accounts: ix.keys.map((k) => k.pubkey),
              data: utils.bytes.bs58.encode(ix.data),
            },
          ],
        },
      },
    }) as ParsedTransactionWithMeta;
  assert.equal(matchesCommitInstruction(tx(expected), expected), true);
  for (const changed of [
    await client.ix.betCommit({ ...params, side: "no" }),
    await client.ix.betCommit({ ...params, amount: 2_000_000n }),
    await client.ix.betCommit({ ...params, collateralMint: signer }),
  ])
    assert.equal(matchesCommitInstruction(tx(changed), expected), false);
  const wrongProgram = tx(expected);
  wrongProgram.transaction.message.instructions[0].programId = signer;
  assert.equal(matchesCommitInstruction(wrongProgram, expected), false);
});

test("only private verified receipts can create USDC predictions, exactly once, in their original pool and layer", async () => {
  const userId = "usdc-owner";
  await mutate((s) =>
    s.profiles.push({
      id: userId,
      name: "USDC owner",
      bio: "",
      joined: new Date().toISOString(),
    }),
  );
  const room = (await act(userId, "create", {
    title: "Will the official test record confirm this outcome?",
    description: "An independently verifiable financial prediction.",
    category: "Other",
    group: "USDC test group",
    visibility: "public",
    source: "original",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The published record confirms the outcome.",
    noCondition: "The published record does not confirm the outcome.",
    resolutionSource: "Official published record",
  })) as { id: string };
  assert.equal(
    (await publicState()).arenas.some((a) => a.id === room.id),
    true,
    "Published USDC markets are discoverable before trading launches",
  );
  const payload = {
    arenaId: room.id,
    side: "YES",
    confidence: 80,
    reason: "The independent published evidence supports this outcome.",
    amount: "1",
    signature: "1".repeat(88),
  };
  await assert.rejects(
    () => act(userId, "predict", payload),
    /pool is not ready/,
  );
  const receipt = await fundingFixture(userId, room.id, "YES");
  await assert.rejects(
    () => act(userId, "predict", { ...payload, ...receipt, amount: "2" }),
    /verified USDC/,
  );
  await assert.rejects(
    () => act(userId, "predict", { ...payload, ...receipt, side: "NO" }),
    /verified USDC/,
  );
  await assert.rejects(
    () => act(userId, "predict", { ...payload, signature: "2".repeat(88) }),
    /verified USDC/,
  );
  const pending = await readState();
  assert.equal(
    pending.verifiedFunding!.find((r) => r.signature === receipt.signature)!
      .consumed,
    undefined,
    "Failed submissions must roll back receipt consumption",
  );
  const results = await Promise.all([
    act(userId, "predict", { ...payload, ...receipt }),
    act(userId, "predict", { ...payload, ...receipt }),
  ]);
  assert.deepEqual(
    results[0],
    results[1],
    "Retrying the same confirmed commitment is idempotent",
  );
  const state = await readState();
  assert.equal(
    state.predictions.filter((p) => p.arenaId === room.id).length,
    1,
  );
  assert.equal(
    state.predictions.find((p) => p.arenaId === room.id)!.funding!.amountAtomic,
    "1000000",
  );
  assert.equal(state.profiles.find((p) => p.id === userId)!.points, undefined);
  const visible = await publicState(userId);
  assert.equal(
    visible.predictions.find((p) => p.arenaId === room.id)?.revealed?.side,
    "YES",
    "Open forecasts publish the original answer immediately",
  );
  assert.equal("verifiedFunding" in visible, false);
  assert.equal("points" in visible.me!, false);
  assert.equal(
    visible.profiles.every((p) => !("points" in p)),
    true,
  );
  assert.equal(
    visible.rankings.every((r) => !("points" in r.profile)),
    true,
  );
  await assert.rejects(
    () => checkFundingIntent(userId, payload, "event"),
    /already saved/,
  );
  await mutate((s) => {
    s.arenas.find((a) => a.id === room.id)!.marketAddress =
      "fixture-confirmed-market";
  });
  assert.equal(
    (await publicState()).arenas.some((a) => a.id === room.id),
    true,
  );
});
