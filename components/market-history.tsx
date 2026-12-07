"use client";
import { formatDateTime } from "@/lib/format";
import { RefreshCw, Activity } from "lucide-react";
import type { Arena } from "@/lib/domain";
export function MarketHistory({
  arena,
  refresh,
  busy,
  canRefresh,
}: {
  arena: Arena;
  refresh: () => void;
  busy: boolean;
  canRefresh: boolean;
}) {
  const observations = arena.marketObservations || [],
    first = observations[0],
    last = observations.at(-1);
  const start = first ? Date.parse(first.at) : 0,
    end = last ? Date.parse(last.at) : 1;
  const point = (o: (typeof observations)[number]) => ({
    x: 48 + ((Date.parse(o.at) - start) / Math.max(1, end - start)) * 604,
    y: 18 + (100 - o.yes) * 1.5,
  });
  const coordinates = observations.map((o) => point(o));
  return (
    <section className="panel market-history">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Observed market prices</span>
          <h2>The crowd’s changing view.</h2>
        </div>
        <Activity size={20} className="market-history-heading-icon" />
      </div>
      <p className="muted">
        Timestamped source observations. The original group forecast stays
        fixed.
      </p>
      {observations.length > 1 ? (
        <svg
          className="market-history-chart"
          viewBox="0 0 680 210"
          role="img"
          aria-label={`${observations.length} recorded market observations from ${first.yes.toFixed(1)} to ${last!.yes.toFixed(1)} percent YES`}
        >
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line
                x1="48"
                x2="652"
                y1={18 + (100 - v) * 1.5}
                y2={18 + (100 - v) * 1.5}
                stroke="var(--line)"
              />
              <text
                x="35"
                y={22 + (100 - v) * 1.5}
                textAnchor="end"
                fill="var(--muted)"
                fontSize="10"
              >
                {v}%
              </text>
            </g>
          ))}
          {arena.snapshot && (
            <line
              x1="48"
              x2="652"
              y1={18 + (100 - arena.snapshot.share) * 1.5}
              y2={18 + (100 - arena.snapshot.share) * 1.5}
              stroke="var(--green)"
              strokeDasharray="5 5"
            />
          )}
          <polyline
            points={coordinates.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
          />
          {coordinates.map((p, i) => (
            <circle
              key={observations[i].at}
              cx={p.x}
              cy={p.y}
              r="3"
              fill="var(--accent)"
            >
              <title>
                {formatDateTime(observations[i].at)} ·{" "}
                {observations[i].yes.toFixed(2)}% YES
              </title>
            </circle>
          ))}
          <text x="48" y="196" fill="var(--muted)" fontSize="10">
            {formatDateTime(first.at)}
          </text>
          <text
            x="652"
            y="196"
            textAnchor="end"
            fill="var(--muted)"
            fontSize="10"
          >
            {formatDateTime(last!.at)}
          </text>
        </svg>
      ) : (
        <div className="market-history-empty">
          {last
            ? "One source observation recorded. A second observation will start the comparison."
            : "No eligible source observations yet. Refresh an open reference market to begin its history."}
        </div>
      )}
      <div className="market-history-meta">
        <span>
          <i className="market-key" />
          Market YES price
        </span>
        {arena.snapshot && (
          <span>
            <i className="group-key" />
            Original group conviction
          </span>
        )}
        <span>{observations.length} recorded observations</span>
      </div>
      {last && (
        <div className="data-row">
          <span>
            Last observed ·{" "}
            {last.source === "predict" ? "PREDICT devnet" : "Polymarket"}
          </span>
          <strong>{last.yes.toFixed(2)}% YES</strong>
        </div>
      )}
      <p className="fine-print">
        {last?.volume ? `Source-reported volume: ${last.volume}. ` : ""}
        Liquidity depth is not verified. Observations are collected when the
        reference refreshes; gaps do not imply continuous trading.
      </p>
      {canRefresh && !arena.resolution && (
        <button
          className="button secondary small"
          disabled={busy}
          onClick={refresh}
        >
          <RefreshCw size={14} className="market-history-refresh-icon" />
          {busy ? "Refreshing…" : "Refresh market reference"}
        </button>
      )}
      {arena.crowdClosing && (
        <p className="fine-print">
          Market prediction saved for scoring at{" "}
          {formatDateTime(arena.crowdClosing.at)} ·{" "}
          {arena.crowdClosing.yes.toFixed(2)}% YES. This is the last recorded
          eligible observation, not a guaranteed closing quote.
        </p>
      )}
    </section>
  );
}
