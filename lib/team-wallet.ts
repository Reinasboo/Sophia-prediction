import bs58 from "bs58";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { connection, MINT } from "./integrations";

/**
 * The Sophia team's devnet operations wallet, used only for team work:
 * - topping up test funds when PREDICT's public faucet is capped, and
 * - keeper duties PREDICT leaves open to anyone (settle, void) plus launching pools the team owns.
 * It is never a participant's key. Configure TEAM_WALLET_SECRET (base58 or a JSON byte array)
 * as a server-only secret; every feature that needs it stays off without it.
 */
export function teamWallet(): Keypair | null {
  const raw = process.env.TEAM_WALLET_SECRET?.trim();
  if (!raw) return null;
  try {
    const bytes = raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : bs58.decode(raw);
    return Keypair.fromSecretKey(bytes);
  } catch {
    return null;
  }
}

export const TOP_UP_USDC = 25;
export const TOP_UP_SOL_LAMPORTS = 20_000_000; // 0.02 SOL covers fees and token-account rent

/** Send a small devnet top-up from the team wallet. Returns the confirmed signature. */
export async function teamTopUp(recipient: string) {
  const team = teamWallet();
  if (!team) throw Error("The backup test-funds wallet is not configured");
  const rpc = connection();
  const to = new PublicKey(recipient);
  const mint = new PublicKey(MINT);
  const from = await getAssociatedTokenAddress(mint, team.publicKey);
  const dest = await getAssociatedTokenAddress(mint, to);
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(team.publicKey, dest, to, mint),
    createTransferCheckedInstruction(from, mint, dest, team.publicKey, BigInt(TOP_UP_USDC) * 1_000_000n, 6),
  );
  if ((await rpc.getBalance(to)) < TOP_UP_SOL_LAMPORTS / 2)
    tx.add(SystemProgram.transfer({ fromPubkey: team.publicKey, toPubkey: to, lamports: TOP_UP_SOL_LAMPORTS }));
  return sendAndConfirmTransaction(rpc, tx, [team], { commitment: "confirmed" });
}
