import { PublicKey } from "@solana/web3.js";
import {
  connection,
  predictClient,
  PROGRAM,
  MINT,
  marketRead,
} from "./integrations";
import { readState, mutate } from "./store";
import { recordMarketObservation } from "./market-observations";
export const MEMO = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export async function verifyEventResolution(
  userId: string,
  arenaId: string,
  side: string,
) {
  const s = await readState();
  const a = s.arenas.find((a) => a.id === arenaId);
  if (!a?.members.includes(userId) || a.currency !== "USDC" || !a.marketAddress)
    throw Error("A launched USDC market is required");
  if (
    (await connection().getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("USDC resolution requires Solana devnet");
  const market = await marketRead(a.marketAddress);
  if (!market.resolved || market.winner !== side.toLowerCase())
    throw Error("The confirmed market outcome does not match this resolution");
  await mutate((state) => {
    const current = state.arenas.find((v) => v.id === arenaId)!;
    if (current.marketAddress !== market.address)
      throw Error("Market changed; refresh and retry");
    current.chainResolution = {
      side: side as "YES" | "NO",
      marketAddress: market.address,
      at: new Date().toISOString(),
    };
  });
}
export async function verifyTransaction(
  signature: string,
  wallet: string,
  program: string,
  account?: string,
) {
  const tx = await connection().getParsedTransaction(signature, {
    commitment: "confirmed",
    maxSupportedTransactionVersion: 1,
  });
  if (!tx || tx.meta?.err)
    throw Error("Transaction has not been confirmed successfully");
  if (
    !tx.transaction.message.accountKeys.some(
      (k) => k.pubkey.toBase58() === wallet && k.signer,
    )
  )
    throw Error("Wallet did not sign this transaction");
  if (
    account &&
    !tx.transaction.message.accountKeys.some(
      (k) => k.pubkey.toBase58() === account,
    )
  )
    throw Error("Transaction does not contain the expected account");
  if (
    !tx.transaction.message.instructions.some(
      (i) => i.programId.toBase58() === program,
    )
  )
    throw Error("Transaction does not invoke the expected program");
  return tx;
}
export async function recordProof(
  userId: string,
  predictionId: string,
  signature: string,
) {
  const s = await readState();
  const user = s.profiles.find((p) => p.id === userId);
  const p = s.predictions.find(
    (p) => p.id === predictionId && p.userId === userId,
  );
  if (!user?.wallet || !p || p.hash === "sample-record")
    throw Error("A verified wallet and original prediction are required");
  if (p.proofSignature)
    throw Error("This prediction already has a recorded proof");
  const tx = await verifyTransaction(signature, user.wallet, MEMO);
  if (
    !tx.transaction.message.instructions.some(
      (i) =>
        i.programId.toBase58() === MEMO &&
        "parsed" in i &&
        i.parsed === `sophia:${p.hash}`,
    )
  )
    throw Error("Memo does not match the original commitment");
  await mutate((s) => {
    const prediction = s.predictions.find(
      (v) => v.id === predictionId && v.userId === userId,
    )!;
    if (prediction.proofSignature) throw Error("Proof already recorded");
    prediction.proofSignature = signature;
  });
  return { verified: true, signature };
}
export async function syncChain(
  userId: string,
  arenaId: string,
  vaultAddress: string,
  signature: string,
  attach = false,
  layer: "event" | "sophia" = "event",
) {
  const s = await readState();
  const user = s.profiles.find((p) => p.id === userId);
  const arena = s.arenas.find((a) => a.id === arenaId);
  if (
    !arena ||
    arena.sample ||
    (!arena.members.includes(userId) && arena.visibility !== "public") ||
    !user?.wallet
  )
    throw Error("Join your own market and verify a wallet first");
  if (attach && arena.creatorId !== userId)
    throw Error("Only the creator can attach a vault");
  const pool = layer === "event" ? arena : arena.sophia;
  if (
    !pool ||
    (layer === "sophia" &&
      arena.stage !== "SOPHIA_OPEN" &&
      !arena.sophia?.result)
  )
    throw Error("The reaction pool is not available yet");
  if (!attach && pool.vaultAddress !== vaultAddress)
    throw Error("The vault does not match this market");
  const client = await predictClient();
  if (
    (await client.connection.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("USDC pools require Solana devnet");
  const key = new PublicKey(vaultAddress);
  const info = await client.connection.getAccountInfo(key);
  if (!info || !info.owner.equals(new PublicKey(PROGRAM)))
    throw Error("Vault is not owned by the PREDICT program");
  const vault =
    arena.currency === "USDC"
      ? await client.fetchBetVault(key)
      : await client.fetchVault(key);
  if (!vault || !vault.collateralMint.equals(new PublicKey(MINT)))
    throw Error("Invalid devnet commitment vault");
  if (attach && vault.authority.toBase58() !== user.wallet)
    throw Error("Your wallet is not the vault authority");
  if (attach) {
    const name = Buffer.from(vault.name).toString("utf8").replace(/\0/g, "");
    if (arena.currency !== "USDC")
      throw Error("Historical markets cannot accept USDC. Create a new market.");
    if (
      name !==
      (layer === "event" ? `Sophia ${arena.id}` : `Sophia reaction ${arena.id}`)
    )
      throw Error("Vault name does not bind to this market");
    if (
      s.arenas.some(
        (a) =>
          ((a.id !== arenaId || layer !== "event") &&
            a.vaultAddress === vaultAddress) ||
          ((a.id !== arenaId || layer !== "sophia") &&
            a.sophia?.vaultAddress === vaultAddress),
      )
    )
      throw Error("This vault is already attached to another market");
    if ("resolver" in vault && !vault.resolver.equals(vault.authority))
      throw Error("The pool creator must be its published resolver");
    if (
      "lpBps" in vault &&
      (vault.lpBps !== 5000 ||
        vault.voidGraceSecs.toNumber() !== 300 ||
        vault.minTotal.toString() !== "2000000" ||
        vault.allowlistLen !== 0)
    )
      throw Error(
        "Pool settings do not match the published liquidity, refund and funding rules",
      );
    if (
      layer === "event" &&
      Math.abs(
        vault.commitEndTs.toNumber() * 1000 - Date.parse(arena.commitDeadline),
      ) > 60_000
    )
      throw Error("Pool funding deadline does not match the market rules");
    if (
      layer === "event" &&
      Math.abs(
        vault.marketEndTs.toNumber() * 1000 - Date.parse(arena.deadline),
      ) > 60_000
    )
      throw Error("Pool event deadline does not match the market rules");
  }
  await verifyTransaction(
    signature,
    user.wallet,
    PROGRAM,
    vault.launched && pool.marketAddress ? pool.marketAddress : vaultAddress,
  ).catch(async (e) => {
    if (!vault.launched) throw e;
    await verifyTransaction(signature, user.wallet!, PROGRAM, vaultAddress);
  });
  let market: Awaited<ReturnType<typeof marketRead>> | undefined;
  if (vault.launched) market = await marketRead(vault.market.toBase58());
  return await mutate((s) => {
    const a = s.arenas.find((a) => a.id === arenaId)!;
    const target = layer === "event" ? a : a.sophia!;
    const firstAttach = attach && !target.vaultAddress;
    if (attach && target.vaultAddress && target.vaultAddress !== vaultAddress)
      throw Error("A vault is already attached");
    target.vaultAddress = vaultAddress;
    if (attach && layer === "event") {
      a.commitDeadline = new Date(
        vault.commitEndTs.toNumber() * 1000,
      ).toISOString();
      a.deadline = new Date(vault.marketEndTs.toNumber() * 1000).toISOString();
    }
    if (firstAttach && layer === "sophia") {
      if (a.sophia!.predictions.length || a.sophia!.reference)
        throw Error("Reaction rules are already frozen");
      if (
        vault.marketEndTs.toNumber() - vault.commitEndTs.toNumber() !==
        a.sophia!.window
      )
        throw Error("Reaction window does not match the published duration");
      a.sophia!.referenceTime = vault.commitEndTs.toNumber();
      a.sophia!.deadline = new Date(
        vault.commitEndTs.toNumber() * 1000,
      ).toISOString();
      a.sophia!.status = "OPEN";
    }
    if (market) {
      target.marketAddress = market.address;
      if (layer === "event")
        recordMarketObservation(a, {
          crowd: market.price * 100,
          crowdAt: new Date().toISOString(),
          referenceClosed: market.resolved || market.expired,
        });
      if (layer === "event" && !a.chainSnapshot) {
        const yes = BigInt(vault.yesTotal.toString()),
          no = BigInt(vault.noTotal.toString());
        a.chainSnapshot = {
          yesAtomic: yes.toString(),
          noAtomic: no.toString(),
          yesShareBps: yes + no > 0n ? Number((yes * 10000n) / (yes + no)) : 0,
          participants: vault.commitCount,
          at: new Date(vault.commitEndTs.toNumber() * 1000).toISOString(),
          signature,
        };
      }
    }
    target.transactions ??= [];
    if (!target.transactions.some((t) => t.signature === signature))
      target.transactions.push({
        signature,
        kind: attach ? "vault-created" : "protocol-action",
        at: new Date().toISOString(),
      });
    return {
      vaultAddress,
      marketAddress: target.marketAddress,
      yesAtomic: vault.yesTotal.toString(),
      noAtomic: vault.noTotal.toString(),
      minimumAtomic: vault.minTotal.toString(),
      commitEndTs: vault.commitEndTs.toNumber(),
      marketEndTs: vault.marketEndTs.toNumber(),
      launched: vault.launched,
      refunding: "refunding" in vault ? vault.refunding : false,
      settled: "settled" in vault ? vault.settled : false,
      voided: "voided" in vault ? vault.voided : false,
      voidEligibleAt:
        "voidGraceSecs" in vault
          ? vault.marketEndTs.toNumber() + vault.voidGraceSecs.toNumber()
          : undefined,
      market,
    };
  });
}
