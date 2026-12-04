import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import {
  PublicKey,
  type AccountInfo,
  TransactionMessage,
  TransactionInstruction,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  AccountLayout,
  ACCOUNT_SIZE,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import nacl from "tweetnacl";
import type { Arena } from "../lib/domain";
import type { Strategy } from "../lib/desk-types";
import type {
  TransactionIntent,
  TransactionKind,
} from "../lib/transaction-types";
process.env.SOPHIA_DATA_DIR = mkdtempSync(join(tmpdir(), "sophia-portfolio-"));
const { BN } = createRequire(import.meta.url)(
  "@anchor-lang/core",
) as typeof import("@anchor-lang/core");
const { mutate } = await import("../lib/store");
const { act } = await import("../lib/services");
const { deskCommand } = await import("../lib/trading-desk");
const { predictClient, PROGRAM, MINT } = await import("../lib/integrations");
const { decodeProtocol, readNetworkExposure, quoteStrategy } =
  await import("../lib/portfolio");
const { verifyFundedLifecycle } = await import("../lib/lifecycle-proof");
const client = await predictClient(),
  program = new PublicKey(PROGRAM),
  mint = new PublicKey(MINT);
// Public deterministic fixture seed; never funded and never used to send a transaction.
const wallet = new PublicKey(
  nacl.sign.keyPair.fromSeed(new Uint8Array(32).fill(27)).publicKey,
);
const accounts = new Map<string, AccountInfo<Buffer> | null>();
mock.method(
  client.connection,
  "getGenesisHash",
  async () => "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
);
mock.method(
  client.connection,
  "getMultipleAccountsInfoAndContext",
  async (keys: PublicKey[]) => ({
    context: { slot: 123 },
    value: keys.map((k) => accounts.get(k.toBase58()) || null),
  }),
);
const zeroKey = PublicKey.default;
type FieldType = string | { array: [FieldType, number] };
function zero(type: FieldType): unknown {
  if (typeof type !== "string")
    return Array.from({ length: type.array[1] }, () => zero(type.array[0]));
  if (type === "pubkey") return zeroKey;
  if (type === "bool") return false;
  if (["u64", "i64", "u128"].includes(type)) return new BN(0);
  return 0;
}
function fields(name: string) {
  const type = (
    client.program.idl.types as unknown as {
      name: string;
      type: { fields: { name: string; type: FieldType }[] };
    }[]
  ).find((t) => t.name === name)!;
  return Object.fromEntries(
    type.type.fields.map((f) => [f.name, zero(f.type)]),
  );
}
async function info(
  name: "betVault" | "betPosition" | "market",
  data: Record<string, unknown>,
) {
  let bytes = await client.program.coder.accounts.encode(name, data);
  if (name === "market")
    bytes = Buffer.concat([bytes, Buffer.alloc(443 - bytes.length)]);
  return {
    owner: program,
    data: bytes,
    lamports: 1000000,
    executable: false,
    rentEpoch: 0,
  };
}
function token(mint: PublicKey, amount: bigint): AccountInfo<Buffer> {
  const data = Buffer.alloc(ACCOUNT_SIZE);
  AccountLayout.encode(
    {
      mint,
      owner: wallet,
      amount,
      delegateOption: 0,
      delegate: zeroKey,
      state: 1,
      isNativeOption: 0,
      isNative: 0n,
      delegatedAmount: 0n,
      closeAuthorityOption: 0,
      closeAuthority: zeroKey,
    },
    data,
  );
  return {
    data,
    owner: TOKEN_PROGRAM_ID,
    lamports: 2039280,
    executable: false,
    rentEpoch: 0,
  };
}
let root: Arena, asset: Arena, strategy: Strategy;
const vaultKey = client.betVaultPda(91),
  marketKey = client.marketPda(92),
  yesMint = client.yesMint(marketKey),
  noMint = client.noMint(marketKey);
const betKey = client.betPosition(vaultKey, wallet),
  yesAta = getAssociatedTokenAddressSync(yesMint, wallet),
  noAta = getAssociatedTokenAddressSync(noMint, wallet);
let vaultData: Record<string, unknown>, marketData: Record<string, unknown>;
test("live-read adapters validate actual SDK account layouts, preserve raw balances and expose quote availability", async () => {
  await mutate((s) =>
    s.profiles.push({
      id: "portfolio-owner",
      name: "Fixture wallet",
      bio: "",
      joined: new Date().toISOString(),
      wallet: wallet.toBase58(),
    }),
  );
  const rules = {
    title: "Will the official test policy event happen?",
    description: "A deterministic SDK account fixture, without live funds.",
    category: "Economics",
    group: "Portfolio test",
    source: "private",
    visibility: "private",
    deadline: new Date(Date.now() + 86400000).toISOString(),
    commitDeadline: new Date(Date.now() + 3600000).toISOString(),
    minimum: 2,
    asset: "BTC",
    window: 900,
    yesCondition: "The official published record confirms this condition.",
    noCondition:
      "The official published record does not confirm this condition.",
    resolutionSource: "Official published source record",
  };
  root = (await act("portfolio-owner", "create", rules)) as Arena;
  asset = (await act("portfolio-owner", "create", {
    ...rules,
    title: "Will the asset consequence meet its published threshold?",
    parentArenaId: root.id,
    marketDimension: "consequence",
  })) as Arena;
  await mutate((s) => {
    const a = s.arenas.find((a) => a.id === root.id)!;
    a.vaultAddress = vaultKey.toBase58();
    a.marketAddress = marketKey.toBase58();
  });
  const now = Math.floor(Date.now() / 1000);
  vaultData = {
    ...fields("betVault"),
    authority: wallet,
    resolver: wallet,
    vaultId: new BN(91),
    collateralMint: mint,
    market: marketKey,
    launched: true,
    yesTotal: new BN(10000000),
    noTotal: new BN(5000000),
    marketEndTs: new BN(now + 3600),
    commitEndTs: new BN(now - 60),
    minTotal: new BN(2000000),
    lpBps: 5000,
  };
  marketData = {
    ...fields("market"),
    authority: wallet,
    collateralMint: mint,
    yesMint,
    noMint,
    vault: client.marketVault(marketKey),
    startTs: new BN(now - 60),
    endTs: new BN(now + 3600),
    lastAccrualTs: new BN(now),
    lZero: new BN(1000000).ushln(48),
    reserveYes: new BN(23936537).ushln(48),
    reserveNo: new BN(23936537).ushln(48),
    initialPriceBps: 5000,
  };
  accounts.set(vaultKey.toBase58(), await info("betVault", vaultData));
  accounts.set(marketKey.toBase58(), await info("market", marketData));
  accounts.set(
    betKey.toBase58(),
    await info("betPosition", {
      ...fields("betPosition"),
      vault: vaultKey,
      owner: wallet,
      yesAmount: new BN(5000000),
      noAmount: new BN(0),
    }),
  );
  accounts.set(yesAta.toBase58(), token(yesMint, 12000001n));
  accounts.set(noAta.toBase58(), token(noMint, 0n));
  const report = await readNetworkExposure(
    "portfolio-owner",
    root.id,
    async () => client,
  );
  const row = report.rows.find((r) => r.arenaId === root.id)!;
  assert.equal(report.complete, true);
  assert.equal(row.yesTokens, "12000001");
  assert.equal(row.yesCommitted, "5000000");
  assert.equal(row.slot, 123);
  assert.equal(row.tradeable, true);
  const valid = accounts.get(vaultKey.toBase58())!;
  assert.throws(
    () => decodeProtocol(client, "betVault", { ...valid, owner: zeroKey }),
    /could not be verified/,
  );
  assert.throws(
    () =>
      decodeProtocol(client, "betVault", {
        ...valid,
        data: valid.data.subarray(0, 16),
      }),
    /could not be verified/,
  );
  const tampered = Buffer.from(valid.data);
  tampered[0] ^= 255;
  assert.throws(
    () => decodeProtocol(client, "betVault", { ...valid, data: tampered }),
    /could not be verified/,
  );
  strategy = (await deskCommand("portfolio-owner", {
    action: "strategy-create",
    data: {
      rootId: root.id,
      name: "Partial quote fixture",
      thesis:
        "One launched market and one awaiting funding remain independently executable.",
      invalidation:
        "The underlying policy is withdrawn or the measured relationship changes.",
      legs: [
        { arenaId: root.id, side: "YES", amount: "1" },
        { arenaId: asset.id, side: "NO", amount: "1" },
      ],
    },
  })) as Strategy;
  const quotes = await quoteStrategy(
    "portfolio-owner",
    strategy.id,
    async () => client,
  );
  assert.equal(quotes.legs[0].status, "QUOTED");
  assert.equal(quotes.legs[0].feeAtomic, "20000");
  assert.ok(BigInt(quotes.legs[0].minimumOutputAtomic!) > 0n);
  assert.equal(quotes.legs[1].status, "UNAVAILABLE");
  accounts.set(yesAta.toBase58(), token(noMint, 12000001n));
  const failed = (
    await readNetworkExposure("portfolio-owner", root.id, async () => client)
  ).rows.find((r) => r.arenaId === root.id)!;
  assert.equal(failed.status, "UNAVAILABLE");
  assert.equal(failed.yesTokens, undefined);
  assert.equal(failed.yesCommitted, undefined);
  accounts.set(yesAta.toBase58(), null);
  accounts.set(betKey.toBase58(), null);
  const closed = (
    await readNetworkExposure("portfolio-owner", root.id, async () => client)
  ).rows.find((r) => r.arenaId === root.id)!;
  assert.equal(closed.yesTokens, "0");
  assert.equal(
    closed.yesCommitted,
    "0",
    "Closed claims never reappear as historical funded exposure",
  );
});
test("funded acceptance requires successful exact messages, independent wallets and a real positive claim delta", async () => {
  vaultData = { ...vaultData, settled: true, winningSide: 1 };
  marketData = { ...marketData, resolved: true, winningSide: 1 };
  accounts.set(vaultKey.toBase58(), await info("betVault", vaultData));
  accounts.set(marketKey.toBase58(), await info("market", marketData));
  const records = new Map<
    string,
    { message: VersionedTransaction["message"]; owner: string; delta: bigint }
  >();
  const instructions: [TransactionKind, number, bigint][] = [
    ["create-vault", 0, 0n],
    ["commit-yes", 0, -1000000n],
    ["commit-no", 1, -1000000n],
    ["launch", 0, 0n],
    ["buy-yes", 2, -1000000n],
    ["resolve-yes", 0, 0n],
    ["settle-pool", 0, 0n],
    ["claim-bet", 0, 1100000n],
  ];
  await mutate((s) => {
    const a = s.arenas.find((a) => a.id === root.id)!;
    a.resolution = {
      side: "YES",
      url: "https://example.com/fixture",
      reason: "A source confirms the deterministic test outcome.",
      by: "portfolio-owner",
      at: new Date().toISOString(),
    };
    a.chainResolution = {
      side: "YES",
      marketAddress: marketKey.toBase58(),
      at: new Date().toISOString(),
    };
  });
  for (const [kind, index, delta] of instructions) {
    const owner = new PublicKey(
        nacl.sign.keyPair.fromSeed(new Uint8Array(32).fill(27 + index))
          .publicKey,
      ).toBase58(),
      signature = `fixture-${kind}`;
    const message = new TransactionMessage({
      payerKey: new PublicKey(owner),
      recentBlockhash: wallet.toBase58(),
      instructions: [
        new TransactionInstruction({
          programId: program,
          keys: [],
          data: Buffer.from(`isolated test fixture ${kind}`),
        }),
      ],
    }).compileToV0Message();
    records.set(signature, { message, owner, delta });
    await mutate((s) => {
      (s.transactionIntents ??= []).push({
        id: crypto.randomUUID(),
        userId: `fixture-${index}`,
        arenaId: root.id,
        layer: "event",
        kind,
        wallet: owner,
        signature,
        status: "APPLIED",
        messageHash: createHash("sha256")
          .update(Buffer.from(message.serialize()).toString("base64"))
          .digest("hex"),
        summary: { amountAtomic: "1000000" },
      } as TransactionIntent);
    });
  }
  mock.method(
    client.connection,
    "getTransaction",
    async (signature: string) => {
      const r = records.get(signature)!;
      return {
        slot: 124,
        transaction: { message: r.message },
        meta: {
          err: null,
          preTokenBalances: [
            {
              owner: r.owner,
              mint: MINT,
              uiTokenAmount: { amount: "2000000" },
            },
          ],
          postTokenBalances: [
            {
              owner: r.owner,
              mint: MINT,
              uiTokenAmount: { amount: (2000000n + r.delta).toString() },
            },
          ],
        },
      };
    },
  );
  const proof = await verifyFundedLifecycle(
    "portfolio-owner",
    root.id,
    async () => client,
  );
  assert.equal(
    proof.complete,
    true,
    "Only controlled SDK/RPC fixtures pass in this isolated unit test; no live transaction is sent",
  );
  assert.equal(proof.observedWallets, 3);
  assert.equal(proof.buyVolumeAtomic, "1000000");
  records.get("fixture-claim-bet")!.delta = 0n;
  assert.equal(
    (
      await verifyFundedLifecycle(
        "portfolio-owner",
        root.id,
        async () => client,
      )
    ).complete,
    false,
    "A successful instruction without a positive USDC delta is not payout acceptance",
  );
  records.get("fixture-buy-yes")!.message =
    records.get("fixture-launch")!.message;
  const tampered = await verifyFundedLifecycle(
    "portfolio-owner",
    root.id,
    async () => client,
  );
  assert.equal(tampered.fullyInspected, false);
  assert.equal(
    tampered.complete,
    false,
    "A different on-chain message never proves the journal's claimed action",
  );
});
