"use client";
import type { Arena } from "@/lib/domain";
import type { MarketDimension } from "@/lib/market-network";
import { EventMotif, MOTIF_LABEL, motifFor } from "./event-motifs";
import { marketState } from "./network-hero";
import styles from "./hero-art.module.css";

/**
 * The spotlight illustration: the event drawn large, its connected markets in orbit.
 * Every mark is data. Orbit positions group markets by dimension (responses upper left,
 * consequences upper right, other outcomes left, combinations below), dot colour is the
 * market's real state, and coral arcs join a combination to the markets it depends on.
 */
const W = 560,
  H = 400,
  CX = 280,
  CY = 196,
  RX = 238,
  RY = 152;
const PAPER = "#f1efe9",
  SLATE = "#a2a1a9",
  SIGNAL = "#ff8b70",
  SAGE = "#a9c9b1",
  INK = "#111113";
const SECTORS: Record<MarketDimension, [number, number]> = {
  action: [198, 252],
  consequence: [288, 342],
  event: [150, 178],
  correlation: [62, 118],
};
const point = (deg: number, rx = RX, ry = RY) => {
  const t = (deg * Math.PI) / 180;
  return { x: CX + rx * Math.cos(t), y: CY + ry * Math.sin(t) };
};

export function HeroArt({
  root,
  members,
  now,
}: {
  root: Arena;
  members: Arena[];
  now: number;
}) {
  const motif = motifFor(root);
  const placed = new Map<
    string,
    { x: number; y: number; deg: number; arena: Arena }
  >();
  (Object.keys(SECTORS) as MarketDimension[]).forEach((dimension) => {
    const list = members.filter(
      (a) => a.id !== root.id && (a.marketDimension || "event") === dimension,
    );
    const [from, to] = SECTORS[dimension];
    list.forEach((arena, i) => {
      const deg =
        list.length === 1
          ? (from + to) / 2
          : from + ((to - from) * i) / (list.length - 1);
      placed.set(arena.id, { ...point(deg), deg, arena });
    });
  });
  const nodes = [...placed.values()];
  const arcs = nodes.flatMap((n) =>
    (n.arena.correlation?.legs || [])
      .map((leg) => placed.get(leg.arenaId))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .map((leg) => {
        // Travel around just outside the orbit, the short way, from source to combination.
        let from = leg.deg,
          to = n.deg;
        let delta = ((((to - from) % 360) + 540) % 360) - 180;
        const steps = Math.max(6, Math.round(Math.abs(delta) / 4));
        const pts = Array.from({ length: steps + 1 }, (_, k) =>
          point(from + (delta * k) / steps, RX * 1.075, RY * 1.1),
        );
        return pts
          .map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join("");
      }),
  );
  const label = `Illustration of ${MOTIF_LABEL[motif]}, surrounded by ${nodes.length} connected ${nodes.length === 1 ? "market" : "markets"}`;
  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        className={styles.svg}
      >
        <defs>
          <radialGradient id="hero-fade" cx="50%" cy="48%" r="58%">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.7" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="hero-mask">
            <rect width={W} height={H} fill="url(#hero-fade)" />
          </mask>
          <radialGradient id="hero-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={SIGNAL} stopOpacity="0.16" />
            <stop offset="1" stopColor={SIGNAL} stopOpacity="0" />
          </radialGradient>
        </defs>
        <g mask="url(#hero-mask)" stroke={SLATE} strokeOpacity=".1">
          {Array.from({ length: 16 }, (_, i) => {
            const x = -120 + i * 44;
            return <path key={i} d={`M${x} ${H + 20}L${x + 220} -20`} />;
          })}
        </g>
        <ellipse
          cx={CX}
          cy={CY}
          rx={RX}
          ry={RY}
          fill="none"
          stroke={SLATE}
          strokeOpacity=".24"
          strokeDasharray="2 7"
        />
        <ellipse
          cx={CX}
          cy={CY}
          rx={RX * 0.62}
          ry={RY * 0.62}
          fill="none"
          stroke={SLATE}
          strokeOpacity=".1"
        />
        <ellipse cx={CX} cy={CY} rx="150" ry="96" fill="url(#hero-glow)" />
        <g
          className={styles.motif}
          transform={`translate(${CX - 160} ${CY - 87}) scale(1.4545)`}
        >
          <EventMotif motif={motif} />
        </g>
        {arcs.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={SIGNAL}
            strokeOpacity=".55"
            strokeWidth="1.3"
            strokeDasharray="3 5"
          />
        ))}
        {nodes.map((n, i) => {
          const s = marketState(n.arena, now);
          const fill =
            s.tone === "live"
              ? SAGE
              : s.tone === "open"
                ? INK
                : s.tone === "done"
                  ? PAPER
                  : INK;
          const stroke =
            s.tone === "live" ? SAGE : s.tone === "quiet" ? SLATE : PAPER;
          return (
            <g
              key={n.arena.id}
              className={styles.node}
              style={{ animationDelay: `${120 + i * 70}ms` }}
            >
              {n.arena.marketDimension === "correlation" ? (
                <rect
                  x={n.x - 6}
                  y={n.y - 6}
                  width="12"
                  height="12"
                  transform={`rotate(45 ${n.x} ${n.y})`}
                  fill={INK}
                  stroke={SIGNAL}
                  strokeWidth="1.5"
                />
              ) : (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r="6.5"
                  fill={fill}
                  stroke={stroke}
                  strokeOpacity={s.tone === "quiet" ? 0.7 : 0.9}
                  strokeDasharray={s.tone === "quiet" ? "2.5 2.5" : undefined}
                  strokeWidth="1.5"
                />
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className={styles.legend}>
        <span>
          <i className={styles.open} /> Funding open
        </span>
        <span>
          <i className={styles.live} /> Trading
        </span>
        <span>
          <i className={styles.quiet} /> Needs a pool
        </span>
        <span>
          <i className={styles.combo} /> Combination
        </span>
      </figcaption>
    </figure>
  );
}
