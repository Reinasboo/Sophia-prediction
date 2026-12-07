import type { Arena } from "@/lib/domain";

/**
 * Event motifs for market illustrations. Each is a hairline drawing in a 220×120 box, in the
 * same language as the rest of Sophia's art: paper and slate strokes, one coral mark for the
 * thing the market is asking about. The motif is chosen from the question itself, so a
 * football bet shows a pitch and a rate decision shows a rate path.
 */
export type Motif =
  | "sport"
  | "ballot"
  | "rates"
  | "trade"
  | "tech"
  | "screen"
  | "gaming"
  | "weather"
  | "candles"
  | "calendar";

const PAPER = "#f1efe9",
  SLATE = "#a2a1a9",
  SIGNAL = "#ff8b70",
  INK = "#151517";

const RULES: [Motif, RegExp][] = [
  [
    "weather",
    /\b(rain|snow|temperature|weather|storm|hurricane|heatwave|°[cf])\b/,
  ],
  [
    "gaming",
    /\b(game awards|esports|steam|playstation|xbox|nintendo|gta|speedrun|twitch)\b/,
  ],
  [
    "screen",
    /\b(film|movie|box office|gross(es)?|theaters?|cinemas?|premieres?|album|song|spotify|grammy|oscars?|awards?|netflix|series|season finale|concert|tour|billboard)\b/,
  ],
  [
    "candles",
    /\b(btc|bitcoin|eth|ether|ethereum|sol|solana|crypto|gold|silver|oil|stocks?|shares|nasdaq|s&p|dow|ttwo|yields?)\b|\$\s?\d/,
  ],
  [
    "sport",
    /\b(win|beat|draw|match|goals?|league|cup|final|derby|nba|nfl|premier|champions|f1|grand prix|tennis|ufc|boxing|knockout|marathon|olympic|world cup|arsenal|chelsea|liverpool|madrid|barcelona|lakers|celtics)\b/,
  ],
  [
    "ballot",
    /\b(election|vote|votes|senate|congress|parliament|president|prime minister|ballot|poll|referendum|governor|impeach|bill|veto)\b/,
  ],
  [
    "rates",
    /\b(fed|fomc|rates?|inflation|cpi|gdp|payrolls?|jobs report|unemployment|ecb|bank of england|treasury|yields?|recession|basis points?)\b/,
  ],
  [
    "trade",
    /\b(tariffs?|trade|exports?|imports?|shipping|maritime|sanctions?|yuan|customs|port|freight)\b/,
  ],
  [
    "tech",
    /\b(ai|openai|anthropic|apple|google|nvidia|chips?|launch(es|ed)?|software release|ios|android|iphone|gpu|starship|spacex|model|app store|software)\b/,
  ],
];
const BY_CATEGORY: Record<string, Motif> = {
  Sports: "sport",
  Politics: "ballot",
  Economics: "rates",
  Crypto: "candles",
  Technology: "tech",
  Culture: "screen",
  Gaming: "gaming",
};

export function motifFor(
  arena: Pick<Arena, "title" | "description" | "category">,
): Motif {
  const text = `${arena.title} ${arena.description || ""}`.toLowerCase();
  for (const [motif, pattern] of RULES) if (pattern.test(text)) return motif;
  return BY_CATEGORY[arena.category] || "calendar";
}

export const MOTIF_LABEL: Record<Motif, string> = {
  sport: "a match",
  ballot: "a vote",
  rates: "a rate decision or economic release",
  trade: "trade between countries",
  tech: "a technology release",
  screen: "a film, show or music release",
  gaming: "a gaming event",
  weather: "the weather",
  candles: "a price moving against a threshold",
  calendar: "a dated event",
};

