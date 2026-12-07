"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";

type Row = {
  signature: string;
  timestamp: number;
  type: string;
  description: string;
  feePayer: string;
  usdcMoved?: number;
  failed: boolean;
};

const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;
const ago = (t: number) => {
  const s = Math.max(1, Math.floor(Date.now() / 1000 - t));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

/** Verifiable on-chain history of this market's pool, parsed by Helius. */
export function PoolActivity({ arenaId, refresh }: { arenaId: string; refresh: unknown }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    let live = true;
    fetch(`/api/pool-activity?arenaId=${encodeURIComponent(arenaId)}`)
      .then((r) => r.json())
      .then((j) => {
        if (!live) return;
        setAvailable(j.available !== false);
        setRows(j.activity || []);
      })
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [arenaId, refresh]);
  if (!available || !rows) return null;
  return (
    <details className="pool-activity">
      <summary>
        On-chain activity
        <span>{rows.length ? `${rows.length} recent` : "None yet"}</span>
      </summary>
      {rows.length ? (
        <ol>
          {rows.map((r) => (
            <li key={r.signature}>
              <span className={r.failed ? "failed" : ""}>
                {r.failed ? "Failed" : r.usdcMoved ? `${r.usdcMoved.toLocaleString("en-US")} USDC` : "Pool update"}
              </span>
              <span>by {short(r.feePayer)}</span>
              <span>{ago(r.timestamp)}</span>
              <a
                href={`https://explorer.solana.com/tx/${r.signature}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                aria-label={`View transaction ${short(r.signature)} on Solana Explorer`}
              >
                {short(r.signature)} <ArrowUpRight size={12} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className="fine-print">No transactions have touched this pool yet.</p>
      )}
      <p className="fine-print">Read from Solana devnet through Helius.</p>
    </details>
  );
}
