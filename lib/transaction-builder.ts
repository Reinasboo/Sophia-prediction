import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import {
  ComputeBudgetProgram,
  PublicKey,
  TransactionMessage,
  VersionedTransaction,
  type TransactionInstruction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { z } from "zod";
import { predictClient, MINT, PROGRAM } from "./integrations";
import { readState, hash, seal } from "./store";
import { checkFundingIntent } from "./usdc-funding";
import { usdcAtomic } from "./usdc";
import { quoteSwap, minOutput } from "./predict-helpers";
import { poolLifecycle } from "./pool-lifecycle";
import { correlationOutcome } from "./market-network";
import { strategyKey } from "./desk-types";
import { TRANSACTION_KINDS, type TransactionIntent } from "./transaction-types";

export const prepareTransactionSchema = z.object({
  kind: z.enum(TRANSACTION_KINDS),
  arenaId: z.string().min(1).max(100),
  layer: z.enum(["event", "sophia"]).default("event"),
  amount: z.union([z.string(), z.number()]).default("1"),
  idempotencyKey: z
    .string()
    .min(8)
    .max(120)
    .regex(/^[a-zA-Z0-9:_-]+$/),
  strategy: z
    .object({
      id: z.string().uuid(),
      legId: z.string().uuid(),
      attempt: z.number().int().min(0).max(100),
    })
    .optional(),
  prediction: z.record(z.string(), z.unknown()).optional(),
  resolution: z
    .object({
      url: z.string().url().startsWith("https://").max(2000),
      reason: z.string().trim().min(20).max(3000),
    })
    .optional(),
});
/** Network fee plus rent for up to two new token accounts, with headroom. */
const MIN_FEE_LAMPORTS = 5_000_000;
export type PrepareTransactionInput = z.input<typeof prepareTransactionSchema>;
export async function buildTransaction(
  userId: string,
  input: z.output<typeof prepareTransactionSchema>,
): Promise<
  Omit<TransactionIntent, "id" | "created" | "updated" | "requestHash">
> {
  const state = await readState();
  const user = state.profiles.find((p) => p.id === userId);
  const arena = state.arenas.find((a) => a.id === input.arenaId);
  if (
    !user?.wallet ||
    !arena ||
    arena.sample ||
    arena.currency !== "USDC" ||
    (!arena.members.includes(userId) &&
      !(arena.visibility === "public" &&
        ["buy-yes", "buy-no", "sell-yes", "sell-no", "claim"].includes(input.kind)))
  )
    throw Error("Join the USDC market and verify your wallet first");
  const pool = input.layer === "event" ? arena : arena.sophia;
  if (!pool) throw Error("The reaction round is not available yet");
  const wallet = new PublicKey(user.wallet),
    mint = new PublicKey(MINT);
  const client = await predictClient(),
    rpc = client.connection;
  if (
    (await rpc.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("Transactions require Solana devnet");
  const creator = arena.creatorId === userId;
  if (input.strategy) {
    const strategy = state.strategies?.find(
      (s) => s.id === input.strategy!.id && s.userId === userId,
    );
    const leg = strategy?.legs.find((l) => l.id === input.strategy!.legId);
    if (
      !leg ||
      leg.attempt !== input.strategy.attempt ||
      leg.arenaId !== arena.id ||
      input.layer !== "event" ||
      input.kind !== (leg.side === "YES" ? "buy-yes" : "buy-no") ||
      usdcAtomic(input.amount) !== usdcAtomic(leg.amount) ||
      input.idempotencyKey !== strategyKey(strategy!.id, leg.id, leg.attempt)
    )
      throw Error("This transaction does not match the saved strategy leg");
  }
  let vaultAddress = pool.vaultAddress,
    marketAddress = pool.marketAddress;
  let instruction: TransactionInstruction,
    amountAtomic = "0",
    minimumOutputAtomic: string | undefined,
    sealedAction: string | undefined;
  const extra: TransactionInstruction[] = [];
  async function ata(token: PublicKey) {
    extra.push(
      createAssociatedTokenAccountIdempotentInstruction(
        wallet,
        await getAssociatedTokenAddress(token, wallet),
        wallet,
        token,
      ),
    );
  }
  if (input.kind === "create-vault") {
    if (
      !creator ||
      pool.vaultAddress ||
      (input.layer === "sophia" && arena.stage !== "SOPHIA_OPEN")
    )
      throw Error(
        "Only the creator can set up a pool that has not been attached",
      );
    const commitDurationSecs =
      input.layer === "event"
        ? Math.floor((Date.parse(arena.commitDeadline) - Date.now()) / 1000)
        : 180;
    const marketDurationSecs =
      input.layer === "event"
        ? Math.floor(
            (Date.parse(arena.deadline) - Date.parse(arena.commitDeadline)) /
              1000,
          )
        : arena.window;
    if (commitDurationSecs < 60)
      throw Error(
        "Pool funding must remain open for at least one minute. Move the prediction close time later before setting up this pool.",
      );
    if (commitDurationSecs > 7 * 24 * 60 * 60)
      throw Error(
        "PREDICT pools can accept commitments for up to 7 days. Move the prediction close time within the next 7 days before setting up this pool.",
      );
    if (marketDurationSecs < 600)
      throw Error(
        "Allow at least ten minutes between predictions closing and the event deadline so the USDC market can launch.",
      );
    if (marketDurationSecs > 30 * 24 * 60 * 60)
      throw Error(
        "PREDICT markets can run for up to 30 days after funding closes. Move the event deadline closer before setting up this pool.",
      );
    const vaultId = BigInt(`0x${randomBytes(6).toString("hex")}`);
    vaultAddress = client.betVaultPda(vaultId).toBase58();
    instruction = await client.ix.initializeBetVault({
      authority: wallet,
      vaultId,
      name:
        input.layer === "event"
          ? `Sophia ${arena.id}`
          : `Sophia reaction ${arena.id}`,
      commitDurationSecs,
      marketDurationSecs,
      minTotal: 2_000_000n,
      lpBps: 5000,
      voidGraceSecs: 300,
      collateralMint: mint,
    });
  } else {
    if (!vaultAddress) throw Error("Set up this USDC pool first");
    const vaultKey = new PublicKey(vaultAddress);
    const info = await rpc.getAccountInfo(vaultKey, "confirmed");
    if (!info?.owner.equals(new PublicKey(PROGRAM)))
      throw Error("Invalid USDC pool owner");
    const vault = await client.fetchBetVault(vaultKey);
    if (!vault?.collateralMint.equals(mint))
      throw Error("Invalid devnet USDC pool");
    if (vault.launched) marketAddress = vault.market.toBase58();
    const lifecycle = poolLifecycle({
      yesAtomic: vault.yesTotal.toString(),
      noAtomic: vault.noTotal.toString(),
      minimumAtomic: vault.minTotal.toString(),
      commitEndTs: vault.commitEndTs.toNumber(),
      marketEndTs: vault.marketEndTs.toNumber(),
      launched: vault.launched,
      refunding: vault.refunding,
      settled: vault.settled,
      voided: vault.voided,
      voidEligibleAt:
        vault.marketEndTs.toNumber() + vault.voidGraceSecs.toNumber(),
    });
    if (input.kind === "seed-yes" || input.kind === "seed-no") {
      // Opening liquidity: the creator commits to both sides so the pool can launch near
      // even odds. A seed is not a prediction, so no forecast record is written.
      if (!creator || !vault.authority.equals(wallet))
        throw Error("Only the market's creator can seed its opening liquidity");
      if (Date.now() >= vault.commitEndTs.toNumber() * 1000 || vault.launched)
        throw Error("Funding has closed for this pool");
      amountAtomic = usdcAtomic(input.amount);
      await ata(mint);
      instruction = await client.ix.betCommit({
        signer: wallet,
        betVault: vaultKey,
        side: input.kind === "seed-yes" ? "yes" : "no",
        amount: BigInt(amountAtomic),
        collateralMint: mint,
      });
    } else if (input.kind === "commit-yes" || input.kind === "commit-no") {
      amountAtomic = usdcAtomic(input.amount);
      const side = input.kind === "commit-yes" ? "YES" : "NO";
      const action = input.layer === "event" ? "predict" : "sophia";
      const data = {
        ...input.prediction,
        arenaId: arena.id,
        side: input.layer === "event" ? side : side === "YES" ? "UP" : "DOWN",
        amount: String(input.amount),
      };
      await checkFundingIntent(userId, data, input.layer);
      sealedAction = seal({ action, data });
      await ata(mint);
      instruction = await client.ix.betCommit({
        signer: wallet,
        betVault: vaultKey,
        side: side === "YES" ? "yes" : "no",
        amount: BigInt(amountAtomic),
        collateralMint: mint,
      });
    } else if (input.kind === "launch") {
      if (!creator || !vault.authority.equals(wallet) || !lifecycle.canLaunch)
        throw Error("This pool is not eligible to launch under your wallet");
      const marketId = BigInt(`0x${randomBytes(6).toString("hex")}`);
      marketAddress = client.marketPda(marketId).toBase58();
      instruction = await client.ix.launchBetVault({
        payer: wallet,
        betVault: vaultKey,
        marketId,
        collateralMint: mint,
      });
    } else if (input.kind === "resolve-yes" || input.kind === "resolve-no") {
      if (
        !creator ||
        !vault.resolver.equals(wallet) ||
        !vault.launched ||
        Date.now() < vault.marketEndTs.toNumber() * 1000
      )
        throw Error(
          "Only the published resolver can resolve an expired market",
        );
      const side = input.kind === "resolve-yes" ? "YES" : "NO";
      if (input.layer === "event" && arena.correlation) {
        const expected = correlationOutcome(arena.correlation, state.arenas);
        if (!expected.side || expected.side !== side)
          throw Error(
            expected.side
              ? `This combination must resolve ${expected.side}`
              : expected.reason,
          );
      }
      if (input.layer === "event") {
        if (!input.resolution || !arena.snapshot || arena.resolution)
          throw Error(
            "Reveal the originals and add resolution evidence before signing",
          );
        sealedAction = seal({
          action: "resolve",
          data: { arenaId: arena.id, side, ...input.resolution },
        });
      } else if (
        !arena.sophia?.result ||
        arena.sophia.result === "VOID" ||
        (arena.sophia.result === "UP" ? "YES" : "NO") !== side
      )
        throw Error(
          "The resolution must match the server-verified Pyth result",
        );
      instruction = await client.ix.resolveBetVault({
        resolver: wallet,
        betVault: vaultKey,
        market: vault.market,
        side: side === "YES" ? "yes" : "no",
      });
    } else if (input.kind === "settle-pool") {
      if (!vault.launched || vault.settled || vault.voided)
        throw Error("This pool is not awaiting settlement");
      instruction = await client.ix.settleBetVault({
        signer: wallet,
        betVault: vaultKey,
        market: vault.market,
        collateralMint: mint,
      });
    } else if (input.kind === "void-pool") {
      if (!lifecycle.canVoid)
        throw Error("The pool’s unresolved grace period has not elapsed");
      instruction = await client.ix.voidBetVault({
        signer: wallet,
        betVault: vaultKey,
        market: vault.market,
        collateralMint: mint,
      });
    } else if (input.kind === "claim-bet") {
      if (!lifecycle.canClaim)
        throw Error("Settle or void this pool before claiming");
      await ata(mint);
      instruction = await client.ix.claimBet({
        signer: wallet,
        betVault: vaultKey,
        collateralMint: mint,
      });
    } else if (input.kind === "refund") {
      if (!lifecycle.canRefund)
        throw Error("This pool is not eligible for a funding refund");
      await ata(mint);
      instruction = await client.ix.refundBet({
        signer: wallet,
        betVault: vaultKey,
        collateralMint: mint,
      });
    } else {
      if (!vault.launched || !marketAddress)
        throw Error("Launch trading before using outcome tokens");
      const market = await client.fetchMarket(vault.market);
      if (!market?.collateralMint.equals(mint))
        throw Error("Invalid USDC market");
      await ata(client.yesMint(vault.market));
      await ata(client.noMint(vault.market));
      await ata(mint);
      if (input.kind === "claim") {
        if (!market.resolved) throw Error("This market has not resolved");
        instruction = await client.ix.claimWinnings({
          signer: wallet,
          market: vault.market,
          collateralMint: mint,
        });
      } else {
        if (market.resolved || Date.now() >= market.endTs.toNumber() * 1000)
          throw Error("Trading has closed");
        amountAtomic = usdcAtomic(input.amount);
        const direction =
          input.kind === "buy-yes"
            ? "usdcToYes"
            : input.kind === "buy-no"
              ? "usdcToNo"
              : input.kind === "sell-yes"
                ? "yesToUsdc"
                : "noToUsdc";
        const minimum = minOutput(
          quoteSwap(market, direction, Number(amountAtomic)),
          100,
        );
        if (minimum < 1)
          throw Error("This trade is too small for the current liquidity");
        minimumOutputAtomic = String(minimum);
        instruction = await client.ix.swap({
          signer: wallet,
          market: vault.market,
          direction,
          amountIn: BigInt(amountAtomic),
          minOutput: BigInt(minimum),
          creatorAuthority: market.authority,
          collateralMint: mint,
        });
      }
    }
  }
  // A wallet with no SOL does not exist on-chain and cannot pay the network fee. Say so plainly
  // before simulating, instead of surfacing the runtime's "InvalidAccountForFee".
  const lamports = await rpc.getBalance(wallet, "confirmed");
  if (lamports < MIN_FEE_LAMPORTS)
    throw Error(
      `Your wallet needs a little devnet SOL to pay network fees (about 0.005 SOL; it has ${(lamports / 1e9).toFixed(4)}). Use "Get test funds" on this market, or send devnet SOL to ${wallet.toBase58()}. Nothing was signed.`,
    );
  const latest = await rpc.getLatestBlockhash("confirmed");
  const make = (units: number) =>
    new VersionedTransaction(
      new TransactionMessage({
        payerKey: wallet,
        recentBlockhash: latest.blockhash,
        instructions: [
          ComputeBudgetProgram.setComputeUnitLimit({ units }),
          ...extra,
          instruction,
        ],
      }).compileToV0Message(),
    );
  const simulation = await rpc.simulateTransaction(make(1_400_000), {
    sigVerify: false,
    replaceRecentBlockhash: false,
    commitment: "confirmed",
  });
  if (simulation.value.err) {
    const failedLog = simulation.value.logs?.find((line) =>
      line.includes("custom program error:"),
    );
    const sdk = createRequire(import.meta.url)("@pm-amm/sdk") as typeof import("@pm-amm/sdk");
    const mapped = failedLog ? sdk.mapAnchorError(new Error(failedLog)) : null;
    const raw = JSON.stringify(simulation.value.err);
    const detail = mapped
      ? `${mapped.name}: ${mapped.msg || "The PREDICT program rejected this instruction."}`
      : /InvalidAccountForFee|AccountNotFound/.test(raw)
        ? "your wallet has no devnet SOL to pay the network fee. Get test funds, then try again"
        : /InsufficientFunds|insufficient/i.test(raw + (simulation.value.logs || []).join(" "))
          ? "your wallet does not hold enough test USDC or SOL for this. Get test funds, then try again"
          : raw;
    throw Error(
      `Transaction simulation failed: ${detail}. No signature requested.`,
    );
  }
  const units = simulation.value.unitsConsumed;
  if (!units) throw Error("The RPC did not return a simulation measurement");
  const tx = make(Math.min(1_400_000, Math.ceil(units * 1.15)));
  const fee = await rpc.getFeeForMessage(tx.message, "confirmed");
  if (fee.value === null) throw Error("Could not estimate the transaction fee");
  return {
    userId,
    wallet: user.wallet,
    arenaId: arena.id,
    layer: input.layer,
    kind: input.kind,
    idempotencyKey: input.idempotencyKey,
    status: "PREPARED",
    blockhash: latest.blockhash,
    lastValidBlockHeight: latest.lastValidBlockHeight,
    messageHash: hash(Buffer.from(tx.message.serialize()).toString("base64")),
    unsignedTransaction: Buffer.from(tx.serialize()).toString("base64"),
    sealedAction,
    vaultAddress,
    marketAddress,
    summary: {
      cluster: "devnet",
      currency: "USDC",
      label: `${input.kind} · ${input.layer === "event" ? "Event" : "Reaction"} pool`,
      feePayer: user.wallet,
      recipient: vaultAddress!,
      amountAtomic,
      minimumOutputAtomic,
      estimatedFeeLamports: fee.value,
      simulationUnits: units,
    },
  };
}
