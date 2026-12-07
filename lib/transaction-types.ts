export const TRANSACTION_KINDS = [
  "create-vault",
  "commit-yes",
  "commit-no",
  "seed-yes",
  "seed-no",
  "launch",
  "buy-yes",
  "buy-no",
  "sell-yes",
  "sell-no",
  "resolve-yes",
  "resolve-no",
  "settle-pool",
  "claim-bet",
  "refund",
  "void-pool",
  "claim",
] as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[number];
export type TransactionStatus =
  | "PREPARED"
  | "SIGNED"
  | "SUBMITTED"
  | "CONFIRMED"
  | "APPLIED"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED";
export type TransactionIntent = {
  id: string;
  userId: string;
  wallet: string;
  arenaId: string;
  layer: "event" | "sophia";
  kind: TransactionKind;
  idempotencyKey: string;
  requestHash: string;
  status: TransactionStatus;
  created: string;
  updated: string;
  blockhash: string;
  lastValidBlockHeight: number;
  messageHash: string;
  unsignedTransaction: string;
  sealedSignedTransaction?: string;
  sealedAction?: string;
  signature?: string;
  slot?: number;
  vaultAddress?: string;
  marketAddress?: string;
  summary: {
    cluster: "devnet";
    currency: "USDC";
    label: string;
    feePayer: string;
    recipient: string;
    amountAtomic: string;
    minimumOutputAtomic?: string;
    estimatedFeeLamports: number;
    simulationUnits: number;
  };
  error?: string;
  appliedResult?: unknown;
};
export function publicIntent({
  unsignedTransaction: _unsigned,
  sealedSignedTransaction: _signed,
  sealedAction: _action,
  messageHash: _hash,
  requestHash: _request,
  ...intent
}: TransactionIntent) {
  return {
    ...intent,
    explorer: intent.signature
      ? `https://explorer.solana.com/tx/${intent.signature}?cluster=devnet`
      : undefined,
  };
}
