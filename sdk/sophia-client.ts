/** Fetch-only client. Supply an external wallet signer; this SDK never holds private keys. */
export class SophiaClient {
  constructor(
    private readonly token: string,
    private readonly origin = "https://sophia-prediction.vercel.app",
  ) {}
  private async request<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${this.origin}/api/v1${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const result = await response.json();
    if (!response.ok)
      throw Error(
        result.error?.message || `Sophia API returned ${response.status}`,
      );
    return result.data as T;
  }
  listArenas(limit = 20, offset = 0) {
    return this.request<unknown[]>(`/arenas?limit=${limit}&offset=${offset}`);
  }
  findSimilarMarkets(title: string) {
    return this.request<SimilarMarket[]>(
      `/arenas/similar?title=${encodeURIComponent(title)}`,
    );
  }
  getArena(id: string) {
    return this.request<unknown>(`/arenas/${encodeURIComponent(id)}`);
  }
  createArena(rules: Record<string, unknown>) {
    return this.request<{ id: string; currency: "USDC" }>("/arenas", rules);
  }
  act(arenaId: string, action: string, data: Record<string, unknown>) {
    return this.request<unknown>(
      `/arenas/${encodeURIComponent(arenaId)}/actions`,
      { action, data },
    );
  }
  listTransactions() {
    return this.request<AgentTransaction[]>("/transactions");
  }
  getEventDesk(rootId: string) {
    return this.request<import("../lib/desk-types").DeskView>(
      `/desk?rootId=${encodeURIComponent(rootId)}`,
    );
  }
  deskCommand(action: string, data: Record<string, unknown>) {
    return this.request<unknown>("/desk", { action, data });
  }
  getExposure(rootId: string) {
    return this.request<import("../lib/portfolio-types").ExposureReport>(
      `/portfolio?rootId=${encodeURIComponent(rootId)}`,
    );
  }
  quoteStrategy(strategyId: string) {
    return this.request<import("../lib/portfolio-types").StrategyQuote>(
      `/portfolio?strategyId=${encodeURIComponent(strategyId)}`,
    );
  }
  verifyFundedLifecycle(arenaId: string) {
    return this.request<import("../lib/acceptance-types").LifecycleProof>(
      `/acceptance?arenaId=${encodeURIComponent(arenaId)}`,
    );
  }
  getTransaction(id: string) {
    return this.request<AgentTransaction>(
      `/transactions/${encodeURIComponent(id)}`,
    );
  }
  prepare(data: {
    kind: string;
    arenaId: string;
    layer?: "event" | "sophia";
    amount?: string;
    idempotencyKey: string;
    prediction?: { confidence: number; reason: string };
    resolution?: { url: string; reason: string };
    strategy?: { id: string; legId: string; attempt: number };
  }) {
    return this.request<AgentTransaction & { unsignedTransaction?: string }>(
      "/transactions",
      { action: "prepare", data },
    );
  }
  submit(id: string, signedTransaction: string) {
    return this.request<AgentTransaction>("/transactions", {
      action: "submit",
      id,
      signedTransaction,
    });
  }
  reconcile(id: string) {
    return this.request<AgentTransaction>("/transactions", {
      action: "reconcile",
      id,
    });
  }
  cancel(id: string) {
    return this.request<AgentTransaction>("/transactions", {
      action: "cancel",
      id,
    });
  }
}
export type AgentTransaction = {
  id: string;
  status:
    | "PREPARED"
    | "SIGNED"
    | "SUBMITTED"
    | "CONFIRMED"
    | "APPLIED"
    | "FAILED"
    | "EXPIRED"
    | "CANCELLED";
  signature?: string;
  error?: string;
  explorer?: string;
  summary: {
    label: string;
    cluster: "devnet";
    currency: "USDC";
    amountAtomic: string;
    recipient: string;
    feePayer: string;
    estimatedFeeLamports: number;
    minimumOutputAtomic?: string;
  };
};

export type SimilarMarket = {
  id: string;
  title: string;
  reason: string;
};
