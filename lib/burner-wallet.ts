"use client";
import { Keypair, VersionedTransaction } from "@solana/web3.js";
import nacl from "tweetnacl";

/**
 * Instant test wallet for Solana devnet: the fastest way to place a first bet, built for
 * people who arrive from a chat link with no wallet app set up.
 *
 * Boundaries:
 * - The key is generated in this browser and stored only in this browser. Sophia's server
 *   never receives it; only the public address and a one-time ownership signature are sent.
 * - Devnet only. It holds test USDC with no real value and refuses to sign anything else.
 * - Every transaction still passes Sophia's review dialog and the server's simulation and
 *   verification before it is submitted.
 * - Clearing this browser's storage loses the wallet and its test funds.
 */
const KEY = "sophia-devnet-test-wallet";
const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

type Stored = { secret: number[]; created: string };

function load(): Keypair | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Stored;
    return Keypair.fromSecretKey(Uint8Array.from(s.secret));
  } catch {
    return null;
  }
}

export function burnerAddress() {
  return load()?.publicKey.toBase58() || "";
}

/** The existing test wallet in this browser, or a new one. */
export function ensureBurner(): Keypair {
  const existing = load();
  if (existing) return existing;
  const k = Keypair.generate();
  localStorage.setItem(KEY, JSON.stringify({ secret: Array.from(k.secretKey), created: new Date().toISOString() } satisfies Stored));
  return k;
}

export function forgetBurner() {
  localStorage.removeItem(KEY);
}

/** Sign Sophia's one-time ownership challenge. */
export function burnerSignMessage(message: string) {
  const k = load();
  if (!k) throw Error("The test wallet is missing from this browser");
  return nacl.sign.detached(new TextEncoder().encode(message), k.secretKey);
}

/** Sign one prepared devnet transaction. The server has already simulated it. */
export async function burnerSignTransaction(unsignedBase64: string, rpcUrl: string) {
  const k = load();
  if (!k) throw Error("The test wallet is missing from this browser");
  const genesis = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getGenesisHash" }),
  })
    .then((r) => r.json())
    .then((j) => j.result as string)
    .catch(() => "");
  if (genesis !== DEVNET_GENESIS)
    throw Error("The test wallet only signs on Solana devnet. Nothing was signed.");
  const tx = VersionedTransaction.deserialize(Buffer.from(unsignedBase64, "base64"));
  const payer = tx.message.staticAccountKeys[0];
  if (!payer?.equals(k.publicKey))
    throw Error("This transaction is not for your test wallet. Nothing was signed.");
  tx.sign([k]);
  return Buffer.from(tx.serialize()).toString("base64");
}
