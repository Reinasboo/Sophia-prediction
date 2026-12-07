import { createRequire } from "node:module";
import {
  PublicKey,
  type ParsedTransactionWithMeta,
  type TransactionInstruction,
} from "@solana/web3.js";
import { predictClient, PROGRAM, MINT } from "./integrations";
import { verifyTransaction } from "./chain";
import { readState, mutate } from "./store";
import { usdcAtomic } from "./usdc";
import type { Side, State, UsdcFunding } from "./domain";
import { z } from "zod";

export async function checkFundingIntent(
  userId: string,
  data: Record<string, unknown>,
  layer: "event" | "sophia",
) {
  usdcAtomic(data.amount);
  const s = await readState();
  const a = s.arenas.find((a) => a.id === data.arenaId);
  if (
    !a ||
    a.sample ||
    a.currency !== "USDC" ||
    !a.members.includes(userId) ||
    !s.profiles.find((p) => p.id === userId)?.wallet
  )
    throw Error("Join the market and connect your devnet wallet first");
  const pool = layer === "event" ? a : a.sophia;
  if (!pool?.vaultAddress)
    throw Error("The creator needs to set up this USDC pool first");
  const deadline = layer === "event" ? a.commitDeadline : a.sophia!.deadline;
  const valid =
    layer === "event"
      ? a.stage === "COMMITMENT_OPEN"
      : a.stage === "SOPHIA_OPEN" && a.sophia?.status === "OPEN";
  if (!valid || Date.now() >= Date.parse(deadline))
    throw Error("Predictions have closed for this pool");
  if (layer === "event") {
    z.object({
      side: z.enum(["YES", "NO"]),
      confidence: z.number().int().min(50).max(99),
      reason: z.string().trim().min(10).max(3000),
    }).parse(data);
    if (s.predictions.some((p) => p.arenaId === a.id && p.userId === userId))
      throw Error("Your original prediction is already saved");
  } else {
    z.enum(["UP", "DOWN"]).parse(data.side);
    if (a.sophia!.predictions.some((p) => p.userId === userId))
      throw Error("Your reaction prediction is already saved");
  }
  return {
    vaultAddress: pool.vaultAddress,
    wallet: s.profiles.find((p) => p.id === userId)!.wallet,
    deadline,
    currency: "USDC",
    cluster: "devnet",
  };
}

/** Match the exact instruction, including the mint-bound token accounts and raw amount. */
export function matchesCommitInstruction(
  tx: ParsedTransactionWithMeta,
  expected: TransactionInstruction,
) {
  const { utils } = createRequire(import.meta.url)(
    "@anchor-lang/core",
  ) as typeof import("@anchor-lang/core");
  return tx.transaction.message.instructions.some(
    (ix) =>
      "data" in ix &&
      ix.programId.equals(expected.programId) &&
      ix.data === utils.bytes.bs58.encode(expected.data) &&
      ix.accounts.length === expected.keys.length &&
      ix.accounts.every((key, index) =>
        key.equals(expected.keys[index].pubkey),
      ),
  );
}

