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
import {
  MAX_WALLET_PRIORITY_FEE_LAMPORTS,
  validateWalletModifiedTransaction,
} from "./wallet-transaction-integrity";
import { confirmDialog, currentHost, isHandheld } from "./host";
import {
  connectRelayWallet,
  forgetRelay,
  signWithRelay,
  storedRelay,
  PROVIDER_NAMES,
  type RelayProvider,
  type RelaySession,
} from "./wallet-relay-client";
const PROGRAM = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
let selected: { wallet: Wallet; account: WalletAccount } | undefined;
/** A mobile wallet connected through the deeplink relay (Telegram, Discord, phones). */
let relayed: RelaySession | undefined;
/** The instant devnet test wallet held in this browser. */
let burner: { address: string } | undefined;
const RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
const relayIcon = (fill: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><rect width="28" height="28" rx="7" fill="${fill}"/><rect x="7" y="9" width="14" height="11" rx="2.5" fill="none" stroke="#111113" stroke-width="1.6"/><path d="M16 14.5h5" stroke="#111113" stroke-width="1.6"/><circle cx="17" cy="14.5" r="1" fill="#111113"/></svg>`)}`;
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
type V0MessageShape = {
  recentBlockhash: string;
  header: {
    numRequiredSignatures: number;
    numReadonlySignedAccounts: number;
    numReadonlyUnsignedAccounts: number;
  };
  staticAccountKeys: PublicKey[];
  compiledInstructions: {
    programIdIndex: number;
    accountKeyIndexes: Uint8Array;
    data: Uint8Array;
  }[];
  addressTableLookups: {
    accountKey: PublicKey;
    writableIndexes: Uint8Array;
    readonlyIndexes: Uint8Array;
  }[];
};
function changedMessageFields(
  original: VersionedTransaction,
  returned: VersionedTransaction,
) {
  if (original.version !== 0 || returned.version !== 0)
    return ["transaction version"];
  const before = original.message as unknown as V0MessageShape;
  const after = returned.message as unknown as V0MessageShape;
  const changed: string[] = [];
  const describeInstructions = (message: V0MessageShape) =>
    message.compiledInstructions.map((instruction) => {
      const programId =
        message.staticAccountKeys[instruction.programIdIndex]?.toBase58() ||
        "unknown program";
      if (programId !== "ComputeBudget111111111111111111111111111111")
        return programId;
      const names: Record<number, string> = {
        0: "request-units",
        1: "heap-frame",
        2: "compute-unit-limit",
        3: "compute-unit-price",
        4: "loaded-account-data-limit",
      };
      return `ComputeBudget/${names[instruction.data[0]] || "unknown"}`;
    });
  if (before.recentBlockhash !== after.recentBlockhash)
    changed.push("recent blockhash");
  if (
    before.header.numRequiredSignatures !==
      after.header.numRequiredSignatures ||
    before.header.numReadonlySignedAccounts !==
      after.header.numReadonlySignedAccounts ||
    before.header.numReadonlyUnsignedAccounts !==
      after.header.numReadonlyUnsignedAccounts
  )
    changed.push("signer permissions");
  const beforeKeys = before.staticAccountKeys.map((key) => key.toBase58());
  const afterKeys = after.staticAccountKeys.map((key) => key.toBase58());
  if (JSON.stringify(beforeKeys) !== JSON.stringify(afterKeys))
    changed.push("account list or order");
  if (before.compiledInstructions.length !== after.compiledInstructions.length)
    changed.push(
      `instruction count ${before.compiledInstructions.length} → ${after.compiledInstructions.length}; prepared [${describeInstructions(before).join(", ")}], returned [${describeInstructions(after).join(", ")}]`,
    );
  else if (
    before.compiledInstructions.some((instruction, index) => {
      const next = after.compiledInstructions[index];
      return (
        instruction.programIdIndex !== next.programIdIndex ||
        Buffer.from(instruction.accountKeyIndexes).toString("hex") !==
          Buffer.from(next.accountKeyIndexes).toString("hex") ||
        Buffer.from(instruction.data).toString("hex") !==
          Buffer.from(next.data).toString("hex")
      );
    })
  )
    changed.push("instruction details");
  const lookups = (message: V0MessageShape) =>
    message.addressTableLookups.map((lookup) => ({
      account: lookup.accountKey.toBase58(),
      writable: Array.from(lookup.writableIndexes),
      readonly: Array.from(lookup.readonlyIndexes),
    }));
  if (JSON.stringify(lookups(before)) !== JSON.stringify(lookups(after)))
    changed.push("address lookup tables");
  return changed.length ? changed : ["message encoding"];
}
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
        relayed = undefined;
        forgetRelay();
        return wallet.name;
      },
    }));
}

