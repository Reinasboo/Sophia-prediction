"use client";
import type { PrepareTransactionInput } from "./transaction-builder";
import type { TransactionIntent } from "./transaction-types";
import { formatUsdc } from "./usdc";
import { confirmDialog } from "./host";
type View = Omit<
  TransactionIntent,
  | "sealedSignedTransaction"
  | "sealedAction"
  | "unsignedTransaction"
  | "messageHash"
  | "requestHash"
> & { unsignedTransaction?: string };
async function command(data: unknown): Promise<View> {
  const r = await fetch("/api/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(25000),
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error || "Transaction service unavailable");
  return j.transaction;
}
export async function executeWalletTransaction(
  input: Omit<PrepareTransactionInput, "idempotencyKey">,
  sign: (unsigned: string) => Promise<string>,
  onSubmitted?: (intent: View) => void,
  ownerWallet = "connected",
) {
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  )
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
  const key = `sophia:transaction:${ownerWallet}:${digest}`;
  let entry: { key: string; id?: string; signed?: string } = JSON.parse(
    localStorage.getItem(key) || "null",
  ) || { key: crypto.randomUUID() };
  localStorage.setItem(key, JSON.stringify(entry));
  let intent = await command({
    action: "prepare",
    data: { ...input, idempotencyKey: entry.key },
  });
  if (
    ["CANCELLED", "FAILED"].includes(intent.status) ||
    (intent.status === "EXPIRED" && !intent.signature)
  ) {
    entry = { key: crypto.randomUUID() };
    localStorage.setItem(key, JSON.stringify(entry));
    intent = await command({
      action: "prepare",
      data: { ...input, idempotencyKey: entry.key },
    });
  }
  entry = { ...entry, id: intent.id };
  localStorage.setItem(key, JSON.stringify(entry));
  if (intent.status === "PREPARED") {
    const s = intent.summary;
    if (!intent.unsignedTransaction)
      throw Error(
        "The prepared transaction is unavailable. Check Transactions.",
      );
    if (!entry.signed) {
      if (
        !(await confirmDialog({
          title: "Review this devnet transaction",
          body: `${s.label}\nAmount: ${formatUsdc(s.amountAtomic)}${input.kind.startsWith("sell-") ? " in outcome-token units" : ""}\nPool: ${s.recipient}\nWallet and fee payer: ${s.feePayer}\nEstimated network fee: ${s.estimatedFeeLamports} lamports, plus devnet SOL rent if new token accounts are needed\nMinimum output: ${s.minimumOutputAtomic ? `${Number(s.minimumOutputAtomic) / 1e6} tokens or USDC` : "not a swap"}\nSimulation: successful (${s.simulationUnits} compute units)\n\nTest USDC has no real value.`,
          confirmLabel: "Continue to wallet",
        }))
      ) {
        await command({ action: "cancel", id: intent.id });
        localStorage.removeItem(key);
        throw Error("Transaction cancelled before signing");
      }
      try {
        entry.signed = await sign(intent.unsignedTransaction);
      } catch (error) {
        // A rejected or altered message was never submitted. Retire this
        // unsigned intent so a retry gets a fresh prepared transaction.
        try {
          await command({ action: "cancel", id: intent.id });
        } catch {
          // Local recovery still needs a new idempotency key if cancellation
          // cannot reach the server.
        }
        localStorage.removeItem(key);
        throw error;
      }
      // Keep the exact approved bytes before the request that can broadcast them.
      localStorage.setItem(key, JSON.stringify(entry));
    }
    intent = await command({
      action: "submit",
      id: intent.id,
      signedTransaction: entry.signed,
    });
  } else if (["SIGNED", "SUBMITTED", "CONFIRMED"].includes(intent.status))
    intent = await command({ action: "reconcile", id: intent.id });
  onSubmitted?.(intent);
  for (
    let attempt = 0;
    attempt < 12 &&
    ["SIGNED", "SUBMITTED", "CONFIRMED"].includes(intent.status) &&
    !intent.error;
    attempt++
  ) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    intent = await command({ action: "reconcile", id: intent.id });
  }
  if (intent.status !== "APPLIED") {
    if (
      ["CANCELLED", "FAILED"].includes(intent.status) ||
      (intent.status === "EXPIRED" && !intent.signature)
    )
      localStorage.removeItem(key);
    throw Error(
      intent.error ||
        `Your transaction is ${intent.status.toLowerCase()}. Open Transactions to check or resume it. No replacement payment was sent.`,
    );
  }
  localStorage.removeItem(key);
  return {
    signature: intent.signature!,
    vaultPda: intent.vaultAddress,
    marketPda: intent.marketAddress,
    cluster: "devnet",
    verified: true,
    wallet: intent.wallet,
    explorer: `https://explorer.solana.com/tx/${intent.signature}?cluster=devnet`,
  };
}
