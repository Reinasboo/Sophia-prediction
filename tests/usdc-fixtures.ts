import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";

/** Test-only stand-in for the server's verified RPC receipt. Never used by application code. */
export async function fundingFixture(
  userId: string,
  arenaId: string,
  side: string,
  amount = "1",
  layer: "event" | "sophia" = "event",
) {
  const { mutate } = await import("../lib/store");
  const { usdcAtomic } = await import("../lib/usdc");
  const { utils } = createRequire(import.meta.url)(
    "@anchor-lang/core",
  ) as typeof import("@anchor-lang/core");
  const signature = utils.bytes.bs58.encode(randomBytes(64));
  await mutate((s) => {
    const arena = s.arenas.find((a) => a.id === arenaId)!;
    const pool = layer === "event" ? arena : arena.sophia!;
    pool.vaultAddress ??= `${arenaId}-${layer}-test-pool`;
    s.profiles.find((p) => p.id === userId)!.wallet ??= `${userId}-test-wallet`;
    s.verifiedFunding ??= [];
    s.verifiedFunding.push({
      currency: "USDC",
      cluster: "devnet",
      amountAtomic: usdcAtomic(amount),
      signature,
      vaultAddress: pool.vaultAddress,
      userId,
      arenaId,
      layer,
      wallet: s.profiles.find((p) => p.id === userId)!.wallet!,
      blockTime: Math.floor(Date.now() / 1000),
      side: side === "YES" || side === "UP" ? "YES" : "NO",
    });
  });
  return { amount, signature };
}