const line = {
  fill: "none",
  stroke: PAPER,
  strokeOpacity: 0.55,
  strokeWidth: 1.3,
} as const;
const faint = {
  fill: "none",
  stroke: SLATE,
  strokeOpacity: 0.45,
  strokeWidth: 1.1,
} as const;
const accent = {
  fill: "none",
  stroke: SIGNAL,
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function hex(cx: number, cy: number, r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

export function EventMotif({ motif }: { motif: Motif }) {
  switch (motif) {
    case "sport":
      return (
        <g>
          <rect x="10" y="12" width="200" height="96" rx="2" {...line} />
          <path d="M110 12V108" {...line} />
          <circle cx="110" cy="60" r="16" {...line} />
          <rect x="10" y="36" width="28" height="48" {...faint} />
          <rect x="182" y="36" width="28" height="48" {...faint} />
          <path d="M6 50v20M214 50v20" {...line} strokeWidth="2.4" />
          <path d="M110 60Q140 18 168 40" {...accent} strokeDasharray="3 4" />
          <circle cx="170" cy="42" r="4.5" fill={SIGNAL} />
        </g>
      );
    case "ballot":
      return (
        <g>
          <rect x="58" y="56" width="104" height="54" rx="4" {...line} />
          <path
            d="M84 56h52"
            stroke={PAPER}
            strokeOpacity=".7"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <g transform="rotate(-8 110 40)">
            <rect
              x="92"
              y="14"
              width="38"
              height="48"
              rx="2"
              fill={INK}
              stroke={PAPER}
              strokeOpacity=".7"
              strokeWidth="1.3"
            />
            <path d="M100 36l7 7 14-16" {...accent} />
          </g>
          <path
            d="M20 110V84M32 110V70M44 110V92"
            {...faint}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M176 110V78M188 110V88M200 110V66"
            {...faint}
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      );
    case "rates":
      return (
        <g>
          <path d="M14 110H208M14 110V14" {...faint} />
          <path d="M20 34H58V48H96V62H134V62" {...line} />
          {[
            [58, 34],
            [96, 48],
            [134, 62],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill={PAPER} fillOpacity=".7" />
          ))}
          <path d="M134 62H168V80H204" {...accent} strokeDasharray="4 4" />
          <circle
            cx="168"
            cy="80"
            r="5"
            fill={INK}
            stroke={SIGNAL}
            strokeWidth="1.6"
          />
        </g>
      );
    case "trade":
      return (
        <g>
          <circle cx="104" cy="62" r="48" {...line} />
          <ellipse cx="104" cy="62" rx="20" ry="48" {...faint} />
          <ellipse cx="104" cy="62" rx="38" ry="48" {...faint} />
          <path d="M56 62H152M62 38H146M62 86H146" {...faint} />
          <path d="M72 46Q104 -6 140 76" {...accent} />
          <circle cx="72" cy="46" r="3.5" fill={PAPER} />
          <circle cx="140" cy="76" r="4.5" fill={SIGNAL} />
          <g {...line}>
            <rect x="168" y="88" width="34" height="14" />
            <rect x="168" y="74" width="34" height="14" />
            <rect x="184" y="60" width="18" height="14" />
          </g>
        </g>
      );
    case "tech":
      return (
        <g>
          <rect x="70" y="20" width="80" height="80" rx="7" {...line} />
          <rect
            x="91"
            y="41"
            width="38"
            height="38"
            rx="3"
            fill={INK}
            stroke={SIGNAL}
            strokeWidth="1.6"
          />
          <circle cx="110" cy="60" r="4" fill={SIGNAL} />
          <g {...faint}>
            {[0, 1, 2, 3, 4].map((i) => {
              const p = 80 + i * 15;
              return (
                <path
                  key={i}
                  d={`M${p} 8V20M${p} 100V112M58 ${p - 20}H70M150 ${p - 20}H162`}
                />
              );
            })}
          </g>
        </g>
      );
    case "screen":
      return (
        <g>
          <rect x="16" y="28" width="188" height="66" rx="3" {...line} />
          <g fill={PAPER} fillOpacity=".35">
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i}>
                <rect x={22 + i * 15.5} y="32" width="7" height="5" rx="1" />
                <rect x={22 + i * 15.5} y="85" width="7" height="5" rx="1" />
              </g>
            ))}
          </g>
          <rect x="28" y="43" width="50" height="36" {...faint} />
          <rect
            x="85"
            y="43"
            width="50"
            height="36"
            fill={INK}
            stroke={PAPER}
            strokeOpacity=".7"
            strokeWidth="1.3"
          />
          <rect x="142" y="43" width="50" height="36" {...faint} />
          <path d="M104 52l14 9-14 9z" fill={SIGNAL} />
        </g>
      );
    case "gaming":
      return (
        <g>
          {[
            [110, 60],
            [80, 43],
            [140, 43],
            [80, 77],
            [140, 77],
            [50, 60],
            [170, 60],
          ].map(([x, y], i) => (
            <polygon
              key={i}
              points={hex(x, y, 18)}
              fill={i === 2 ? SIGNAL : "none"}
              fillOpacity={i === 2 ? 0.16 : 0}
              stroke={i === 2 ? SIGNAL : i === 0 ? PAPER : SLATE}
              strokeOpacity={i === 2 ? 1 : i === 0 ? 0.6 : 0.45}
              strokeWidth={i === 2 ? 1.6 : 1.2}
            />
          ))}
          <circle cx="140" cy="43" r="4" fill={SIGNAL} />
        </g>
      );
    case "weather":
      return (
        <g>
          <circle cx="140" cy="38" r="18" {...accent} />
          <path d="M140 12v-6M166 38h6M158 20l4-4" {...accent} />
          <path
            d="M58 82h92a20 20 0 0 0 0-40 28 28 0 0 0-54-6 22 22 0 0 0-38 14 16 16 0 0 0 0 32z"
            fill={INK}
            stroke={PAPER}
            strokeOpacity=".7"
            strokeWidth="1.3"
          />
          <path
            d="M72 92l-6 14M96 92l-6 14M120 92l-6 14M144 92l-6 14"
            {...faint}
            strokeLinecap="round"
          />
        </g>
      );
    case "candles":
      return (
        <g>
          <path d="M14 110H208" {...faint} />
          <path
            d="M14 46H208"
            stroke={SIGNAL}
            strokeOpacity=".7"
            strokeWidth="1.2"
            strokeDasharray="2 5"
          />
          {[
            [30, 74, 92, 66, 100, false],
            [54, 70, 84, 60, 92, true],
            [78, 60, 76, 52, 84, true],
            [102, 64, 80, 56, 88, false],
            [126, 52, 68, 44, 76, true],
            [150, 56, 66, 50, 72, false],
            [174, 42, 58, 34, 64, true],
          ].map(([x, top, bottom, high, low, up], i) => (
            <g key={i}>
              <path d={`M${x} ${high}V${low}`} {...faint} />
              <rect
                x={(x as number) - 6}
                y={top as number}
                width="12"
                height={(bottom as number) - (top as number)}
                rx="1.5"
                fill={i === 6 ? SIGNAL : up ? PAPER : INK}
                fillOpacity={i === 6 ? 1 : up ? 0.55 : 1}
                stroke={i === 6 ? SIGNAL : PAPER}
                strokeOpacity={i === 6 ? 1 : 0.55}
                strokeWidth="1.2"
              />
            </g>
          ))}
        </g>
      );
    default:
      return (
        <g>
          <rect x="66" y="14" width="88" height="94" rx="7" {...line} />
          <path d="M66 36H154" {...line} />
          <path
            d="M88 8v12M132 8v12"
            {...line}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <g fill={PAPER} fillOpacity=".4">
            {Array.from({ length: 12 }, (_, i) => (
              <circle
                key={i}
                cx={82 + (i % 4) * 19}
                cy={52 + Math.floor(i / 4) * 18}
                r="2.2"
              />
            ))}
          </g>
          <circle cx="120" cy="70" r="9" {...accent} />
        </g>
      );
  }
}
