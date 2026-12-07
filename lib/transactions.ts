import { randomUUID, timingSafeEqual, createHash } from "node:crypto";
import { createRequire } from "node:module";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import nacl from "tweetnacl";
import { z } from "zod";
import { readState, mutate, hash, seal, unseal } from "./store";
import { connection } from "./integrations";
import {
  buildTransaction,
  prepareTransactionSchema,
} from "./transaction-builder";
import {
  publicIntent,
  type TransactionIntent,
  type TransactionStatus,
} from "./transaction-types";
import { verifyUsdcFunding } from "./usdc-funding";
import { act } from "./services";
import { syncChain, verifyEventResolution } from "./chain";
import { apiError } from "./api-error";
import { strategyKey } from "./desk-types";
import { validateWalletModifiedTransaction } from "./wallet-transaction-integrity";

const now = () => new Date().toISOString();
const signingTerminal = new Set<TransactionStatus>([
  "APPLIED",
  "FAILED",
  "EXPIRED",
  "CANCELLED",
]);
async function ownedIntent(userId: string, id: string) {
  const intent = (await readState()).transactionIntents?.find(
    (i) => i.id === id && i.userId === userId,
  );
  if (!intent) throw Error("Transaction not found");
  return intent;
}
export async function prepareTransaction(userId: string, raw: unknown) {
  const input = prepareTransactionSchema.parse(raw);
  if (input.strategy)
    input.idempotencyKey = strategyKey(
      input.strategy.id,
      input.strategy.legId,
      input.strategy.attempt,
    );
  const requestHash = hash(JSON.stringify(input));
  const existing = (await readState()).transactionIntents?.find(
    (i) => i.userId === userId && i.idempotencyKey === input.idempotencyKey,
  );
  if (existing) {
    if (existing.requestHash !== requestHash)
      throw Error(
        "This idempotency key belongs to a different transaction request",
      );
    return {
      ...publicIntent(existing),
      unsignedTransaction:
        existing.status === "PREPARED"
          ? existing.unsignedTransaction
          : undefined,
    };
  }
  const built = await buildTransaction(userId, input);
  const intent: TransactionIntent = {
    ...built,
    id: randomUUID(),
    created: now(),
    updated: now(),
    requestHash,
  };
  return mutate((s) => {
    s.transactionIntents ??= [];
    const raced = s.transactionIntents.find(
      (i) => i.userId === userId && i.idempotencyKey === input.idempotencyKey,
    );
    if (raced) {
      if (raced.requestHash !== requestHash)
        throw Error("This idempotency key belongs to a different request");
      return {
        ...publicIntent(raced),
        unsignedTransaction:
          raced.status === "PREPARED" ? raced.unsignedTransaction : undefined,
      };
    }
    if (
      s.transactionIntents.filter(
        (i) => i.userId === userId && !signingTerminal.has(i.status),
      ).length >= 25
    )
      throw Error(
        "Resolve or cancel an earlier transaction before preparing another",
      );
    if (
      (input.kind.startsWith("commit-") || input.kind === "create-vault") &&
      s.transactionIntents.some(
        (i) =>
          i.userId === userId &&
          i.arenaId === input.arenaId &&
          i.layer === input.layer &&
          !signingTerminal.has(i.status) &&
          (input.kind === "create-vault"
            ? i.kind === "create-vault"
            : i.kind.startsWith("commit-")),
      )
    )
      throw Error(
        "A request for this prediction or pool is already pending. Open Transactions to resume or cancel it before preparing a replacement.",
      );
    s.transactionIntents.push(intent);
    return {
      ...publicIntent(intent),
      unsignedTransaction: intent.unsignedTransaction,
    };
  });
}
export function verifySignedTransaction(
  intent: TransactionIntent,
  wire: string,
) {
  if (!/^[a-zA-Z0-9+/]+={0,2}$/.test(wire) || wire.length > 5000)
    throw Error("Invalid signed transaction encoding");
  const tx = VersionedTransaction.deserialize(Buffer.from(wire, "base64"));
  if (
    tx.version !== 0 ||
    tx.message.header.numRequiredSignatures !== 1 ||
    tx.signatures.length !== 1 ||
    !tx.message.staticAccountKeys[0].equals(new PublicKey(intent.wallet))
  )
    throw Error(
      "The verified wallet must be this transaction’s only signer and fee payer",
    );
  const prepared = VersionedTransaction.deserialize(
    Buffer.from(intent.unsignedTransaction, "base64"),
  );
  const preparedMessage = Buffer.from(prepared.message.serialize());
  const preparedHash = createHash("sha256")
    .update(preparedMessage.toString("base64"))
    .digest("hex");
  if (
    preparedHash.length !== intent.messageHash.length ||
    !timingSafeEqual(Buffer.from(preparedHash), Buffer.from(intent.messageHash))
  )
    throw Error("Prepared transaction integrity check failed");
  const integrity = validateWalletModifiedTransaction(prepared, tx);
  if (!integrity.ok)
    throw Error(
      `Signed transaction differs from the prepared transaction. ${integrity.reason || "Unsupported wallet modification."}`,
    );
  const message = Buffer.from(tx.message.serialize());
  if (
    tx.message.recentBlockhash !== intent.blockhash
  )
    throw Error("Signed transaction differs from the prepared transaction");
  if (
    !nacl.sign.detached.verify(
      message,
      tx.signatures[0],
      new PublicKey(intent.wallet).toBytes(),
    )
  )
    throw Error("The transaction’s wallet signature is invalid");
  const { utils } = createRequire(import.meta.url)(
    "@anchor-lang/core",
  ) as typeof import("@anchor-lang/core");
  return { tx, signature: utils.bytes.bs58.encode(tx.signatures[0]) };
}
export async function submitTransaction(
  userId: string,
  id: string,
  signedTransaction?: string,
) {
  let intent = await ownedIntent(userId, id);
  if (intent.status === "APPLIED") return publicIntent(intent);
  if (["FAILED", "CANCELLED"].includes(intent.status))
    throw Error("This transaction cannot be submitted again");
  const wire =
    signedTransaction ||
    (intent.sealedSignedTransaction
      ? unseal<string>(intent.sealedSignedTransaction)
      : undefined);
  if (!wire) throw Error("A wallet-signed transaction is required");
  const signed = verifySignedTransaction(intent, wire);
  const rpc = connection();
  if (
    (await rpc.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("Transactions require Solana devnet");
  const finalSimulation = await rpc.simulateTransaction(signed.tx, {
    sigVerify: true,
    replaceRecentBlockhash: false,
    commitment: "confirmed",
  });
  if (finalSimulation.value.err) {
    const error = `Wallet-approved transaction failed final simulation; it was not sent: ${JSON.stringify(finalSimulation.value.err)}`;
    await mutate((s) => {
      const current = s.transactionIntents!.find(
        (i) => i.id === id && i.userId === userId,
      );
      if (current && current.status === "PREPARED") {
        current.status = "FAILED";
        current.error = error;
        current.updated = now();
      }
    });
    throw Error(error);
  }
  await mutate((s) => {
    const current = s.transactionIntents!.find(
      (i) => i.id === id && i.userId === userId,
    )!;
    if (current.status === "CANCELLED" || current.status === "FAILED")
      throw Error("This transaction cannot be submitted again");
    if (current.signature && current.signature !== signed.signature)
      throw Error("A different signature is already bound to this intent");
    if (
      s.transactionIntents!.some(
        (i) => i.id !== id && i.signature === signed.signature,
      )
    )
      throw Error("This signature is already bound to another transaction");
    current.signature = signed.signature;
    current.sealedSignedTransaction ??= seal(wire);
    if (current.status === "PREPARED" || current.status === "EXPIRED")
      current.status = "SIGNED";
    current.updated = now();
  });
  intent = await ownedIntent(userId, id);
  const status = await rpc.getSignatureStatuses([signed.signature], {
    searchTransactionHistory: true,
  });
  if (
    !status.value[0] &&
    (await rpc.getBlockHeight("finalized")) <= intent.lastValidBlockHeight
  ) {
    try {
      const broadcast = await rpc.sendRawTransaction(
        Buffer.from(wire, "base64"),
        {
          skipPreflight: false,
          maxRetries: 2,
          preflightCommitment: "confirmed",
        },
      );
      if (broadcast !== signed.signature)
        throw Error("The RPC returned a different transaction signature");
      await mutate((s) => {
        const i = s.transactionIntents!.find((i) => i.id === id)!;
        if (i.status === "SIGNED") i.status = "SUBMITTED";
        i.updated = now();
      });
    } catch {
      // A response can be lost after broadcast. Retain the signed bytes and reconcile; never replace this payment.
      await mutate((s) => {
        const i = s.transactionIntents!.find((i) => i.id === id)!;
        i.error =
          "Broadcast was not confirmed. Check status or resend this exact signed transaction.";
        i.updated = now();
      });
    }
  }
  return reconcileTransaction(userId, id);
}
export async function reconcileTransaction(userId: string, id: string) {
  const intent = await ownedIntent(userId, id);
  if (
    intent.status === "APPLIED" ||
    intent.status === "CANCELLED" ||
    intent.status === "FAILED"
  )
    return publicIntent(intent);
  const rpc = connection();
  if (
    (await rpc.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("Transactions require Solana devnet");
  const observed = intent.signature
    ? (
        await rpc.getSignatureStatuses([intent.signature], {
          searchTransactionHistory: true,
        })
      ).value[0]
    : null;
  if (observed?.err) {
    await mutate((s) => {
      const i = s.transactionIntents!.find((i) => i.id === id)!;
      i.status = "FAILED";
      i.error =
        "The Solana transaction failed. No prediction or payout was recorded.";
      i.slot = observed.slot;
      i.updated = now();
    });
  } else if (
    observed &&
    ["confirmed", "finalized"].includes(observed.confirmationStatus || "")
  ) {
    await mutate((s) => {
      const i = s.transactionIntents!.find((i) => i.id === id)!;
      if (i.status !== "APPLIED") {
        i.status = "CONFIRMED";
        i.slot = observed.slot;
        i.error = undefined;
        i.updated = now();
      }
    });
    try {
      await applyConfirmedTransaction(userId, id);
    } catch (error) {
      await mutate((s) => {
        const i = s.transactionIntents!.find((i) => i.id === id)!;
        if (i.status !== "APPLIED")
          i.error = `Confirmed on Solana. Saving still needs a retry: ${apiError(error)}`;
        i.updated = now();
      });
    }
  } else if (
    !observed &&
    (await rpc.getBlockHeight("finalized")) > intent.lastValidBlockHeight
  ) {
    await mutate((s) => {
      const i = s.transactionIntents!.find((i) => i.id === id)!;
      if (i.status !== "CONFIRMED" && i.status !== "APPLIED") {
        i.status = "EXPIRED";
        i.error = i.signature
          ? "No confirmation was found before blockhash expiry. Check status again before preparing a replacement."
          : "The unsigned transaction expired. Prepare a new transaction when ready.";
        i.updated = now();
      }
    });
  }
  return publicIntent(await ownedIntent(userId, id));
}
async function applyConfirmedTransaction(userId: string, id: string) {
  const intent = await ownedIntent(userId, id);
  if (intent.status === "APPLIED") return;
  if (intent.status !== "CONFIRMED" || !intent.signature)
    throw Error("A confirmed transaction is required");
  let result: unknown;
  if (intent.sealedAction) {
    const action = unseal<{
      action: "predict" | "sophia" | "resolve";
      data: Record<string, unknown>;
    }>(intent.sealedAction);
    const data: Record<string, unknown> = {
      ...action.data,
      signature: intent.signature,
    };
    if (action.action === "resolve")
      await verifyEventResolution(userId, intent.arenaId, String(data.side));
    else await verifyUsdcFunding(userId, data, intent.layer);
    // Existing originals and resolutions are immutable. A retry must retain the first result.
    const current = (await readState()).arenas.find(
      (a) => a.id === intent.arenaId,
    );
    if (action.action === "resolve" && current?.resolution?.side === data.side)
      result = current;
    else result = await act(userId, action.action, data);
  } else
    result = await syncChain(
      userId,
      intent.arenaId,
      intent.vaultAddress!,
      intent.signature,
      intent.kind === "create-vault",
      intent.layer,
    );
  await mutate((s) => {
    const i = s.transactionIntents!.find((i) => i.id === id)!;
    i.status = "APPLIED";
    i.appliedResult =
      typeof result === "object" && result && "id" in result
        ? { id: result.id }
        : { saved: true };
    i.error = undefined;
    i.updated = now();
    // Retain the signed transaction for failed/unknown recovery only. The confirmed signature remains the audit record.
    i.sealedSignedTransaction = undefined;
  });
}
export async function cancelTransaction(userId: string, id: string) {
  await mutate((s) => {
    const i = s.transactionIntents?.find(
      (i) => i.id === id && i.userId === userId,
    );
    if (!i) throw Error("Transaction not found");
    if (i.signature || i.status !== "PREPARED")
      throw Error(
        "A signed transaction cannot be cancelled. Reconcile its on-chain status.",
      );
    i.status = "CANCELLED";
    i.updated = now();
  });
  return publicIntent(await ownedIntent(userId, id));
}
export async function listTransactions(userId: string) {
  return (
    (await readState()).transactionIntents
      ?.filter((i) => i.userId === userId)
      .slice(-100)
      .reverse()
      .map(publicIntent) || []
  );
}
export async function getTransaction(userId: string, id: string) {
  return publicIntent(await ownedIntent(userId, id));
}
export async function reconcileArenaTransactions(
  userId: string,
  arenaId: string,
  layer: "event" | "sophia",
) {
  const state = await readState();
  const arena = state.arenas.find((a) => a.id === arenaId);
  if (!arena?.members.includes(userId) || arena.sample)
    throw Error("Join this market first");
  const pending = (state.transactionIntents || []).filter(
    (i) =>
      i.arenaId === arenaId &&
      i.layer === layer &&
      i.kind.startsWith("commit-") &&
      ["PREPARED", "SIGNED", "SUBMITTED", "CONFIRMED", "EXPIRED"].includes(
        i.status,
      ),
  );
  // Internal reconciliation can finish another member's confirmed save, but never broadcasts or exposes their record.
  for (const intent of pending.slice(0, 12))
    await reconcileTransaction(intent.userId, intent.id);
}
export const transactionCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare"), data: prepareTransactionSchema }),
  z.object({
    action: z.literal("submit"),
    id: z.string().uuid(),
    signedTransaction: z.string().min(1).max(5000).optional(),
  }),
  z.object({ action: z.literal("reconcile"), id: z.string().uuid() }),
  z.object({ action: z.literal("cancel"), id: z.string().uuid() }),
]);
export async function transactionCommand(userId: string, raw: unknown) {
  const command = transactionCommandSchema.parse(raw);
  if (command.action === "prepare")
    return prepareTransaction(userId, command.data);
  if (command.action === "submit")
    return submitTransaction(userId, command.id, command.signedTransaction);
  if (command.action === "reconcile")
    return reconcileTransaction(userId, command.id);
  return cancelTransaction(userId, command.id);
}
