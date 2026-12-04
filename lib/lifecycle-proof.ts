import { createHash } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import type { BetVaultAccount, MarketAccount } from "@pm-amm/sdk";
import { readState } from "./store";
import { predictClient, MINT } from "./integrations";
import { decodeProtocol } from "./portfolio";
import { correlationOutcome, networkRoot } from "./market-network";
import type { LifecycleProof } from "./acceptance-types";
export async function verifyFundedLifecycle(
  userId: string,
  arenaId: string,
  factory = predictClient,
): Promise<LifecycleProof> {
  const s = await readState(),
    a = s.arenas.find((a) => a.id === arenaId);
  if (!a || a.sample || a.currency !== "USDC" || !a.members.includes(userId))
    throw Error("Join this USDC market before checking its funded lifecycle");
  const proof: LifecycleProof = {
    arenaId,
    checkedAt: new Date().toISOString(),
    cluster: "devnet",
    complete: false,
    fullyInspected: true,
    gates: [],
    receipts: [],
    observedWallets: 0,
    buyVolumeAtomic: "0",
  };
  const add = (name: string, passed: boolean, detail: string) =>
    proof.gates.push({ name, passed, detail });
  if (!a.vaultAddress) {
    add(
      "Funded pool",
      false,
      "Create the market's USDC pool, then fund it from two independently approved wallets.",
    );
    return proof;
  }
  const client = await factory();
  try {
    if (
      (await client.connection.getGenesisHash()) !==
      "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
    )
      throw Error();
  } catch {
    throw Error(
      "The devnet RPC could not be verified. No acceptance claim can be made.",
    );
  }
  const vaultKey = new PublicKey(a.vaultAddress),
    keys = [vaultKey];
  if (a.marketAddress) keys.push(new PublicKey(a.marketAddress));
  const data = await client.connection.getMultipleAccountsInfoAndContext(
    keys,
    "confirmed",
  );
  const vault = decodeProtocol<BetVaultAccount>(
    client,
    "betVault",
    data.value[0],
  );
  if (
    !vault.collateralMint.equals(new PublicKey(MINT)) ||
    (a.marketAddress && !vault.market.equals(new PublicKey(a.marketAddress)))
  )
    throw Error("The registered pool does not match its USDC market");
  const market = a.marketAddress
    ? decodeProtocol<MarketAccount>(client, "market", data.value[1])
    : null;
  if (market && !market.collateralMint.equals(new PublicKey(MINT)))
    throw Error("The market uses an unexpected collateral mint");
  const all = (s.transactionIntents || []).filter(
    (i) =>
      i.arenaId === a.id &&
      i.layer === "event" &&
      i.status === "APPLIED" &&
      !!i.signature,
  );
  proof.fullyInspected = all.length <= 40;
  for (const intent of all.slice(-40)) {
    try {
      const tx = await client.connection.getTransaction(intent.signature!, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 1,
      });
      if (!tx?.meta || tx.meta.err) {
        proof.fullyInspected = false;
        continue;
      }
      const message = Buffer.from(tx.transaction.message.serialize());
      const actualMessageHash = createHash("sha256")
        .update(message.toString("base64"))
        .digest("hex");
      if (
        actualMessageHash !== intent.messageHash
      ) {
        proof.fullyInspected = false;
        continue;
      }
      const sum = (rows: typeof tx.meta.preTokenBalances) =>
        (rows || [])
          .filter((b) => b.owner === intent.wallet && b.mint === MINT)
          .reduce((n, b) => n + BigInt(b.uiTokenAmount.amount), 0n);
      const delta =
        sum(tx.meta.postTokenBalances) - sum(tx.meta.preTokenBalances);
      if (
        (intent.kind.startsWith("commit-") || intent.kind.startsWith("buy-")) &&
        delta !== -BigInt(intent.summary.amountAtomic)
      ) {
        proof.fullyInspected = false;
        continue;
      }
      proof.receipts.push({
        kind: intent.kind,
        signature: intent.signature!,
        wallet: intent.wallet,
        slot: tx.slot,
        usdcDeltaAtomic: delta.toString(),
      });
    } catch {
      proof.fullyInspected = false;
    }
  }
  const commits = proof.receipts.filter(
      (r) => r.kind.startsWith("commit-") && BigInt(r.usdcDeltaAtomic) < 0n,
    ),
    funders = new Set(commits.map((r) => r.wallet));
  const buys = proof.receipts.filter(
    (r) => r.kind.startsWith("buy-") && BigInt(r.usdcDeltaAtomic) < 0n,
  );
  const has = (kind: string) => proof.receipts.some((r) => r.kind === kind);
  proof.observedWallets = new Set(proof.receipts.map((r) => r.wallet)).size;
  proof.buyVolumeAtomic = buys
    .reduce((n, r) => n - BigInt(r.usdcDeltaAtomic), 0n)
    .toString();
  add(
    "Pool creation confirmed",
    has("create-vault"),
    "An exact prepared creation message must match a successful devnet transaction.",
  );
  add(
    "Two-wallet USDC funding",
    funders.size >= 2 &&
      commits.some((r) => r.kind === "commit-yes") &&
      commits.some((r) => r.kind === "commit-no"),
    "At least two distinct wallets must fund both sides through confirmed USDC debits.",
  );
  add(
    "Trading launched",
    vault.launched && has("launch"),
    "The current protocol pool and a confirmed launch receipt must agree.",
  );
  add(
    "Outside-wallet trade",
    buys.some((r) => !funders.has(r.wallet)),
    "A wallet outside the original funding group must complete a pm-AMM buy with a verified USDC debit.",
  );
  const winner =
    market?.winningSide === 1 ? "YES" : market?.winningSide === 2 ? "NO" : null;
  add(
    "Outcome resolved",
    !!market?.resolved &&
      !!winner &&
      has(winner === "YES" ? "resolve-yes" : "resolve-no") &&
      a.resolution?.side === winner &&
      a.chainResolution?.side === winner,
    "The actual market winner must match the evidence-backed application outcome and resolution receipt.",
  );
  add(
    "Pool settled",
    vault.settled && !vault.voided && has("settle-pool"),
    "A regular settlement must be confirmed; a void/refund is a separate recovery flow.",
  );
  add(
    "USDC payout received",
    proof.receipts.some(
      (r) =>
        (r.kind === "claim-bet" || r.kind === "claim") &&
        BigInt(r.usdcDeltaAtomic) > 0n,
    ),
    "A successful claim must increase the claimant's actual USDC token balance.",
  );
  if (a.correlation) {
    const sourceArenas = [...s.arenas];
    let verified = true;
    for (const leg of a.correlation.legs) {
      const source = sourceArenas.find((x) => x.id === leg.arenaId);
      if (
        !source?.marketAddress ||
        networkRoot(source, s.arenas).id !== networkRoot(a, s.arenas).id
      ) {
        verified = false;
        break;
      }
      try {
        const account = await client.connection.getAccountInfo(
          new PublicKey(source.marketAddress),
          "confirmed",
        );
        const chain = decodeProtocol<MarketAccount>(client, "market", account),
          side =
            chain.winningSide === 1
              ? "YES"
              : chain.winningSide === 2
                ? "NO"
                : null;
        if (
          !chain.collateralMint.equals(new PublicKey(MINT)) ||
          !chain.resolved ||
          !side ||
          source.resolution?.side !== side
        )
          verified = false;
      } catch {
        verified = false;
      }
    }
    add(
      "Combination source outcomes verified",
      verified &&
        correlationOutcome(a.correlation, sourceArenas).side === winner &&
        !!winner,
      "Every source outcome is reread from devnet and evaluated under the saved AND/OR window rules.",
    );
  }
  add(
    "Receipt coverage complete",
    proof.fullyInspected,
    "All inspected receipts must remain available and match their prepared messages. The verifier checks at most 40 app-recorded transactions; it does not index all protocol traffic.",
  );
  proof.complete = proof.gates.every((g) => g.passed);
  return proof;
}
