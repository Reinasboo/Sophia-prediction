"use client";
import { ArrowUpRight, ArrowRight, Lock, ShieldCheck } from "lucide-react";
import type { Arena } from "@/lib/domain";

export function DiscoverFeature({
  arena,
  open,
  guide,
}: {
  arena?: Arena;
  open: (id: string) => void;
  guide: () => void;
}) {
  if (!arena) return null;
  const group = arena.snapshot?.share,
    crowd = arena.crowd,
    gap =
      group !== undefined && crowd !== undefined
        ? Math.round(group - crowd)
        : null;
  return (
    <>
      <section className="discover-feature" aria-label="Featured market">
        <div className="feature-story">
          <div className="feature-overline">
            <span className="feature-index">01</span>
            <span>FEATURED QUESTION</span>
            <span className="feature-kind">{arena.category}</span>
          </div>
          <h2>{arena.title}</h2>
          <p>A shared question. An independent point of view.</p>
          <button
            className="feature-open"
            onClick={() => open(arena.id)}
            aria-label={`Open featured market: ${arena.title}`}
          >
            Explore the market <ArrowUpRight size={20} />
          </button>
          <div className="feature-footnote">
            <span className="feature-status" />
            {arena.sample ? "Illustrative market" : arena.group}
            <span>Original forecasts stay on record</span>
          </div>
        </div>
        <div className="feature-comparison">
          <div className="feature-chart-heading">
            <span>THE CONVICTION GAP</span>
            <span>YES / %</span>
          </div>
          <div className="feature-estimates">
            <div>
              <span>Group prediction</span>
              <strong>
                {group === undefined ? <Lock size={30} /> : Math.round(group)}
                {group !== undefined && <sup>%</sup>}
              </strong>
            </div>
            <span className="feature-versus">/</span>
            <div>
              <span>Market prediction</span>
              <strong>
                {crowd === undefined ? "—" : Math.round(crowd)}
                {crowd !== undefined && <sup>%</sup>}
              </strong>
            </div>
          </div>
          <div className="feature-ruler" aria-hidden="true">
            {Array.from({ length: 41 }, (_, i) => (
              <i key={i} className={i % 10 === 0 ? "major" : ""} />
            ))}
            {group !== undefined && (
              <b className="group-pin" style={{ left: `${group}%` }} />
            )}
            {crowd !== undefined && (
              <b className="crowd-pin" style={{ left: `${crowd}%` }} />
            )}
          </div>
          <div className="feature-ruler-labels">
            <span>0</span>
            <span>50</span>
            <span>100</span>
          </div>
          <div className="feature-gap">
            <strong>
              {gap === null
                ? "Sealed independently"
                : `${gap > 0 ? "+" : ""}${gap} pp`}
            </strong>
            <span>
              {gap === null
                ? "Group view appears after reveal"
                : "difference in YES share"}
            </span>
          </div>
          <div className="feature-chart-note">
            {arena.sample
              ? "Sample values. Explore how the comparison works."
              : "Reference snapshot, not an executable quote."}
          </div>
        </div>
      </section>
      <div className="discovery-note">
        <span>
          <ShieldCheck size={14} />
          Independent predictions. Backed by USDC.
        </span>
        <button onClick={guide}>
          How it works
          <ArrowRight size={14} />
        </button>
      </div>
    </>
  );
}
