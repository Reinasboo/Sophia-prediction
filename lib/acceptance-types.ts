export type LifecycleProof = {
  arenaId: string;
  checkedAt: string;
  cluster: "devnet";
  complete: boolean;
  fullyInspected: boolean;
  gates: { name: string; passed: boolean; detail: string }[];
  receipts: {
    kind: string;
    signature: string;
    wallet: string;
    slot: number;
    usdcDeltaAtomic: string;
  }[];
  observedWallets: number;
  buyVolumeAtomic: string;
};
