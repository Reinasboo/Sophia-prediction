"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, MousePointer2 } from "lucide-react";
import type { Arena } from "@/lib/domain";
import type { MarketRelationship } from "@/lib/relationships";
import { MARKET_DIMENSIONS, DIMENSION_COPY } from "@/lib/market-network";
import { RELATIONSHIP_LABELS } from "@/lib/relationship-types";
import styles from "./opportunity-map.module.css";
type Point = { x: number; y: number; width: number; height: number };
export function OpportunityMap({
  root,
  markets,
  relationships,
  open,
}: {
  root: Arena;
  markets: Arena[];
  relationships: MarketRelationship[];
  open: (id: string) => void;
}) {
  const [selectedId, setSelected] = useState(root.id),
    [points, setPoints] = useState<Record<string, Point>>({});
  const stage = useRef<HTMLDivElement>(null),
    nodes = useRef(new Map<string, HTMLButtonElement>()),
    marker = useId().replaceAll(":", "");
  const keys = markets.map((a) => a.id).join(",");
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = el.getBoundingClientRect(),
          next: Record<string, Point> = {};
        for (const [id, node] of nodes.current) {
          const b = node.getBoundingClientRect();
          next[id] = {
            x: b.left - bounds.left,
            y: b.top - bounds.top,
            width: b.width,
            height: b.height,
          };
        }
        setPoints(next);
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const node of nodes.current.values()) observer.observe(node);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [keys]);
  const selected = markets.find((a) => a.id === selectedId) || root;
  const edges = relationships.filter(
    (r) =>
      markets.some((a) => a.id === r.sourceId) &&
      markets.some((a) => a.id === r.targetId),
  );
  function line(sourceId: string, targetId: string) {
    const a = points[sourceId],
      b = points[targetId];
    if (!a || !b) return "";
    if (Math.abs(a.x - b.x) < 20) {
      const x = a.x + a.width / 2,
        toX = b.x + b.width / 2,
        below = b.y > a.y,
        y = below ? a.y + a.height : a.y,
        toY = below ? b.y : b.y + b.height;
      return `M${x},${y} C${x + 35},${(y + toY) / 2} ${toX + 35},${(y + toY) / 2} ${toX},${toY}`;
    }
    const right = b.x > a.x,
      x = right ? a.x + a.width : a.x,
      toX = right ? b.x : b.x + b.width,
      y = a.y + a.height / 2,
      toY = b.y + b.height / 2;
    return `M${x},${y} C${x + (right ? 40 : -40)},${y} ${toX + (right ? -40 : 40)},${toY} ${toX},${toY}`;
  }
  function node(a: Arena, central = false) {
    const state = a.resolution
      ? `Resolved ${a.resolution.side}`
      : a.marketAddress
        ? "Pool launched · check availability"
        : a.vaultAddress
          ? "Funding pool connected"
          : "Awaiting USDC pool";
    return (
      <button
        key={a.id}
        ref={(el) => {
          if (el) nodes.current.set(a.id, el);
          else nodes.current.delete(a.id);
        }}
        className={`${styles.node} ${central ? styles.central : ""}`}
        aria-label={`Inspect market: ${a.title}`}
        aria-pressed={selected.id === a.id}
        onClick={() => setSelected(a.id)}
      >
        <span>{central ? "The central event" : state}</span>
        <strong>{a.title}</strong>
        {central && (
          <small>
            {markets.length - 1} connected{" "}
            {markets.length - 1 === 1 ? "market" : "markets"}
          </small>
        )}
      </button>
    );
  }
  const connections = edges.filter(
    (r) => r.sourceId === selected.id || r.targetId === selected.id,
  );
  return (
    <section className={styles.map} aria-label="Interactive opportunity map">
      <div className={styles.mapHint}>
        <span>
          <MousePointer2 size={13} />
          Select a market to inspect its connections
        </span>
        <span>Dashed: network structure · Solid: proposed relationship</span>
      </div>
      <div
        className={styles.viewport}
        role="region"
        tabIndex={0}
        aria-label="Market map — scroll horizontally to explore all four dimensions"
      >
        <div className={styles.stage} ref={stage}>
          <svg
            className={styles.wires}
            width="100%"
            height="100%"
            aria-hidden="true"
          >
            <defs>
              <marker
                id={marker}
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3.5"
                orient="auto"
              >
                <path d="M0 0 L7 3.5 L0 7" fill="var(--accent)" />
              </marker>
            </defs>
            {markets
              .filter((a) => a.parentArenaId)
              .map((a) => (
                <path
                  key={`parent-${a.id}`}
                  d={line(a.parentArenaId!, a.id)}
                  className={styles.structure}
                />
              ))}
            {edges.map((r) => (
              <path
                key={r.id}
                d={line(r.sourceId, r.targetId)}
                className={`${styles.relationship} ${r.status === "INVALIDATED" ? styles.invalid : ""} ${r.sourceId === selected.id || r.targetId === selected.id ? styles.highlight : ""}`}
                markerEnd={`url(#${marker})`}
              />
            ))}
          </svg>
          <div className={styles.root}>{node(root, true)}</div>
          <div className={styles.lanes}>
            {MARKET_DIMENSIONS.map((d) => (
              <div className={styles.lane} key={d}>
                <div className={styles.laneHeader}>
                  <strong>
                    {d === "consequence"
                      ? "Consequences"
                      : d === "correlation"
                        ? "Combinations"
                        : d === "action"
                          ? "Actions"
                          : "Events"}
                  </strong>
                  <small>{DIMENSION_COPY[d].question}</small>
                </div>
                {markets
                  .filter(
                    (a) =>
                      a.id !== root.id &&
                      (a.marketDimension ||
                        (a.parentArenaId ? "consequence" : "event")) === d,
                  )
                  .map((a) => node(a))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className={styles.inspector} aria-live="polite">
        <div className={styles.inspectorTitle}>
          <div>
            <span className="eyebrow">Selected market</span>
            <h3>{selected.title}</h3>
          </div>
          <button className="text-link" onClick={() => open(selected.id)}>
            Open market
            <ArrowUpRight size={15} />
          </button>
        </div>
        {connections.length ? (
          connections.map((r) => (
            <div className={styles.connection} key={r.id}>
              <span>
                {RELATIONSHIP_LABELS[r.type]} · {r.status.toLowerCase()}
              </span>
              <p>{r.condition}</p>
              <small>
                {r.confidence}% author assessment · {r.evidence.length}{" "}
                {r.evidence.length === 1 ? "source" : "sources"}
              </small>
            </div>
          ))
        ) : (
          <p className={styles.noConnection}>
            No explicit relationships have been recorded for this market. Its
            place in the network does not establish a causal link.
          </p>
        )}
      </div>
    </section>
  );
}
