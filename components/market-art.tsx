"use client";
import type { Arena } from "@/lib/domain";
import {
  networkMembers,
  networkRoot,
  type MarketDimension,
} from "@/lib/market-network";

/**
 * Card illustration drawn from the market's own data, in one visual language:
 * the brand's sightlines behind hairline strokes, with a single coral mark for "this market".
 *
 * - A connected market shows its network in miniature, with its own node lit.
 * - A combination shows the source markets bracketed into it.
 * - A standalone price market shows a path against its threshold; any other standalone
 *   market shows a lone event with the branches it could grow.
 * - The baseline shows how much of the market's lifetime has passed.
 */
const W = 400,
  H = 150;
const INK = "#151517",
  SLATE = "#a2a1a9",
  PAPER = "#f1efe9",
  SIGNAL = "#ff8b70",
  SAGE = "#a9c9b1";
const COLUMN_ORDER: MarketDimension[] = [
  "event",
  "action",
  "consequence",
  "correlation",
];

function seed(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}

type Node = { id: string; x: number; y: number; arena: Arena };

function layoutNetwork(root: Arena, members: Arena[]) {
  const nodes: Node[] = [{ id: root.id, x: 62, y: 70, arena: root }];
  const columns = COLUMN_ORDER.map((d) =>
    members.filter(
      (a) => a.id !== root.id && (a.marketDimension || "event") === d,
    ),
  ).filter((c) => c.length);
  const left = 150,
    right = 352;
  columns.forEach((column, ci) => {
    const x =
      columns.length === 1
        ? (left + right) / 2
        : left + ((right - left) * ci) / (columns.length - 1);
    const shown = column.slice(0, 5);
    shown.forEach((arena, i) => {
      const y =
        shown.length === 1 ? 70 : 26 + ((114 - 26) * i) / (shown.length - 1);
      nodes.push({ id: arena.id, x, y, arena });
    });
  });
  return nodes;
}

const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const mid = (a.x + b.x) / 2;
  return `M${a.x} ${a.y}C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`;
};