export async function verifyUsdcFunding(
  userId: string,
  data: Record<string, unknown>,
  layer: "event" | "sophia",
) {
  const amountAtomic = usdcAtomic(data.amount);
  const signature = data.signature;
  if (
    typeof signature !== "string" ||
    !/^[1-9A-HJ-NP-Za-km-z]{64,100}$/.test(signature)
  )
    throw Error("A confirmed USDC commitment transaction is required");
  const state = await readState();
  const user = state.profiles.find((p) => p.id === userId);
  const arena = state.arenas.find((a) => a.id === data.arenaId);
  const vaultAddress =
    layer === "event" ? arena?.vaultAddress : arena?.sophia?.vaultAddress;
  if (
    !user?.wallet ||
    !arena?.members.includes(userId) ||
    arena.sample ||
    arena.currency !== "USDC" ||
    !vaultAddress
  )
    throw Error("Connect your wallet and wait for this USDC pool to be set up");
  const side: Side =
    data.side === "YES" || data.side === "UP"
      ? "YES"
      : data.side === "NO" || data.side === "DOWN"
        ? "NO"
        : (() => {
            throw Error("Choose a prediction side");
          })();
  const client = await predictClient();
  if (
    (await client.connection.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("USDC commitments require Solana devnet");
  const key = new PublicKey(vaultAddress);
  const info = await client.connection.getAccountInfo(key);
  if (!info?.owner.equals(new PublicKey(PROGRAM)))
    throw Error("Invalid USDC pool owner");
  const vault = await client.fetchBetVault(key);
  if (!vault?.collateralMint.equals(new PublicKey(MINT)))
    throw Error("Invalid USDC collateral");
  const expectedName =
    layer === "event" ? `Sophia ${arena.id}` : `Sophia reaction ${arena.id}`;
  if (
    Buffer.from(vault.name).toString("utf8").replace(/\0/g, "") !== expectedName
  )
    throw Error("USDC pool does not belong to this prediction");
  const tx = await verifyTransaction(
    signature,
    user.wallet,
    PROGRAM,
    vaultAddress,
  );
  const deadline =
    layer === "event" ? arena.commitDeadline : arena.sophia!.deadline;
  if (
    !tx.blockTime ||
    tx.blockTime >= vault.commitEndTs.toNumber() ||
    tx.blockTime * 1000 >= Date.parse(deadline) ||
    tx.blockTime * 1000 < Date.parse(arena.created)
  )
    throw Error("The USDC commitment is outside this prediction window");
  const expected = await client.ix.betCommit({
    signer: new PublicKey(user.wallet),
    betVault: key,
    side: side === "YES" ? "yes" : "no",
    amount: BigInt(amountAtomic),
    collateralMint: new PublicKey(MINT),
  });
  if (!matchesCommitInstruction(tx, expected))
    throw Error(
      "Transaction does not match the chosen USDC amount, side and pool",
    );
  const receipt: UsdcFunding = {
    currency: "USDC",
    cluster: "devnet",
    amountAtomic,
    signature,
    vaultAddress,
  };
  await mutate((s) => {
    s.verifiedFunding ??= [];
    const existing = s.verifiedFunding.find((r) => r.signature === signature);
    if (existing) {
      if (
        existing.userId !== userId ||
        existing.arenaId !== arena.id ||
        existing.layer !== layer ||
        existing.side !== side ||
        existing.amountAtomic !== amountAtomic ||
        existing.vaultAddress !== vaultAddress
      )
        throw Error(
          "This transaction is already associated with another prediction",
        );
      return;
    }
    s.verifiedFunding.push({
      ...receipt,
      userId,
      arenaId: arena.id,
      layer,
      side,
      wallet: user.wallet!,
      blockTime: tx.blockTime!,
    });
  });
}

/** Called inside the same database mutation that creates the immutable prediction. */
export function consumeUsdcFunding(
  s: State,
  userId: string,
  arenaId: string,
  layer: "event" | "sophia",
  side: Side,
  signature: unknown,
  amount: unknown,
): UsdcFunding {
  const amountAtomic = usdcAtomic(amount);
  const receipt = s.verifiedFunding?.find(
    (r) =>
      r.signature === signature &&
      r.userId === userId &&
      r.arenaId === arenaId &&
      r.layer === layer &&
      r.side === side &&
      r.amountAtomic === amountAtomic,
  );
  if (!receipt || receipt.consumed)
    throw Error("A new, verified USDC commitment is required");
  if (s.profiles.find((p) => p.id === userId)?.wallet !== receipt.wallet)
    throw Error("This USDC receipt was signed by a different wallet");
  const arena = s.arenas.find((a) => a.id === arenaId);
  if (
    arena?.currency !== "USDC" ||
    receipt.vaultAddress !==
      (layer === "event" ? arena.vaultAddress : arena.sophia?.vaultAddress)
  )
    throw Error("The USDC receipt belongs to a different pool");
  receipt.consumed = new Date().toISOString();
  const {
    currency,
    cluster,
    vaultAddress,
    signature: tx,
    amountAtomic: atomic,
  } = receipt;
  return {
    currency,
    cluster,
    vaultAddress,
    signature: tx,
    amountAtomic: atomic,
  };
}
