import { createRequire } from "node:module";
import { PublicKey, Connection } from "@solana/web3.js";
import { marketState } from "./predict-helpers";
import type { Observation } from "./domain";
export const PROGRAM = "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y";
export const MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ";
export const connection = () =>
  new Connection(
    process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
    "confirmed",
  );
export async function predictClient() {
  const { PmAmmClient } = createRequire(import.meta.url)(
    "@pm-amm/sdk",
  ) as typeof import("@pm-amm/sdk");
  return PmAmmClient.readOnly(
    connection(),
    new PublicKey(PROGRAM),
    new PublicKey(MINT),
  );
}
export async function marketRead(address: string) {
  const client = await predictClient();
  const key = new PublicKey(address);
  const info = await client.connection.getAccountInfo(key);
  if (
    !info ||
    !info.owner.equals(new PublicKey(PROGRAM)) ||
    info.data.length !== 443
  )
    throw Error("Not a current PREDICT market");
  const market = await client.fetchMarket(key);
  if (!market || !market.collateralMint.equals(new PublicKey(MINT)))
    throw Error("Invalid devnet collateral");
  return {
    address,
    ...marketState(market),
    authority: market.authority.toBase58(),
    endTs: market.endTs.toNumber(),
  };
}
const feeds: Record<string, string> = {
  BTC: "e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
  ETH: "ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace",
  SOL: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
};
export async function priceAt(
  asset: string,
  timestamp: number,
): Promise<Observation> {
  if (!process.env.PYTH_API_KEY)
    throw Error(
      "Pyth price service needs PYTH_API_KEY. No substitute price will be used.",
    );
  const feedId = feeds[asset];
  if (!feedId) throw Error("Unsupported asset");
  const response = await fetch(
    `${process.env.PYTH_API_URL || "https://pyth.dourolabs.app/hermes"}/v2/updates/price/${timestamp}?ids[]=${feedId}`,
    {
      headers: { Authorization: `Bearer ${process.env.PYTH_API_KEY}` },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    },
  );
  if (!response.ok) throw Error(`Pyth returned ${response.status}`);
  const payload = await response.json();
  const value = payload.parsed?.find(
    (p: { id: string }) => p.id.replace(/^0x/, "") === feedId,
  )?.price;
  if (
    !value ||
    !/^\d+$/.test(value.price) ||
    !/^\d+$/.test(value.conf) ||
    !Number.isInteger(value.expo) ||
    Math.abs(value.expo) > 18 ||
    !Number.isInteger(value.publish_time)
  )
    throw Error("Invalid Pyth observation");
  return {
    asset,
    feedId,
    price: value.price,
    expo: value.expo,
    conf: value.conf,
    publishTime: value.publish_time,
    retrievedAt: Math.floor(Date.now() / 1000),
  };
}
export async function importMarket(url: string) {
  const parsed = new URL(url);
  if (
    !["polymarket.com", "www.polymarket.com"].includes(parsed.hostname) ||
    parsed.protocol !== "https:"
  )
    throw Error("Paste an HTTPS Polymarket event URL");
  const slug = parsed.pathname.split("/").filter(Boolean).pop();
  if (!slug || !/^[a-zA-Z0-9_-]+$/.test(slug))
    throw Error("Invalid event slug");
  const response = await fetch(
    `https://gamma-api.polymarket.com/events?slug=${encodeURIComponent(slug)}`,
    { signal: AbortSignal.timeout(15000), cache: "no-store" },
  );
  if (!response.ok) throw Error("Market provider is unavailable");
  const events = await response.json();
  const event = events[0];
  const market =
    event?.markets?.find((m: { closed: boolean; outcomes: string }) => {
      try {
        const outcomes = JSON.parse(m.outcomes);
        return (
          !m.closed &&
          Array.isArray(outcomes) &&
          outcomes.length === 2 &&
          outcomes.some((o) => String(o).toLowerCase() === "yes") &&
          outcomes.some((o) => String(o).toLowerCase() === "no")
        );
      } catch {
        return false;
      }
    }) || event?.markets?.[0];
  if (!market) throw Error("Market not found");
  const outcomes = JSON.parse(market.outcomes || "[]");
  const prices = JSON.parse(market.outcomePrices || "[]");
  const yesIndex = outcomes.findIndex((o: string) => o.toLowerCase() === "yes");
  if (yesIndex < 0) throw Error("Import a binary YES/NO market");
  const crowd = Number(prices[yesIndex]) * 100;
  if (!Number.isFinite(crowd) || crowd < 0 || crowd > 100)
    throw Error("Invalid market price");
  return {
    title: String(market.question).slice(0, 160),
    description: String(market.description || event.description || "").slice(
      0,
      3000,
    ),
    sourceId: String(market.id),
    sourceUrl: parsed.href,
    crowd,
    deadline: market.endDate || event.endDate,
    volume: String(market.volume || 0),
    closed: !!market.closed,
  };
}

// Fixed provider origin and a numeric ID prevent user-controlled outbound URLs.
export async function polymarketReference(id: string) {
  if (!/^\d+$/.test(id)) throw Error("Invalid source market ID");
  const response = await fetch(
    `https://gamma-api.polymarket.com/markets/${id}`,
    {
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    },
  );
  if (!response.ok) throw Error(`Market provider returned ${response.status}`);
  const market = await response.json();
  if (String(market.id) !== id || typeof market.closed !== "boolean")
    throw Error("Source market identity is invalid");
  const outcomes = JSON.parse(market.outcomes || "[]");
  const prices = JSON.parse(market.outcomePrices || "[]");
  if (
    !Array.isArray(outcomes) ||
    outcomes.length !== 2 ||
    !Array.isArray(prices)
  )
    throw Error("Source market must remain binary");
  const yes = outcomes.findIndex(
    (v: unknown) => typeof v === "string" && v.toLowerCase() === "yes",
  );
  const no = outcomes.findIndex(
    (v: unknown) => typeof v === "string" && v.toLowerCase() === "no",
  );
  const price = Number(prices[yes]);
  if (
    yes < 0 ||
    no < 0 ||
    prices[yes] === null ||
    prices[yes] === "" ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 1
  )
    throw Error("Invalid source probability");
  return {
    crowd: price * 100,
    referenceClosed: market.closed || market.archived === true,
    crowdAt: new Date().toISOString(),
  };
}