function NetworkSubject({
  arena,
  root,
  members,
}: {
  arena: Arena;
  root: Arena;
  members: Arena[];
}) {
  const nodes = layoutNetwork(root, members);
  const at = (id: string) => nodes.find((n) => n.id === id);
  const rootNode = nodes[0];
  const edges: { d: string; dashed: boolean; lit: boolean }[] = [];
  for (const n of nodes.slice(1)) {
    const legs = n.arena.correlation?.legs
      .map((l) => at(l.arenaId))
      .filter((v): v is Node => !!v);
    if (legs?.length) {
      for (const leg of legs)
        edges.push({
          d: curve({ x: leg.x + 5, y: leg.y }, { x: n.x - 7, y: n.y }),
          dashed: true,
          lit: n.id === arena.id || leg.id === arena.id,
        });
    } else
      edges.push({
        d: curve({ x: rootNode.x + 9, y: rootNode.y }, { x: n.x - 6, y: n.y }),
        dashed: false,
        lit: n.id === arena.id,
      });
  }
  return (
    <g>
      {edges
        .sort((a, b) => Number(a.lit) - Number(b.lit))
        .map((e, i) => (
          <path
            key={i}
            d={e.d}
            fill="none"
            stroke={e.lit ? SIGNAL : SLATE}
            strokeOpacity={e.lit ? 0.85 : 0.38}
            strokeWidth={e.lit ? 1.5 : 1.1}
            strokeDasharray={e.dashed ? "3 4" : undefined}
          />
        ))}
      {nodes.map((n, i) => {
        const self = n.id === arena.id;
        const isRoot = i === 0;
        return (
          <g key={n.id} transform={`translate(${n.x} ${n.y})`}>
            {self && <circle r="13" fill={SIGNAL} fillOpacity=".14" />}
            {isRoot ? (
              <>
                <circle
                  r="9"
                  fill={INK}
                  stroke={self ? SIGNAL : PAPER}
                  strokeOpacity={self ? 1 : 0.75}
                  strokeWidth="1.4"
                />
                <circle r="3.5" fill={self ? SIGNAL : PAPER} />
              </>
            ) : n.arena.marketDimension === "correlation" ? (
              <rect
                x="-5"
                y="-5"
                width="10"
                height="10"
                transform="rotate(45)"
                fill={self ? SIGNAL : INK}
                stroke={self ? SIGNAL : PAPER}
                strokeOpacity={self ? 1 : 0.6}
                strokeWidth="1.2"
              />
            ) : (
              <circle
                r={self ? 5.5 : 4}
                fill={self ? SIGNAL : INK}
                stroke={self ? SIGNAL : PAPER}
                strokeOpacity={self ? 1 : 0.6}
                strokeWidth="1.2"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

/**
 * A threshold market, drawn schematically: the dashed strike, the YES zone above it,
 * and a smooth path towards the deadline. It is deliberately not a price history:
 * the card never shows market data that was not observed.
 */
function PriceSubject({ arena, live }: { arena: Arena; live: boolean }) {
  const rand = seed(arena.id);
  const threshold = 64;
  const startY = 104 + rand() * 10,
    endY = 46 + rand() * 30;
  const x0 = 60,
    x1 = W - 70;
  const path = `M${x0} ${startY}C${x0 + 90} ${startY} ${x1 - 120} ${endY} ${x1} ${endY}`;
  return (
    <g>
      <rect
        x={x0}
        y="22"
        width={x1 - x0}
        height={threshold - 22}
        fill={SIGNAL}
        fillOpacity=".05"
      />
      <path
        d={`M${x0} ${threshold}H${x1 + 28}`}
        stroke={SIGNAL}
        strokeOpacity=".75"
        strokeDasharray="2 5"
      />
      <path d={`M${x1} 22V128`} stroke={SLATE} strokeOpacity=".35" />
      <path
        d={path}
        fill="none"
        stroke={PAPER}
        strokeOpacity=".7"
        strokeWidth="1.4"
      />
      <circle cx={x0} cy={startY} r="3.5" fill={PAPER} fillOpacity=".7" />
      <circle
        cx={x1}
        cy={endY}
        r="5.5"
        fill={INK}
        stroke={live ? SAGE : SIGNAL}
        strokeWidth="1.5"
      />
    </g>
  );
}

function LoneEventSubject() {
  const root = { x: 140, y: 70 };
  const ghosts = [
    { x: 270, y: 34 },
    { x: 300, y: 72 },
    { x: 276, y: 112 },
  ];
  return (
    <g>
      {ghosts.map((g, i) => (
        <g key={i}>
          <path
            d={curve({ x: root.x + 13, y: root.y }, { x: g.x - 6, y: g.y })}
            fill="none"
            stroke={SLATE}
            strokeOpacity=".3"
            strokeDasharray="3 5"
          />
          <circle
            cx={g.x}
            cy={g.y}
            r="4"
            fill={INK}
            stroke={SLATE}
            strokeOpacity=".45"
            strokeDasharray="2 2"
          />
        </g>
      ))}
      <circle cx={root.x} cy={root.y} r="24" fill={SIGNAL} fillOpacity=".08" />
      <circle
        cx={root.x}
        cy={root.y}
        r="13"
        fill={INK}
        stroke={SIGNAL}
        strokeWidth="1.5"
      />
      <circle cx={root.x} cy={root.y} r="4.5" fill={SIGNAL} />
    </g>
  );
}

export function MarketArt({
  arena,
  arenas,
  now = Date.now(),
}: {
  arena: Arena;
  arenas: Arena[];
  now?: number;
}) {
  const root = networkRoot(arena, arenas);
  const members = networkMembers(arena, arenas);
  const live = !!arena.marketAddress && !arena.resolution;
  const rand = seed(`${arena.id}:lines`);
  const offset = rand() * 48;
  const start = Date.parse(arena.created),
    end = Date.parse(arena.deadline);
  const elapsed =
    end > start ? Math.max(0, Math.min(1, (now - start) / (end - start))) : 1;
  const priceMarket =
    members.length < 2 &&
    (arena.category === "Crypto" ||
      /\$\s?\d|price|close|above|below|\d+(\.\d+)?%/i.test(arena.title));
  const kind = members.length > 1 ? "network" : priceMarket ? "price" : "lone";
  return (
    <svg
      className="market-art"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={
        kind === "network"
          ? `Position in a network of ${members.length} markets`
          : kind === "price"
            ? "A market on whether a price crosses its threshold by the deadline"
            : "A single event with no connected markets yet"
      }
    >
      <rect width={W} height={H} fill={INK} />
      <g stroke={SLATE} strokeOpacity=".09">
        {Array.from({ length: 9 }, (_, i) => {
          const x = 120 + offset + i * 34;
          return <path key={i} d={`M${x} ${H + 10}L${x + 110} -10`} />;
        })}
      </g>
      {kind === "network" ? (
        <NetworkSubject arena={arena} root={root} members={members} />
      ) : kind === "price" ? (
        <PriceSubject arena={arena} live={live} />
      ) : (
        <LoneEventSubject />
      )}
      {/* Lifetime: elapsed share of the time between creation and the event deadline. */}
      <g transform={`translate(0 ${H - 2})`}>
        <path d={`M0 0H${W}`} stroke={SLATE} strokeOpacity=".22" />
        <path
          d={`M0 0H${(W * elapsed).toFixed(1)}`}
          stroke={live ? SAGE : PAPER}
          strokeOpacity=".7"
          strokeWidth="2"
        />
        <path
          d={`M${Math.max(1.5, W * elapsed).toFixed(1)} -6V0`}
          stroke={live ? SAGE : PAPER}
          strokeOpacity=".85"
          strokeWidth="1.5"
        />
      </g>
    </svg>
  );
}
