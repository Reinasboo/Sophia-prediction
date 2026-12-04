"use client";
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import {
  Connection,
  PublicKey,
  Transaction,
  VersionedTransaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import { PmAmmClient } from "@pm-amm/sdk";
const PROGRAM = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
let selected: { wallet: Wallet; account: WalletAccount } | undefined;
type Connect = {
  connect: () => Promise<{ accounts: readonly WalletAccount[] }>;
};
type SignMessage = {
  signMessage: (
    ...inputs: { account: WalletAccount; message: Uint8Array }[]
  ) => Promise<{ signature: Uint8Array }[]>;
};
type SignTransaction = {
  signTransaction: (
    ...inputs: {
      account: WalletAccount;
      transaction: Uint8Array;
      chain: "solana:devnet";
    }[]
  ) => Promise<{ signedTransaction: Uint8Array }[]>;
};
async function api(data: unknown) {
  const r = await fetch("/api/wallet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error);
  return j;
}
export function discoverWallets() {
  return getWallets()
    .get()
    .filter(
      (w) =>
        "standard:connect" in w.features &&
        "solana:signMessage" in w.features &&
        "solana:signTransaction" in w.features,
    )
    .map((wallet) => ({
      name: wallet.name,
      icon: wallet.icon,
      connect: async () => {
        const result = await (
          wallet.features["standard:connect"] as Connect
        ).connect();
        const account = result.accounts.find((a) =>
          a.chains.includes("solana:devnet"),
        );
        if (!account)
          throw Error("Switch your wallet to Solana devnet and reconnect");
        const { message, token } = await api({
          action: "challenge",
          address: account.address,
        });
        const signatures = await (
          wallet.features["solana:signMessage"] as SignMessage
        ).signMessage({ account, message: new TextEncoder().encode(message) });
        await api({
          action: "verify",
          token,
          address: account.address,
          signature: Array.from(signatures[0].signature),
        });
        selected = { wallet, account };
        return wallet.name;
      },
    }));
}
export async function disconnectWallet() {
  if (selected) {
    const feature = selected.wallet.features["standard:disconnect"] as
      { disconnect: () => Promise<void> } | undefined;
    if (feature) await feature.disconnect();
    selected = undefined;
  }
}
async function signingClient(label: string, program = PROGRAM) {
  if (!selected) throw Error("Connect and verify your devnet wallet first");
  const { wallet, account } = selected;
  const connection = new Connection(
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com",
    "confirmed",
  );
  if (
    (await connection.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    throw Error("The RPC is not Solana devnet. Signing is disabled.");
  async function sign<T extends Transaction | VersionedTransaction>(
    tx: T,
  ): Promise<T> {
    const versioned = tx instanceof VersionedTransaction;
    const simulation = versioned
      ? await connection.simulateTransaction(tx)
      : await connection.simulateTransaction(tx);
    if (simulation.value.err)
      throw Error(
        `Simulation failed: ${JSON.stringify(simulation.value.err)}. No signature requested.`,
      );
    const payer = versioned
      ? account.address
      : tx.feePayer?.toBase58() || account.address;
    const fee = versioned
      ? await connection.getFeeForMessage(tx.message)
      : await connection.getFeeForMessage(tx.compileMessage());
    if (
      !window.confirm(
        `Review Solana DEVNET transaction\n\n${label}\nProgram: ${program.toBase58()}\nCollateral: mock USDC (no real value)\nWallet / fee payer: ${payer}\nEstimated network fee: ${fee.value === null ? "unavailable" : `${fee.value} lamports`}\nSimulation: successful (${simulation.value.unitsConsumed || 0} compute units)\n\nContinue to your wallet for explicit signing approval?`,
      )
    )
      throw Error("Transaction cancelled before wallet signing");
    const serialized = versioned
      ? tx.serialize()
      : tx.serialize({ requireAllSignatures: false, verifySignatures: false });
    const out = await (
      wallet.features["solana:signTransaction"] as SignTransaction
    ).signTransaction({
      account,
      transaction: serialized,
      chain: "solana:devnet",
    });
    return (
      versioned
        ? VersionedTransaction.deserialize(out[0].signedTransaction)
        : Transaction.from(out[0].signedTransaction)
    ) as T;
  }
  const adapter = {
    publicKey: new PublicKey(account.address),
    signTransaction: sign,
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(
      transactions: T[],
    ) => {
      const out: T[] = [];
      for (const tx of transactions) out.push(await sign(tx));
      return out;
    },
  };
  const provider = new AnchorProvider(connection, adapter, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
  return {
    client: PmAmmClient.fromProvider(provider, PROGRAM, MINT),
    connection,
    account,
  };
}
export async function protocolAction(
  kind: string,
  address: string,
  _vaultConfig?: {
    name: string;
    commitDurationSecs: number;
    marketDurationSecs: number;
  },
  amount = "1",
  onSubmitted?: (result: {
    signature: string;
    vaultPda?: string;
    marketPda?: string;
  }) => void,
  expectedWallet?: string,
  context?: {
    arenaId: string;
    layer?: "event" | "sophia";
    prediction?: Record<string, unknown>;
    resolution?: { url: string; reason: string };
    strategy?: { id: string; legId: string; attempt: number };
  },
) {
  if (!selected) throw Error("Connect and verify your devnet wallet first");
  if (expectedWallet && selected.account.address !== expectedWallet)
    throw Error("Reconnect the wallet verified on your Sophia profile first");
  if (!context) {
    const state = await fetch("/api/state").then((r) => r.json());
    const arena = state.arenas?.find(
      (a: { vaultAddress?: string; marketAddress?: string }) =>
        a.vaultAddress === address || a.marketAddress === address,
    );
    if (!arena) throw Error("Open a USDC arena to prepare this transaction");
    context = { arenaId: arena.id, layer: "event" };
  }
  const feature = selected.wallet.features[
    "solana:signTransaction"
  ] as SignTransaction & {
    supportedTransactionVersions?: readonly ("legacy" | 0)[];
  };
  if (
    feature.supportedTransactionVersions &&
    !feature.supportedTransactionVersions.includes(0)
  )
    throw Error("Your wallet needs Solana v0 transaction support");
  const { executeWalletTransaction } = await import("./transaction-client");
  const { TRANSACTION_KINDS } = await import("./transaction-types");
  if (!TRANSACTION_KINDS.includes(kind as (typeof TRANSACTION_KINDS)[number]))
    throw Error("Unsupported transaction action");
  const active = selected;
  return executeWalletTransaction(
    {
      kind: kind as (typeof TRANSACTION_KINDS)[number],
      arenaId: context.arenaId,
      layer: context.layer || "event",
      amount,
      prediction: context.prediction,
      resolution: context.resolution,
      strategy: context.strategy,
    },
    async (unsigned) => {
      const transaction = new Uint8Array(Buffer.from(unsigned, "base64"));
      const signed = await feature.signTransaction({
        account: active.account,
        transaction,
        chain: "solana:devnet",
      });
      const tx = VersionedTransaction.deserialize(signed[0].signedTransaction);
      const before = VersionedTransaction.deserialize(transaction);
      if (
        !Buffer.from(tx.message.serialize()).equals(
          Buffer.from(before.message.serialize()),
        )
      )
        throw Error("The wallet changed the prepared transaction");
      return Buffer.from(signed[0].signedTransaction).toString("base64");
    },
    (intent) => {
      if (intent.signature)
        onSubmitted?.({
          signature: intent.signature,
          vaultPda: intent.vaultAddress,
          marketPda: intent.marketAddress,
        });
    },
    active.account.address,
  );
}

export async function anchorPrediction(commitment: string) {
  if (!/^[a-f0-9]{64}$/.test(commitment))
    throw Error("Invalid commitment hash");
  const program = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
  const { connection, client, account } = await signingClient(
    "Anchor SHA-256 prediction proof: " +
      commitment +
      "; no tokens transferred, network fee only.",
    program,
  );
  const signature = await client.sendIxs([
    new TransactionInstruction({
      programId: program,
      keys: [
        {
          pubkey: new PublicKey(account.address),
          isSigner: true,
          isWritable: false,
        },
      ],
      data: Buffer.from("sophia:" + commitment),
    }),
  ]);
  const status = await connection.getSignatureStatuses([signature], {
    searchTransactionHistory: true,
  });
  if (
    status.value[0]?.err ||
    !["confirmed", "finalized"].includes(
      status.value[0]?.confirmationStatus || "",
    )
  )
    throw Error("Proof transaction is not confirmed");
  return signature;
}
