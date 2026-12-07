import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Connection, PublicKey, VersionedTransaction } from "@solana/web3.js";
import nacl from "tweetnacl";
import { createServer } from "node:http";
import { after } from "node:test";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-journal-"));
const { mutate, readState, unseal } = await import("../lib/store");
const { act, publicState } = await import("../lib/services");
const {
  prepareTransaction,
  verifySignedTransaction,
  submitTransaction,
  reconcileTransaction,
  cancelTransaction,
  listTransactions,
  getTransaction,
} = await import("../lib/transactions");
const { createDeveloperKey, authenticateDeveloper } =
  await import("../lib/developer-api");
// Deterministic, public, test-only seed. Never funded, never sent to a live RPC.
const pair = nacl.sign.keyPair.fromSeed(new Uint8Array(32).fill(17));
const wallet = new PublicKey(pair.publicKey).toBase58();
const user = "journal-owner";
let blockHeight = 10,
  sends = 0;
let observed: {
  slot: number;
  confirmations: number | null;
  err: null | { InstructionError: [number, string] };
  confirmationStatus: "processed" | "confirmed" | "finalized";
} | null = null;
let lostBroadcast = false;
mock.method(
  Connection.prototype,
  "getGenesisHash",
  async () => "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
);
let feeBalance = 1_000_000_000;
mock.method(Connection.prototype, "getBalance", async () => feeBalance);
mock.method(Connection.prototype, "getLatestBlockhash", async () => ({
  blockhash: new PublicKey(new Uint8Array(32).fill(4)).toBase58(),
  lastValidBlockHeight: 100,
}));
mock.method(Connection.prototype, "simulateTransaction", async () => ({
  context: { slot: 1 },
  value: { err: null, logs: [], unitsConsumed: 200_000 },
}));
mock.method(Connection.prototype, "getFeeForMessage", async () => ({
  context: { slot: 1 },
  value: 5000,
}));
const server = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const request = JSON.parse(body);
  assert.equal(
    request.method,
    "getBlockHeight",
    "Only the local block-height fixture is permitted",
  );
  res.setHeader("content-type", "application/json");
  res.end(
    JSON.stringify({ jsonrpc: "2.0", id: request.id, result: blockHeight }),
  );
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
process.env.SOLANA_RPC_URL = `http://127.0.0.1:${(server.address() as import("node:net").AddressInfo).port}`;
after(() => server.close());
mock.method(Connection.prototype, "getSignatureStatuses", async () => ({
  context: { slot: 1 },
  value: [observed],
}));
mock.method(
  Connection.prototype,
  "sendRawTransaction",
  async (raw: Uint8Array) => {
    sends++;
    if (lostBroadcast)
      throw Error("Simulated transport interruption after sending");
    const { createRequire } = await import("node:module");
    const { utils } = createRequire(import.meta.url)(
      "@anchor-lang/core",
    ) as typeof import("@anchor-lang/core");
    return utils.bytes.bs58.encode(
      VersionedTransaction.deserialize(raw).signatures[0],
    );
  },
);
const rules = {
  title: "Will the official journal test record confirm YES?",
  description: "An objectively verifiable USDC market for journal tests.",
  category: "Other",
  group: "Journal circle",
  visibility: "private",
  source: "private",
  deadline: new Date(Date.now() + 86_400_000).toISOString(),
  commitDeadline: new Date(Date.now() + 3_600_000).toISOString(),
  minimum: 2,
  asset: "BTC",
  window: 900,
  yesCondition: "Official records confirm this outcome.",
  noCondition: "Official records do not confirm this outcome.",
  resolutionSource: "Official published result",
};
function signWire(unsigned: string) {
  const tx = VersionedTransaction.deserialize(Buffer.from(unsigned, "base64"));
  tx.signatures[0] = nacl.sign.detached(tx.message.serialize(), pair.secretKey);
  return Buffer.from(tx.serialize()).toString("base64");
}
test("transaction journal binds preparation, wallet signatures, ownership, expiry and ambiguous broadcast recovery", async () => {
  await mutate((s) =>
    s.profiles.push({
      id: user,
      name: "Journal owner",
      bio: "",
      joined: new Date().toISOString(),
      wallet,
    }),
  );
  const arena = (await act(user, "create", rules)) as { id: string };
  const input = {
    arenaId: arena.id,
    kind: "create-vault",
    idempotencyKey: "journal-prepare-001",
  };
  // A wallet without SOL for fees is stopped before anything is simulated or signed.
  feeBalance = 0;
  await assert.rejects(
    () => prepareTransaction(user, { ...input, idempotencyKey: "journal-no-sol" }),
    /needs a little devnet SOL/,
  );
  feeBalance = 1_000_000_000;
  const prepared = await prepareTransaction(user, input);
  assert.equal(prepared.status, "PREPARED");
  assert.equal(prepared.summary.simulationUnits, 200_000);
  assert.equal((await prepareTransaction(user, input)).id, prepared.id);
  await assert.rejects(
    () =>
      prepareTransaction(user, {
        ...input,
        idempotencyKey: "parallel-pool-request",
      }),
    /already pending/,
  );
  await assert.rejects(
    () => prepareTransaction(user, { ...input, amount: "2" }),
    /different transaction/,
  );
  const internal = (await readState()).transactionIntents!.find(
    (i) => i.id === prepared.id,
  )!;
  const wire = signWire(prepared.unsignedTransaction!);
  assert.ok(verifySignedTransaction(internal, wire).signature);
  await assert.rejects(
    () => submitTransaction("another-owner", prepared.id, wire),
    /not found/,
  );
  const changed = VersionedTransaction.deserialize(Buffer.from(wire, "base64"));
  changed.message.recentBlockhash = new PublicKey(
    new Uint8Array(32).fill(5),
  ).toBase58();
  changed.signatures[0] = nacl.sign.detached(
    changed.message.serialize(),
    pair.secretKey,
  );
  assert.throws(
    () =>
      verifySignedTransaction(
        internal,
        Buffer.from(changed.serialize()).toString("base64"),
      ),
    /differs/,
  );
  const forged = VersionedTransaction.deserialize(Buffer.from(wire, "base64"));
  forged.signatures[0].fill(0);
  assert.throws(
    () =>
      verifySignedTransaction(
        internal,
        Buffer.from(forged.serialize()).toString("base64"),
      ),
    /signature is invalid/,
  );
  lostBroadcast = true;
  assert.equal(
    (await submitTransaction(user, prepared.id, wire)).status,
    "SIGNED",
  );
  const journal = (await readState()).transactionIntents!.find(
    (i) => i.id === prepared.id,
  )!;
  assert.equal(
    unseal(journal.sealedSignedTransaction!),
    wire,
    "The exact signed bytes survive a lost response",
  );
  await assert.rejects(
    () => cancelTransaction(user, prepared.id),
    /cannot be cancelled/,
  );
  lostBroadcast = false;
  const retry = await submitTransaction(user, prepared.id);
  assert.equal(retry.status, "SUBMITTED");
  assert.equal(retry.signature, journal.signature);
  assert.equal(sends, 2);
  blockHeight = 101;
  assert.equal(
    (await reconcileTransaction(user, prepared.id)).status,
    "EXPIRED",
  );
  const before = sends;
  await submitTransaction(user, prepared.id);
  assert.equal(sends, before, "Expired signed bytes must not be rebroadcast");
  observed = {
    slot: 7,
    confirmations: null,
    err: { InstructionError: [0, "InvalidArgument"] },
    confirmationStatus: "finalized",
  };
  assert.equal(
    (await reconcileTransaction(user, prepared.id)).status,
    "FAILED",
  );
  assert.equal((await listTransactions("another-owner")).length, 0);
  const listed = (await listTransactions(user))[0];
  for (const key of [
    "unsignedTransaction",
    "sealedSignedTransaction",
    "sealedAction",
    "messageHash",
  ])
    assert.equal(key in listed, false);
  assert.equal("transactionIntents" in (await publicState(user)), false);
  assert.equal(
    (await readState()).predictions.some((p) => p.arenaId === arena.id),
    false,
  );
  const second = await prepareTransaction(user, {
    ...input,
    idempotencyKey: "journal-prepare-002",
  });
  assert.equal((await cancelTransaction(user, second.id)).status, "CANCELLED");
  await assert.rejects(
    () => getTransaction("another-owner", second.id),
    /not found/,
  );
  observed = null;
  blockHeight = 10;
  const third = await prepareTransaction(user, {
    ...input,
    idempotencyKey: "journal-prepare-003",
  });
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const { PmAmmClient } =
    require("@pm-amm/sdk") as typeof import("@pm-amm/sdk");
  const { BN } =
    require("@anchor-lang/core") as typeof import("@anchor-lang/core");
  const original = (await readState()).arenas.find((a) => a.id === arena.id)!;
  mock.method(PmAmmClient.prototype, "fetchBetVault", async () => ({
    authority: new PublicKey(wallet),
    resolver: new PublicKey(wallet),
    collateralMint: new PublicKey(
      "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ",
    ),
    name: Array.from(Buffer.from(`Sophia ${arena.id}`)),
    commitEndTs: new BN(Math.floor(Date.parse(original.commitDeadline) / 1000)),
    marketEndTs: new BN(Math.floor(Date.parse(original.deadline) / 1000)),
    minTotal: new BN(2_000_000),
    yesTotal: new BN(0),
    noTotal: new BN(0),
    lpBps: 5000,
    voidGraceSecs: new BN(300),
    allowlistLen: 0,
    launched: false,
    settled: false,
    voided: false,
    commitCount: 0,
  }));
  const program = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
  mock.method(Connection.prototype, "getAccountInfo", async () => ({
    owner: program,
    data: Buffer.alloc(800),
    executable: false,
    lamports: 100,
  }));
  mock.method(Connection.prototype, "getParsedTransaction", async () => ({
    blockTime: Math.floor(Date.now() / 1000),
    meta: { err: null },
    transaction: {
      message: {
        accountKeys: [
          { pubkey: new PublicKey(wallet), signer: true },
          { pubkey: new PublicKey(third.vaultAddress!), signer: false },
        ],
        instructions: [{ programId: program }],
      },
    },
  }));
  observed = {
    slot: 11,
    confirmations: null,
    err: null,
    confirmationStatus: "finalized",
  };
  const applied = await submitTransaction(
    user,
    third.id,
    signWire(third.unsignedTransaction!),
  );
  assert.equal(applied.status, "APPLIED");
  assert.equal(
    (await readState()).arenas.find((a) => a.id === arena.id)!.vaultAddress,
    third.vaultAddress,
  );
  const counts = (await readState()).arenas.find((a) => a.id === arena.id)!
    .transactions.length;
  await reconcileTransaction(user, third.id);
  assert.equal(
    (await readState()).arenas.find((a) => a.id === arena.id)!.transactions
      .length,
    counts,
    "Confirmed saves are idempotent",
  );
  assert.equal(
    (await readState()).transactionIntents!.find((i) => i.id === third.id)!
      .sealedSignedTransaction,
    undefined,
  );
});
test("agent preparation requires each explicit permission and key revocation takes effect", async () => {
  const key = await createDeveloperKey(user, "Read-only agent", [
    "arenas:read",
    "transactions:prepare",
  ]);
  await assert.rejects(
    () =>
      authenticateDeveloper(`Bearer ${key.token}`, [
        "transactions:prepare",
        "forecasts:write",
      ]),
    /scope/,
  );
  const full = await createDeveloperKey(user, "Funded forecasting agent", [
    "transactions:prepare",
    "transactions:submit",
    "forecasts:write",
  ]);
  assert.equal(
    await authenticateDeveloper(`Bearer ${full.token}`, [
      "transactions:prepare",
      "forecasts:write",
    ]),
    user,
  );
  await assert.rejects(
    () => authenticateDeveloper(`Bearer ${full.token}`, "arenas:write"),
    /scope/,
  );
});
