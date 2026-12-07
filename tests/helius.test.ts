import { test } from "node:test";
import assert from "node:assert/strict";
const helius = await import("../lib/helius");

const VAULT = "7v7gNJhjAmHi1fwzG3MzsiCWemxsvMTWRqBaMU87CuPV";
const MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ";

test("RPC prefers an explicit URL, then Helius, then public devnet", () => {
  const saved = { rpc: process.env.SOLANA_RPC_URL, key: process.env.HELIUS_API_KEY };
  delete process.env.SOLANA_RPC_URL;
  delete process.env.HELIUS_API_KEY;
  assert.equal(helius.rpcUrl(), "https://api.devnet.solana.com");
  process.env.HELIUS_API_KEY = "abc";
  assert.equal(helius.rpcUrl(), "https://devnet.helius-rpc.com/?api-key=abc");
  process.env.SOLANA_RPC_URL = "https://rpc.example";
  assert.equal(helius.rpcUrl(), "https://rpc.example");
  if (saved.rpc) process.env.SOLANA_RPC_URL = saved.rpc;
  else delete process.env.SOLANA_RPC_URL;
  if (saved.key) process.env.HELIUS_API_KEY = saved.key;
  else delete process.env.HELIUS_API_KEY;
});

test("webhooks require the shared secret and expose every referenced account", () => {
  process.env.HELIUS_WEBHOOK_SECRET = "shared-secret";
  assert.equal(helius.verifyHeliusWebhook("shared-secret"), true);
  assert.equal(helius.verifyHeliusWebhook("wrong"), false);
  assert.equal(helius.verifyHeliusWebhook(null), false);
  const accounts = helius.webhookAccounts([
    { transaction: { message: { accountKeys: [VAULT, "not-a-key"] } } },
  ]);
  assert.equal(accounts.has(VAULT), true);
  assert.equal(accounts.has("not-a-key"), false);
});

test("pool activity is parsed from Helius enhanced transactions", async () => {
  process.env.HELIUS_API_KEY = "test-key";
  let requested = "";
  const fake = (async (url: string) => {
    requested = url;
    return new Response(
      JSON.stringify([
        {
          signature: "sig1",
          timestamp: 1796392033,
          type: "UNKNOWN",
          feePayer: VAULT,
          tokenTransfers: [{ mint: MINT, tokenAmount: 25 }, { mint: "other", tokenAmount: 99 }],
        },
        { signature: "sig2", timestamp: 1796392000, feePayer: VAULT, transactionError: { x: 1 } },
      ]),
    );
  }) as typeof fetch;
  const rows = await helius.addressActivity(VAULT, MINT, 5, fake);
  assert.match(requested, /api-devnet\.helius\.xyz\/v0\/addresses\/7v7g.+limit=5/);
  assert.equal(rows[0].usdcMoved, 25);
  assert.equal(rows[1].failed, true);
  delete process.env.HELIUS_API_KEY;
  assert.deepEqual(await helius.addressActivity(VAULT, MINT, 5, fake), []);
});
