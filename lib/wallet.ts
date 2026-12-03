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
import { quoteSwap, minOutput } from "./predict-helpers";
import { usdcAtomic } from "./usdc";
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
  vaultConfig?: {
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
): Promise<{
  signature: string;
  vaultPda?: string;
  marketPda?: string;
  cluster: string;
  verified: boolean;
  wallet: string;
  explorer: string;
}> {
  const atomic = usdcAtomic(amount);
  const humanAmount = Number(atomic) / 1_000_000;
  const descriptions: Record<string, string> = {
    "create-vault": `Create a commitment vault: ${vaultConfig?.commitDurationSecs || 120} second commitment window, ${vaultConfig?.marketDurationSecs || 300} second market, minimum 2 mUSDC. Vault authority and fee payer: your connected wallet. No collateral is deposited by this action.`,
    "commit-yes": `Commit ${amount} test USDC to YES in pool ${address}.`,
    "commit-no": `Commit ${amount} test USDC to NO in pool ${address}.`,
    launch: `Launch eligible commitment vault ${address}. Network fees and account rent apply.`,
    "buy-yes": `Spend ${amount} test USDC buying YES in ${address}. Protocol quote includes fee; 1% slippage tolerance.`,
    "buy-no": `Spend ${amount} test USDC buying NO in ${address}. Protocol quote includes fee; 1% slippage tolerance.`,
    "sell-yes": `Sell ${amount} YES tokens for test USDC in ${address}. Protocol fee included; 1% slippage tolerance.`,
    "sell-no": `Sell ${amount} NO tokens for test USDC in ${address}. Protocol fee included; 1% slippage tolerance.`,
    "claim-lp": `Claim your protocol-defined committer LP position for vault ${address}.`,
    refund: `Refund an eligible failed commitment vault: ${address}.`,
    "resolve-yes": `Resolve market ${address} YES under its published resolution rules. Requires market authority and expiry.`,
    "resolve-no": `Resolve market ${address} NO under its published resolution rules. Requires market authority and expiry.`,
    claim: `Claim eligible winnings from ${address}.`,
    "settle-pool": `Settle the resolved USDC pool ${address}. This prepares wallet claims; it does not credit an app balance.`,
    "claim-bet": `Claim your eligible USDC payout or void refund from pool ${address}.`,
    "void-pool": `Void unresolved pool ${address} after its published grace period. Committers can then claim pro-rata refunds; outside traders holding only one outcome token cannot claim a void refund.`,
  };
  const { client, connection, account } = await signingClient(
    descriptions[kind] || kind,
  );
  if (expectedWallet && account.address !== expectedWallet)
    throw Error(
      "Reconnect the wallet verified on your Sophia profile before funding",
    );
  let result: { signature: string; [key: string]: unknown };
  if (kind === "create-vault")
    result = await client.send.createBetVault({
      name: vaultConfig?.name || "Sophia conviction arena",
      commitDurationSecs: vaultConfig?.commitDurationSecs || 120,
      marketDurationSecs: vaultConfig?.marketDurationSecs || 300,
      minTotal: 2,
      voidGraceSecs: 300,
      lpBps: 5000,
    });
  else {
    const key = new PublicKey(address);
    if (kind === "commit-yes" || kind === "commit-no") {
      const v = await client.fetchBetVault(key);
      if (!v || !v.collateralMint.equals(MINT))
        throw Error("Invalid devnet vault");
      result = {
        signature: await client.send.betCommit(
          key,
          kind === "commit-yes" ? "yes" : "no",
          humanAmount,
        ),
      };
    } else if (kind === "launch")
      result = await client.send.launchBetVault(key);
    else if (kind === "resolve-yes" || kind === "resolve-no")
      result = {
        signature: await client.send.resolveBetVault(
          key,
          kind === "resolve-yes" ? "yes" : "no",
        ),
      };
    else if (kind === "refund")
      result = { signature: await client.send.refundBet(key) };
    else if (kind === "settle-pool")
      result = { signature: await client.send.settleBetVault(key) };
    else if (kind === "claim-bet")
      result = { signature: await client.send.claimBet(key) };
    else if (kind === "void-pool")
      result = { signature: await client.send.voidBetVault(key) };
    else if (kind === "claim-lp") {
      const v = await client.fetchVault(key);
      if (!v?.launched) throw Error("Vault has not launched");
      result = { signature: await client.send.claimCommitter(key, v.market) };
    } else if (kind === "claim")
      result = { signature: await client.send.claimWinnings(key) };
    else if (
      kind === "buy-yes" ||
      kind === "buy-no" ||
      kind === "sell-yes" ||
      kind === "sell-no"
    ) {
      const market = await client.fetchMarket(key);
      if (!market || !market.collateralMint.equals(MINT))
        throw Error("Invalid devnet market");
      const direction =
        kind === "buy-yes"
          ? "usdcToYes"
          : kind === "buy-no"
            ? "usdcToNo"
            : kind === "sell-yes"
              ? "yesToUsdc"
              : "noToUsdc";
      const quote = quoteSwap(market, direction, Number(atomic));
      result = {
        signature: await client.send.swap(
          key,
          direction,
          Number(atomic),
          minOutput(quote, 100),
        ),
      };
    } else throw Error("Unsupported protocol action");
  }
  onSubmitted?.({
    signature: result.signature,
    vaultPda: result.betVaultPda ? String(result.betVaultPda) : undefined,
    marketPda: result.marketPda ? String(result.marketPda) : undefined,
  });
  const status = await connection.getSignatureStatuses([result.signature], {
    searchTransactionHistory: true,
  });
  if (
    status.value[0]?.err ||
    !["confirmed", "finalized"].includes(
      status.value[0]?.confirmationStatus || "",
    )
  )
    throw Error(`Transaction not verified. Inspect ${result.signature}`);
  return {
    ...result,
    vaultPda: result.betVaultPda
      ? String(result.betVaultPda)
      : result.vaultPda
        ? String(result.vaultPda)
        : undefined,
    cluster: "devnet",
    verified: true,
    wallet: account.address,
    explorer: `https://explorer.solana.com/tx/${result.signature}?cluster=devnet`,
  };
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
