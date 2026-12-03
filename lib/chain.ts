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
) {
  const s = await readState();
  const user = s.profiles.find((p) => p.id === userId);
  const arena = s.arenas.find((a) => a.id === arenaId);
  if (
    !arena ||
    arena.sample ||
    !arena.members.includes(userId) ||
    !user?.wallet
  )
    throw Error("Join your own arena and verify a wallet first");
  if (attach && arena.creatorId !== userId)
    throw Error("Only the creator can attach a vault");
  if (!attach && arena.vaultAddress !== vaultAddress)
    throw Error("The vault does not match this arena");
  const client = await predictClient();
  const key = new PublicKey(vaultAddress);
  const info = await client.connection.getAccountInfo(key);
  if (!info || !info.owner.equals(new PublicKey(PROGRAM)))
    throw Error("Vault is not owned by the PREDICT program");
  const vault = await client.fetchVault(key);
  if (!vault || !vault.collateralMint.equals(new PublicKey(MINT)))
    throw Error("Invalid devnet commitment vault");
  if (attach && vault.authority.toBase58() !== user.wallet)
    throw Error("Your wallet is not the vault authority");
  if (attach) {
    const name = Buffer.from(vault.name).toString("utf8").replace(/\0/g, "");
    if (name !== `Sophia ${arena.id}`)
      throw Error("Vault name does not bind to this arena");
    if (
      s.arenas.some((a) => a.id !== arenaId && a.vaultAddress === vaultAddress)
    )
      throw Error("This vault is already attached to another arena");
  }
  await verifyTransaction(
    signature,
    user.wallet,
    PROGRAM,
    vault.launched && arena.marketAddress ? arena.marketAddress : vaultAddress,
  ).catch(async (e) => {
    if (!vault.launched) throw e;
    await verifyTransaction(signature, user.wallet!, PROGRAM, vaultAddress);
  });
  let market: Awaited<ReturnType<typeof marketRead>> | undefined;
  if (vault.launched) market = await marketRead(vault.market.toBase58());
  return await mutate((s) => {
    const a = s.arenas.find((a) => a.id === arenaId)!;
    if (attach && a.vaultAddress && a.vaultAddress !== vaultAddress)
      throw Error("A vault is already attached");
    a.vaultAddress = vaultAddress;
    if (market) {
      a.marketAddress = market.address;
      recordMarketObservation(a, {
        crowd: market.price * 100,
        crowdAt: new Date().toISOString(),
        referenceClosed: market.resolved || market.expired,
      });
      if (!a.chainSnapshot) {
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
    if (!a.transactions.some((t) => t.signature === signature))
      a.transactions.push({
        signature,
        kind: attach ? "vault-created" : "protocol-action",
        at: new Date().toISOString(),
      });
    return {
      vaultAddress,
      marketAddress: a.marketAddress,
      yesAtomic: vault.yesTotal.toString(),
      noAtomic: vault.noTotal.toString(),
      commitEndTs: vault.commitEndTs.toNumber(),
      marketEndTs: vault.marketEndTs.toNumber(),
      launched: vault.launched,
      market,
    };
  });
}