/** Prove ownership of an address with a signature over Sophia's one-time challenge. */
async function verifyOwnership(
  address: string,
  sign: (message: string) => Promise<Uint8Array>,
) {
  const { message, token } = await api({ action: "challenge", address });
  const signature = await sign(message);
  await api({
    action: "verify",
    token,
    address,
    signature: Array.from(signature),
  });
}

export type WalletOption = {
  name: string;
  icon: string;
  /** Shown under the name: how this option connects. */
  detail: string;
  connect: () => Promise<string>;
};

/**
 * Every way to connect from this surface: wallets injected into the page, plus Phantom and
 * Solflare's mobile apps through the deeplink relay. In Telegram and Discord nothing is
 * injected, so the mobile apps are listed first.
 */
export function walletOptions(): WalletOption[] {
  const injected = discoverWallets().map((w) => ({
    ...w,
    detail: "Browser extension",
  }));
  const host = currentHost();
  const instant: WalletOption = {
    name: "Instant test wallet",
    icon: relayIcon("#a9c9b1"),
    detail: "Devnet only. Created in this browser and funded with test USDC",
    connect: async () => {
      const { ensureBurner, burnerSignMessage } =
        await import("./burner-wallet");
      const k = ensureBurner();
      const address = k.publicKey.toBase58();
      await verifyOwnership(address, async (message) =>
        burnerSignMessage(message),
      );
      burner = { address };
      selected = undefined;
      relayed = undefined;
      forgetRelay();
      return "Instant test wallet";
    },
  };
  const mobile = (["phantom", "solflare"] as RelayProvider[]).map(
    (provider) => ({
      name: `${PROVIDER_NAMES[provider]} app`,
      icon: relayIcon(provider === "phantom" ? "#ab9ff2" : "#fc9965"),
      detail:
        host === "browser" && !isHandheld()
          ? "Scan a code and approve on your phone"
          : `Opens ${PROVIDER_NAMES[provider]} to approve`,
      connect: async () => {
        const session = await connectRelayWallet(provider, verifyOwnership);
        relayed = session;
        selected = undefined;
        return `${PROVIDER_NAMES[provider]} app`;
      },
    }),
  );
  // People arriving from a chat or without a wallet extension see the instant option first.
  return host === "browser" && injected.length
    ? [...injected, ...mobile, instant]
    : [instant, ...mobile, ...injected];
}

/** Restore the instant test wallet when it is the one verified on this profile. */
export async function restoreBurnerWallet(expectedAddress?: string) {
  const { burnerAddress } = await import("./burner-wallet");
  const address = burnerAddress();
  if (address && (!expectedAddress || address === expectedAddress))
    burner = { address };
  return burner ? "Instant test wallet" : "";
}

