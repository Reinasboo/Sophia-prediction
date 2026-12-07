"use client";
import { formatDateTime } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";
import { confirmDialog } from "@/lib/host";
import { ArrowUpRight, RefreshCw, RotateCcw } from "lucide-react";
import type {
  TransactionIntent,
  TransactionStatus,
} from "@/lib/transaction-types";
import { formatUsdc } from "@/lib/usdc";
const labels: Record<TransactionStatus, string> = {
  PREPARED: "Awaiting wallet signature",
  SIGNED: "Signed · check submission",
  SUBMITTED: "Submitted",
  CONFIRMED: "Confirmed · finish saving",
  APPLIED: "Complete",
  FAILED: "Failed on-chain",
  EXPIRED: "Blockhash expired",
  CANCELLED: "Cancelled before signing",
};
export function TransactionCenter() {
  const [items, setItems] = useState<TransactionIntent[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState<string | null>(null),
    [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    const r = await fetch("/api/transactions", { cache: "no-store" });
    const j = await r.json();
    if (!r.ok) throw Error(j.error);
    setItems(j.transactions);
    setLoaded(true);
  }, []);
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);
  async function run(id: string, action: "reconcile" | "submit" | "cancel") {
    const item = items.find((i) => i.id === id)!;
    if (
      action === "submit" &&
      !(await confirmDialog({
        title: "Resend the signed transaction?",
        body: `${item.summary.label}\nAmount: ${formatUsdc(item.summary.amountAtomic)}\nPool: ${item.summary.recipient}\nFee payer: ${item.wallet}\n\nThe same signature is reused, so this cannot execute as a second payment. Nothing new is signed.`,
        confirmLabel: "Resend",
      }))
    )
      return;
    setBusy(id);
    setError("");
    try {
      const r = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Transactions</h1>
          <p>
            Check what was signed, confirm what happened, and safely resume
            interrupted requests.
          </p>
        </div>
        <button
          className="button secondary"
          disabled={!!busy}
          onClick={() => load().catch((e) => setError(e.message))}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      <div className="notice">
        <RotateCcw size={17} />
        <span>
          Recovery checks Solana before updating your record. Resending uses the
          exact signed transaction and its original signature. A failed save
          never triggers a replacement payment.
        </span>
      </div>
      {!loaded ? (
        <p className="muted" role="status">
          Loading your transactions…
        </p>
      ) : !items.length ? (
        <section className="panel empty-state">
          <h2>Your transactions will appear here.</h2>
          <p>
            Prepare a USDC prediction or market action in an arena. You’ll see
            the amount, wallet, status, and Explorer receipt here.
          </p>
        </section>
      ) : (
        <div className="transaction-list">
          {items.map((item) => (
            <section className="panel transaction-card" key={item.id}>
              <div className="section-heading">
                <div>
                  <div className="eyebrow">
                    {item.summary.cluster} ·{" "}
                    {item.layer === "event" ? "Event" : "Reaction"}
                  </div>
                  <h3>{item.kind.replaceAll("-", " ")}</h3>
                </div>
                <span
                  className={`badge ${item.status === "APPLIED" ? "green" : ""}`}
                >
                  {labels[item.status]}
                </span>
              </div>
              <div className="data-row">
                <span>Amount / token units</span>
                <strong>
                  {formatUsdc(item.summary.amountAtomic)}
                  {item.kind.startsWith("sell-") ? " equivalent units" : ""}
                </strong>
              </div>
              <div className="data-row">
                <span>Prepared</span>
                <span>{formatDateTime(item.created)}</span>
              </div>
              <div className="data-row">
                <span>Fee payer</span>
                <code>
                  {item.wallet.slice(0, 8)}…{item.wallet.slice(-6)}
                </code>
              </div>
              {item.error && (
                <p className="fine-print" role="status">
                  {item.error}
                </p>
              )}
              <div className="protocol-buttons">
                {!["APPLIED", "FAILED", "CANCELLED"].includes(item.status) && (
                  <button
                    className="button secondary small"
                    disabled={!!busy}
                    onClick={() => run(item.id, "reconcile")}
                  >
                    <RefreshCw size={14} />
                    {busy === item.id
                      ? "Checking…"
                      : "Check status / finish saving"}
                  </button>
                )}
                {["SIGNED", "SUBMITTED"].includes(item.status) && (
                  <button
                    className="button secondary small"
                    disabled={!!busy}
                    onClick={() => run(item.id, "submit")}
                  >
                    Resend same signed transaction
                  </button>
                )}
                {item.status === "PREPARED" && (
                  <button
                    className="text-link"
                    disabled={!!busy}
                    onClick={() => run(item.id, "cancel")}
                  >
                    Cancel unsigned request
                  </button>
                )}
                {item.signature && (
                  <a
                    className="text-link"
                    href={`https://explorer.solana.com/tx/${item.signature}?cluster=devnet`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View on Solana <ArrowUpRight size={14} />
                  </a>
                )}
                <a className="text-link" href={`/arena/${item.arenaId}`}>
                  Open arena <ArrowUpRight size={14} />
                </a>
              </div>
            </section>
          ))}
        </div>
      )}
      <p className="fine-print">
        This view shows your latest 100 requests. Test USDC has no real value. A
        confirmed transaction can still need a saving retry; its funds are
        governed by the on-chain pool.
      </p>
    </>
  );
}
