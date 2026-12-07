"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Arena, Prediction } from "@/lib/domain";
import { formatDateTime } from "@/lib/format";
import { usdcLabel } from "@/lib/bet-card";

type Trade = {
  id: string;
  arenaId: string;
  kind: string;
  status: string;
  signature?: string;
  updated: string;
  summary: { amountAtomic: string };
};

type Row = {
  arena: Arena;
  side: "YES" | "NO";
  atomic: bigint;
  status: string;
  action?: string;
  tone: "live" | "open" | "quiet" | "won" | "lost";
};

/** Where a funded prediction stands now, and what its owner can do next. */
function standing(arena: Arena, side: "YES" | "NO", now: number): Omit<Row, "arena" | "side" | "atomic"> {
  if (arena.stage === "VOIDED") return { status: "Voided", action: "Claim your refund", tone: "open" };
  if (arena.resolution)
    return arena.resolution.side === side
      ? { status: `Won: resolved ${arena.resolution.side}`, action: "Claim your payout", tone: "won" }
      : { status: `Lost: resolved ${arena.resolution.side}`, tone: "lost" };
  if (Date.parse(arena.deadline) <= now) return { status: "Waiting for the result", tone: "quiet" };
  if (arena.marketAddress) return { status: "Trading open", action: "Buy or sell", tone: "live" };
  if (Date.parse(arena.commitDeadline) > now) return { status: "Funding open", tone: "open" };
  return { status: "Funding closed, waiting for launch", tone: "quiet" };
}

/**
 * Your positions across every market and chat bet: what you funded, where each stands, what
 * you can claim, and your recent trades. Built from your own recorded, verified activity.
 */
export function Positions({
  arenas,
  predictions,
  userId,
  open,
  now,
}: {
  arenas: Arena[];
  predictions: Prediction[];
  userId: string;
  open: (id: string) => void;
  now: number;
}) {
  const [trades, setTrades] = useState<Trade[]>([]);
  useEffect(() => {
    fetch("/api/transactions")
      .then((r) => (r.ok ? r.json() : { transactions: [] }))
      .then((j) => setTrades((j.transactions || []) as Trade[]))
      .catch(() => {});
  }, [userId]);
  const rows: Row[] = predictions
    .filter((p) => p.userId === userId && p.funding && p.revealed)
    .map((p) => {
      const arena = arenas.find((a) => a.id === p.arenaId);
      if (!arena) return null;
      const side = p.revealed!.side;
      return { arena, side, atomic: BigInt(p.funding!.amountAtomic), ...standing(arena, side, now) };
    })
    .filter((r): r is Row => !!r)
    .sort((a, b) => Number(!!b.action) - Number(!!a.action) || Date.parse(a.arena.deadline) - Date.parse(b.arena.deadline));
  const applied = trades.filter((t) => t.status === "APPLIED" && /^(buy|sell)-/.test(t.kind)).slice(0, 8);
  const committed = rows.reduce((n, r) => n + r.atomic, 0n);
  const open_ = rows.filter((r) => !["won", "lost"].includes(r.tone)).length;
  const claimable = rows.filter((r) => r.action?.startsWith("Claim")).length;
  if (!rows.length && !applied.length)
    return (
      <section className="positions empty-positions">
        <h2>Your positions</h2>
        <p className="muted">
          When you back a side or trade, it appears here with its status and what you can claim.
        </p>
      </section>
    );
  return (
    <section className="positions" aria-labelledby="positions-title">
      <h2 id="positions-title">Your positions</h2>
      <dl className="positions-summary">
        <div>
          <dt>Committed</dt>
          <dd>{usdcLabel(committed)}</dd>
        </div>
        <div>
          <dt>Open</dt>
          <dd>{open_}</dd>
        </div>
        <div>
          <dt>Ready to claim</dt>
          <dd className={claimable ? "claimable" : ""}>{claimable}</dd>
        </div>
      </dl>
      <ul className="positions-list">
        {rows.map((r) => (
          <li key={r.arena.id}>
            <button onClick={() => open(r.arena.id)}>
              <strong>{r.arena.title}</strong>
              <span>
                <b className={r.side === "YES" ? "yes" : "no"}>{r.side}</b> {usdcLabel(r.atomic)}
              </span>
              <span className={`state ${r.tone}`}>{r.status}</span>
              {r.action && <span className="next">{r.action}</span>}
            </button>
          </li>
        ))}
      </ul>
      {applied.length > 0 && (
        <>
          <h3>Recent trades</h3>
          <ul className="positions-trades">
            {applied.map((t) => (
              <li key={t.id}>
                <span>
                  {t.kind.startsWith("buy-") ? "Bought" : "Sold"} {t.kind.endsWith("yes") ? "YES" : "NO"}
                </span>
                <span>{usdcLabel(BigInt(t.summary.amountAtomic))}</span>
                <span>{formatDateTime(t.updated)}</span>
                {t.signature && (
                  <a href={`https://explorer.solana.com/tx/${t.signature}?cluster=devnet`} target="_blank" rel="noreferrer">
                    Explorer <ArrowUpRight size={12} aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