/** Restore a relay connection made earlier in this tab (Mini Apps can reload). */
export function restoreRelayWallet(expectedAddress?: string) {
  const session = storedRelay();
  if (session && (!expectedAddress || session.address === expectedAddress))
    relayed = session;
  return relayed ? `${PROVIDER_NAMES[relayed.provider]} app` : "";
}
export async function disconnectWallet() {
  relayed = undefined;
  burner = undefined;
  forgetRelay();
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
      !(await confirmDialog({
        title: "Review this devnet transaction",
        body: `${label}\nProgram: ${program.toBase58()}\nCollateral: mock USDC (no real value)\nWallet and fee payer: ${payer}\nEstimated network fee: ${fee.value === null ? "unavailable" : `${fee.value} lamports`}\nSimulation: successful (${simulation.value.unitsConsumed || 0} compute units)`,
        confirmLabel: "Continue to wallet",
      }))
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
  if (!selected && !relayed && !burner) restoreRelayWallet(expectedWallet);
  if (!selected && !relayed && !burner)
    await restoreBurnerWallet(expectedWallet);
  if (!selected && !relayed && !burner)
    throw Error("Connect and verify your devnet wallet first");
  const address_ = selected
    ? selected.account.address
    : relayed
      ? relayed.address
      : burner!.address;
  if (expectedWallet && address_ !== expectedWallet)
    throw Error("Reconnect the wallet verified on your Sophia profile first");
  if (!context) {
    const state = await fetch("/api/state").then((r) => r.json());
    const arena = state.arenas?.find(
      (a: { vaultAddress?: string; marketAddress?: string }) =>
        a.vaultAddress === address || a.marketAddress === address,
    );
    if (!arena) throw Error("Open a USDC market to prepare this transaction");
    context = { arenaId: arena.id, layer: "event" };
  }
  const feature = selected?.wallet.features["solana:signTransaction"] as
    | (SignTransaction & {
        supportedTransactionVersions?: readonly ("legacy" | 0)[];
      })
    | undefined;
  if (
    feature?.supportedTransactionVersions &&
    !feature.supportedTransactionVersions.includes(0)
  )
    throw Error("Your wallet needs Solana v0 transaction support");
  const { executeWalletTransaction } = await import("./transaction-client");
  const { TRANSACTION_KINDS } = await import("./transaction-types");
  if (!TRANSACTION_KINDS.includes(kind as (typeof TRANSACTION_KINDS)[number]))
    throw Error("Unsupported transaction action");
  const active = selected,
    relay = relayed,
    instant = burner;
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
      const signedBytes = instant
        ? new Uint8Array(
            Buffer.from(
              await (
                await import("./burner-wallet")
              ).burnerSignTransaction(unsigned, RPC),
              "base64",
            ),
          )
        : relay
          ? new Uint8Array(
              Buffer.from(
                await signWithRelay(relay, unsigned, transactionLabel(kind)),
                "base64",
              ),
            )
          : (
              await feature!.signTransaction({
                account: active!.account,
                transaction,
                chain: "solana:devnet",
              })
            )[0].signedTransaction;
      const tx = VersionedTransaction.deserialize(signedBytes);
      const before = VersionedTransaction.deserialize(transaction);
      const integrity = validateWalletModifiedTransaction(before, tx);
      if (!integrity.ok) {
        const changed = changedMessageFields(before, tx).join(", ");
        throw Error(
          `Your wallet changed the prepared transaction (${integrity.reason || changed}). Sophia stopped before submission.`,
        );
      }
      if (integrity.priorityFeeLamports > 0n) {
        const feeSol = (Number(integrity.priorityFeeLamports) / 1e9).toFixed(9);
        const maxFeeSol = (
          Number(MAX_WALLET_PRIORITY_FEE_LAMPORTS) / 1e9
        ).toFixed(9);
        if (
          !(await confirmDialog({
            title: "Your wallet added a priority fee",
            body: `It added a SOL network-priority fee of ${feeSol} SOL. Sophia checked that it only adds the standard Compute Budget priority-fee instruction; the instructions, accounts, signer and transaction lifetime are unchanged.\n\nMaximum allowed priority fee: ${maxFeeSol} SOL. The fee is paid only if the transaction is confirmed.`,
            confirmLabel: "Accept fee and submit",
          }))
        )
          throw Error(
            "Pool setup cancelled before submission. Phantom added a SOL priority fee that you did not approve in Sophia.",
          );
      }
      return Buffer.from(signedBytes).toString("base64");
    },
    (intent) => {
      if (intent.signature)
        onSubmitted?.({
          signature: intent.signature,
          vaultPda: intent.vaultAddress,
          marketPda: intent.marketAddress,
        });
    },
    address_,
  );
}

function transactionLabel(kind: string) {
  const labels: Record<string, string> = {
    "commit-yes": "Back YES with USDC",
    "commit-no": "Back NO with USDC",
    "seed-yes": "Seed YES liquidity",
    "seed-no": "Seed NO liquidity",
    "create-vault": "Set up the USDC pool",
    launch: "Open trading",
    "buy-yes": "Buy YES",
    "buy-no": "Buy NO",
    "sell-yes": "Sell YES",
    "sell-no": "Sell NO",
    claim: "Claim winnings",
    "claim-bet": "Claim your payout",
    refund: "Claim your refund",
  };
  return labels[kind] || "Sign this transaction";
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
