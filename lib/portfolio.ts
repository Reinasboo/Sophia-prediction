import { PublicKey, type AccountInfo } from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  unpackAccount,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import type {
  PmAmmClient,
  BetVaultAccount,
  BetPositionAccount,
  MarketAccount,
} from "@pm-amm/sdk";
import { predictClient, PROGRAM, MINT } from "./integrations";
import { readState } from "./store";
import { deskAccess } from "./trading-desk";
import { networkRoot } from "./market-network";
import { marketState, quoteSwap, minOutput } from "./predict-helpers";
import { usdcAtomic } from "./usdc";
import { apiError } from "./api-error";
import type {
  ExposureReport,
  ExposureRow,
  StrategyQuote,
} from "./portfolio-types";
const genesis = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
export function decodeProtocol<T>(
  client: PmAmmClient,
  name: "betVault" | "betPosition" | "market",
  info: AccountInfo<Buffer> | null,
): T {
  const schema = client.program.idl.accounts?.find((a) => a.name === name);
  const size = name === "market" ? 443 : client.program.account[name].size;
  if (
    !info ||
    !info.owner.equals(new PublicKey(PROGRAM)) ||
    info.data.length !== size ||
    !schema ||
    !Buffer.from(schema.discriminator).equals(info.data.subarray(0, 8))
  )
    throw Error("The protocol account could not be verified");
  return client.program.coder.accounts.decode<T>(name, info.data);
}
export function tokenBalance(
  address: PublicKey,
  info: AccountInfo<Buffer> | null,
  mint: PublicKey,
  owner: PublicKey,
) {
  if (!info) return "0";
  const account = unpackAccount(address, info, TOKEN_PROGRAM_ID);
  if (!account.mint.equals(mint) || !account.owner.equals(owner))
    throw Error(
      "The outcome token account does not match this wallet and market",
    );
  return account.amount.toString();
}
export async function readNetworkExposure(
  userId: string,
  rootId: string,
  factory = predictClient,
): Promise<ExposureReport> {
  const s = await readState();
  deskAccess(s, userId, rootId);
  const profile = s.profiles.find((p) => p.id === userId);
  if (!profile?.wallet)
    throw Error("Verify your devnet wallet to read its actual positions");
  const wallet = new PublicKey(profile.wallet),
    mint = new PublicKey(MINT),
    client = await factory();
  if ((await client.connection.getGenesisHash()) !== genesis)
    throw Error("Exposure reads require Solana devnet");
  const pools = s.arenas
    .filter(
      (a) =>
        !a.sample &&
        a.currency === "USDC" &&
        a.members.includes(userId) &&
        networkRoot(a, s.arenas).id === rootId,
    )
    .flatMap((a) => [
      { a, pool: a, layer: "event" as const },
      ...(a.sophia ? [{ a, pool: a.sophia, layer: "sophia" as const }] : []),
    ]);
  const rows: ExposureRow[] = [];
  // Bound RPC work explicitly. An incomplete report never implies a complete portfolio.
  for (const { a, pool, layer } of pools.slice(0, 25)) {
    const row: ExposureRow = {
      arenaId: a.id,
      title: a.title,
      layer,
      status: "UNFUNDED",
      vaultAddress: pool.vaultAddress,
      marketAddress: pool.marketAddress,
    };
    rows.push(row);
    if (!pool.vaultAddress) continue;
    try {
      const vaultKey = new PublicKey(pool.vaultAddress),
        keys = [vaultKey, client.betPosition(vaultKey, wallet)];
      const marketKey = pool.marketAddress
        ? new PublicKey(pool.marketAddress)
        : null;
      const yesMint = marketKey ? client.yesMint(marketKey) : null,
        noMint = marketKey ? client.noMint(marketKey) : null;
      if (marketKey)
        keys.push(
          marketKey,
          getAssociatedTokenAddressSync(yesMint!, wallet),
          getAssociatedTokenAddressSync(noMint!, wallet),
        );
      const snapshot =
          await client.connection.getMultipleAccountsInfoAndContext(
            keys,
            "confirmed",
          ),
        accounts = snapshot.value;
      const vault = decodeProtocol<BetVaultAccount>(
        client,
        "betVault",
        accounts[0],
      );
      if (
        !vault.collateralMint.equals(mint) ||
        (vault.launched && (!marketKey || !vault.market.equals(marketKey)))
      )
        throw Error("The pool does not match its registered USDC market");
      const position = accounts[1]
        ? decodeProtocol<BetPositionAccount>(client, "betPosition", accounts[1])
        : null;
      if (
        position &&
        (!position.owner.equals(wallet) || !position.vault.equals(vaultKey))
      )
        throw Error("Commitment position owner mismatch");
      row.slot = snapshot.context.slot;
      row.yesCommitted = position?.yesAmount.toString() || "0";
      row.noCommitted = position?.noAmount.toString() || "0";
      row.yesTokens = "0";
      row.noTokens = "0";
      row.settled = vault.settled;
      row.voided = vault.voided;
      row.tradeable = false;
      if (marketKey) {
        const market = decodeProtocol<MarketAccount>(
          client,
          "market",
          accounts[2],
        );
        if (
          !market.collateralMint.equals(mint) ||
          !market.yesMint.equals(yesMint!) ||
          !market.noMint.equals(noMint!)
        )
          throw Error("Market mint mismatch");
        row.yesTokens = tokenBalance(keys[3], accounts[3], yesMint!, wallet);
        row.noTokens = tokenBalance(keys[4], accounts[4], noMint!, wallet);
        const current = marketState(market);
        row.yesPrice = current.price;
        row.resolvedSide = current.resolved
          ? current.winner === "yes"
            ? "YES"
            : current.winner === "no"
              ? "NO"
              : undefined
          : undefined;
        row.tradeable =
          vault.launched &&
          !vault.voided &&
          !current.resolved &&
          !current.expired &&
          a.stage !== "DISPUTED" &&
          a.stage !== "VOIDED";
      }
      row.status = "READ";
    } catch {
      row.status = "UNAVAILABLE";
      row.error =
        "The current position could not be verified. Refresh before relying on this exposure.";
      delete row.yesTokens;
      delete row.noTokens;
      delete row.yesCommitted;
      delete row.noCommitted;
    }
  }
  return {
    wallet: profile.wallet,
    cluster: "devnet",
    currency: "USDC",
    asOf: new Date().toISOString(),
    complete:
      pools.length <= 25 && rows.every((r) => r.status !== "UNAVAILABLE"),
    totalPools: pools.length,
    rows,
  };
}
export async function quoteStrategy(
  userId: string,
  strategyId: string,
  factory = predictClient,
): Promise<StrategyQuote> {
  const s = await readState(),
    strategy = s.strategies?.find(
      (x) => x.id === strategyId && x.userId === userId,
    );
  if (!strategy) throw Error("Strategy not found");
  deskAccess(s, userId, strategy.rootId);
  if (
    strategy.legs.every((l) => {
      const a = s.arenas.find((a) => a.id === l.arenaId);
      return !a?.marketAddress || !a.vaultAddress;
    })
  ) {
    const asOf = new Date().toISOString();
    return {
      asOf,
      expiresAt: new Date(Date.parse(asOf) + 15000).toISOString(),
      legs: strategy.legs.map((l) => ({
        legId: l.id,
        status: "UNAVAILABLE",
        amountAtomic: usdcAtomic(l.amount),
        error: "This market is not available for trading",
      })),
    };
  }
  const client = await factory();
  if ((await client.connection.getGenesisHash()) !== genesis)
    throw Error("Quotes require Solana devnet");
  const legs: StrategyQuote["legs"] = [];
  for (const leg of strategy.legs) {
    const row: StrategyQuote["legs"][number] = {
      legId: leg.id,
      status: "UNAVAILABLE",
      amountAtomic: usdcAtomic(leg.amount),
    };
    legs.push(row);
    try {
      const arena = s.arenas.find((a) => a.id === leg.arenaId);
      if (
        !arena?.marketAddress ||
        !arena.vaultAddress ||
        !arena.members.includes(userId) ||
        arena.stage === "DISPUTED" ||
        arena.stage === "VOIDED"
      )
        throw Error("This market is not available for trading");
      const marketKey = new PublicKey(arena.marketAddress),
        vaultKey = new PublicKey(arena.vaultAddress);
      const snapshot =
        await client.connection.getMultipleAccountsInfoAndContext(
          [marketKey, vaultKey],
          "confirmed",
        );
      const market = decodeProtocol<MarketAccount>(
          client,
          "market",
          snapshot.value[0],
        ),
        vault = decodeProtocol<BetVaultAccount>(
          client,
          "betVault",
          snapshot.value[1],
        );
      if (
        !market.collateralMint.equals(new PublicKey(MINT)) ||
        !vault.collateralMint.equals(new PublicKey(MINT)) ||
        !vault.launched ||
        vault.voided ||
        !vault.market.equals(marketKey)
      )
        throw Error("The USDC market is not available");
      const state = marketState(market),
        q = quoteSwap(
          market,
          leg.side === "YES" ? "usdcToYes" : "usdcToNo",
          Number(row.amountAtomic),
        ),
        minimum = minOutput(q);
      if (
        !Number.isSafeInteger(q.out) ||
        q.out < 1 ||
        minimum < 1 ||
        !Number.isSafeInteger(q.fee)
      )
        throw Error("Insufficient executable liquidity for this amount");
      const average = Number(row.amountAtomic) / q.out;
      Object.assign(row, {
        status: "QUOTED",
        outputAtomic: String(q.out),
        minimumOutputAtomic: String(minimum),
        feeAtomic: String(q.fee),
        averagePrice: average,
        impactPp:
          Math.round(
            (average - (leg.side === "YES" ? state.price : 1 - state.price)) *
              10000,
          ) / 100,
        slot: snapshot.context.slot,
      });
    } catch (error) {
      row.error = apiError(
        error,
        "The live quote is unavailable. Refresh before signing.",
      );
    }
  }
  const asOf = new Date().toISOString();
  return {
    asOf,
    expiresAt: new Date(Date.parse(asOf) + 15000).toISOString(),
    legs,
  };
}
