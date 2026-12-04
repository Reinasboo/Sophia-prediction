export type ExposureRow = {
  arenaId: string;
  layer: "event" | "sophia";
  title: string;
  status: "READ" | "UNAVAILABLE" | "UNFUNDED";
  error?: string;
  slot?: number;
  yesTokens?: string;
  noTokens?: string;
  yesCommitted?: string;
  noCommitted?: string;
  marketAddress?: string;
  vaultAddress?: string;
  tradeable?: boolean;
  settled?: boolean;
  voided?: boolean;
  yesPrice?: number;
  resolvedSide?: "YES" | "NO";
};
export type ExposureReport = {
  wallet: string;
  cluster: "devnet";
  currency: "USDC";
  asOf: string;
  complete: boolean;
  totalPools: number;
  rows: ExposureRow[];
};
export type StrategyQuote = {
  asOf: string;
  expiresAt: string;
  legs: {
    legId: string;
    status: "QUOTED" | "UNAVAILABLE";
    amountAtomic: string;
    outputAtomic?: string;
    minimumOutputAtomic?: string;
    feeAtomic?: string;
    averagePrice?: number;
    impactPp?: number;
    slot?: number;
    error?: string;
  }[];
};
