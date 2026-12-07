import { timingSafeEqual, createHash } from "node:crypto";

/**
 * Helius on Solana devnet, server-side only. The API key never reaches the browser.
 *
 * - RPC: when HELIUS_API_KEY is set, the server reads and simulates through Helius instead
 *   of the rate-limited public devnet endpoint (SOLANA_RPC_URL still wins if set).
 * - Enhanced transactions: a pool's recent on-chain activity, parsed by Helius, shown on the
 *   market page as verifiable evidence.
 * - Webhooks: Helius notifies Sophia when a transaction touches the PREDICT program, so bet
 *   cards and pool state refresh without anyone reloading.
 */
export const heliusKey = () => process.env.HELIUS_API_KEY?.trim() || "";

export function heliusRpcUrl() {
  const key = heliusKey();
  return key ? `https://devnet.helius-rpc.com/?api-key=${encodeURIComponent(key)}` : "";
}

export function rpcUrl() {
  return (
    process.env.SOLANA_RPC_URL ||
    heliusRpcUrl() ||
    "https://api.devnet.solana.com"
  );
}

export type PoolActivity = {
  signature: string;
  timestamp: number;
  type: string;
  description: string;
  feePayer: string;
  usdcMoved?: number;
  failed: boolean;
};

type EnhancedTransaction = {
  signature: string;
  timestamp: number;
  type?: string;
  description?: string;
  feePayer: string;
  transactionError?: unknown;
  tokenTransfers?: { mint: string; tokenAmount: number }[];
};

/** Most recent transactions touching an address, parsed by Helius. Empty when Helius is off. */
export async function addressActivity(
  address: string,
  mint: string,
  limit = 12,
  fetcher: typeof fetch = fetch,
): Promise<PoolActivity[]> {
  const key = heliusKey();
  if (!key || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return [];
  const url = `https://api-devnet.helius.xyz/v0/addresses/${address}/transactions?api-key=${encodeURIComponent(key)}&limit=${limit}`;
  const response = await fetcher(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!response.ok) throw Error(`Helius returned ${response.status}`);
  const rows = (await response.json()) as EnhancedTransaction[];
  return rows.map((tx) => {
    const moved = (tx.tokenTransfers || [])
      .filter((t) => t.mint === mint)
      .reduce((sum, t) => Math.max(sum, Math.abs(t.tokenAmount)), 0);
    return {
      signature: tx.signature,
      timestamp: tx.timestamp,
      type: tx.type || "UNKNOWN",
      description: tx.description || "",
      feePayer: tx.feePayer,
      usdcMoved: moved || undefined,
      failed: !!tx.transactionError,
    };
  });
}

/** Helius sends the configured authHeader verbatim; compare in constant time. */
export function verifyHeliusWebhook(header: string | null) {
  const secret = process.env.HELIUS_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(secret), digest(header));
}

/** Every account referenced by a webhook payload (raw or enhanced format). */
export function webhookAccounts(payload: unknown): Set<string> {
  const found = new Set<string>();
  const visit = (value: unknown, depth: number) => {
    if (depth > 8 || value === null) return;
    if (typeof value === "string") {
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) found.add(value);
      return;
    }
    if (Array.isArray(value)) value.forEach((v) => visit(v, depth + 1));
    else if (typeof value === "object")
      for (const v of Object.values(value as Record<string, unknown>))
        visit(v, depth + 1);
  };
  visit(payload, 0);
  return found;
}
