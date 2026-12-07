import { Connection, PublicKey } from "@solana/web3.js";
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync } from "node:fs";
const { PmAmmClient } = createRequire(import.meta.url)(
  "@pm-amm/sdk",
) as typeof import("@pm-amm/sdk");
const rpc = "https://api.devnet.solana.com",
  program = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"),
  mint = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const connection = new Connection(rpc, {
  commitment: "confirmed",
  disableRetryOnRateLimit: true,
  fetch: (url, options) =>
    fetch(url, { ...options, signal: AbortSignal.timeout(15000) }),
});
const client = PmAmmClient.readOnly(connection, program, mint);
const report: Record<string, unknown> = {
  checkedAt: new Date().toISOString(),
  rpc,
  program: program.toBase58(),
  mint: mint.toBase58(),
  sdk: "0.2.0",
  transactionProof:
    "Not performed: requires user wallet approval. No keypair was generated and no funds were requested.",
};
for (const [name, fn] of Object.entries({
  solana: async () => ({
    version: await connection.getVersion(),
    genesisHash: await connection.getGenesisHash(),
  }),
  programAccount: async () => {
    const a = await connection.getAccountInfo(program);
    if (!a?.executable)
      throw Error("Program account is missing or not executable");
    return { executable: a.executable, owner: a.owner.toBase58() };
  },
  collateral: async () => {
    const a = await connection.getParsedAccountInfo(mint);
    return a.value?.data;
  },
  marketRead: async () => {
    const markets = await client.fetchAllMarkets(443);
    return {
      count: markets.length,
      examples: markets
        .slice(0, 3)
        .map((m) => ({
          address: m.publicKey.toBase58(),
          resolved: m.account.resolved,
          endTs: m.account.endTs.toString(),
          collateral: m.account.collateralMint.toBase58(),
        })),
    };
  },
  polymarket: async () => {
    const r = await fetch(
      "https://gamma-api.polymarket.com/events?active=true&closed=false&limit=1",
      { signal: AbortSignal.timeout(15000) },
    );
    if (!r.ok) throw Error(`HTTP ${r.status}`);
    const e = await r.json();
    return {
      count: e.length,
      slug: e[0]?.slug,
      marketCount: e[0]?.markets?.length,
    };
  },
})) {
  try {
    report[name] = { ok: true, data: await fn() };
  } catch (e) {
    report[name] = { ok: false, error: (e as Error).message };
  }
}
mkdirSync(".data", { recursive: true });
writeFileSync(
  ".data/integration-verification.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
