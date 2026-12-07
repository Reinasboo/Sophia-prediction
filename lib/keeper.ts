import { randomBytes } from "node:crypto";
import {
  ComputeBudgetProgram,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { predictClient, MINT, PROGRAM } from "./integrations";
import { mutate, readState } from "./store";
import { poolLifecycle } from "./pool-lifecycle";
import { teamWallet } from "./team-wallet";
import type { Arena } from "./domain";

/**
 * The keeper keeps markets moving without anyone pressing a button, within the limits
 * PREDICT sets on who may sign each step:
 * - settle any pool whose market has resolved (open to anyone),
 * - void any pool left unresolved past its grace period, so committers can reclaim funds
 *   (open to anyone),
 * - launch pools the team itself owns once funding closes (authority only),
 * - record a trading market that was launched outside Sophia, so the app catches up.
 * It never resolves a market: resolution stays with the published resolver.
 */
const DEVNET = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

export type KeeperResult = {
  arenaId: string;
  layer: "event" | "sophia";
  action: "launch" | "settle" | "void" | "record-launch";
  ok: boolean;
  signature?: string;
  error?: string;
};

async function send(ix: TransactionInstruction) {
  const team = teamWallet()!;
  const client = await predictClient();
  const rpc = client.connection;
  const latest = await rpc.getLatestBlockhash("confirmed");
  const tx = new VersionedTransaction(
    new TransactionMessage({
      payerKey: team.publicKey,
      recentBlockhash: latest.blockhash,
      instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), ix],
    }).compileToV0Message(),
  );
  const sim = await rpc.simulateTransaction(tx, { sigVerify: false, commitment: "confirmed" });
  if (sim.value.err) throw Error(`Simulation failed: ${JSON.stringify(sim.value.err)}`);
  tx.sign([team]);
  const signature = await rpc.sendTransaction(tx, { maxRetries: 3 });
  const confirmed = await rpc.confirmTransaction({ signature, ...latest }, "confirmed");
  if (confirmed.value.err) throw Error(`Transaction failed: ${JSON.stringify(confirmed.value.err)}`);
  return signature;
}

async function recordMarket(arenaId: string, layer: "event" | "sophia", vault: string, market: string, signature?: string) {
  await mutate((s) => {
    const a = s.arenas.find((v) => v.id === arenaId);
    const pool = layer === "event" ? a : a?.sophia;
    if (!pool || pool.vaultAddress !== vault) return;
    pool.marketAddress ??= market;
    if (signature) {
      pool.transactions ??= [];
      if (!pool.transactions.some((t) => t.signature === signature))
        pool.transactions.push({ signature, kind: "protocol-action", at: new Date().toISOString() });
    }
  });
}

export async function runKeeper(now = Date.now()): Promise<{ results: KeeperResult[]; skipped?: string }> {
  const client = await predictClient();
  if ((await client.connection.getGenesisHash()) !== DEVNET) return { results: [], skipped: "Not Solana devnet" };
  const team = teamWallet();
  const mint = new PublicKey(MINT);
  const state = await readState();
  const pools: { arena: Arena; layer: "event" | "sophia"; vault: string; market?: string }[] = [];
  for (const a of state.arenas) {
    if (a.sample || a.currency !== "USDC") continue;
    if (a.vaultAddress) pools.push({ arena: a, layer: "event", vault: a.vaultAddress, market: a.marketAddress });
    if (a.sophia?.vaultAddress)
      pools.push({ arena: a, layer: "sophia", vault: a.sophia.vaultAddress, market: a.sophia.marketAddress });
  }
  const results: KeeperResult[] = [];
  for (const p of pools.slice(0, 60)) {
    const key = new PublicKey(p.vault);
    const info = await client.connection.getAccountInfo(key, "confirmed").catch(() => null);
    if (!info?.owner.equals(new PublicKey(PROGRAM))) continue;
    const vault = await client.fetchBetVault(key).catch(() => null);
    if (!vault?.collateralMint.equals(mint)) continue;
    const lifecycle = poolLifecycle(
      {
        yesAtomic: vault.yesTotal.toString(),
        noAtomic: vault.noTotal.toString(),
        minimumAtomic: vault.minTotal.toString(),
        commitEndTs: vault.commitEndTs.toNumber(),
        marketEndTs: vault.marketEndTs.toNumber(),
        launched: vault.launched,
        refunding: vault.refunding,
        settled: vault.settled,
        voided: vault.voided,
        voidEligibleAt: vault.marketEndTs.toNumber() + vault.voidGraceSecs.toNumber(),
      },
      now,
    );
    const done = (action: KeeperResult["action"], ok: boolean, extra: Partial<KeeperResult> = {}) =>
      results.push({ arenaId: p.arena.id, layer: p.layer, action, ok, ...extra });
    try {
      if (vault.launched && !p.market) {
        await recordMarket(p.arena.id, p.layer, p.vault, vault.market.toBase58());
        done("record-launch", true);
      }
      if (!team) continue;
      if (lifecycle.canLaunch && vault.authority.equals(team.publicKey)) {
        const marketId = BigInt(`0x${randomBytes(6).toString("hex")}`);
        const ix = await client.ix.launchBetVault({ payer: team.publicKey, betVault: key, marketId, collateralMint: mint });
        const signature = await send(ix);
        await recordMarket(p.arena.id, p.layer, p.vault, client.marketPda(marketId).toBase58(), signature);
        done("launch", true, { signature });
        continue;
      }
      if (vault.launched && !vault.settled && !vault.voided) {
        const market = await client.fetchMarket(vault.market).catch(() => null);
        if (market?.resolved) {
          const ix = await client.ix.settleBetVault({ signer: team.publicKey, betVault: key, market: vault.market, collateralMint: mint });
          done("settle", true, { signature: await send(ix) });
          continue;
        }
        if (lifecycle.canVoid) {
          const ix = await client.ix.voidBetVault({ signer: team.publicKey, betVault: key, market: vault.market, collateralMint: mint });
          done("void", true, { signature: await send(ix) });
        }
      }
    } catch (error) {
      done(vault.launched ? "settle" : "launch", false, { error: (error as Error).message.slice(0, 200) });
    }
  }
  return { results, skipped: team ? undefined : "TEAM_WALLET_SECRET is not set; only launches made elsewhere were recorded" };
}
