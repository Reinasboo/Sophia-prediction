export { BrandSymbol as Mark } from "./brand-logo";
export function Orbit() {
  return (
    <svg className="orbit-art" viewBox="0 0 600 400" aria-hidden="true">
      <defs>
        <radialGradient id="orb">
          <stop offset="0" stopColor="#ff9a84" />
          <stop offset=".45" stopColor="#ff674c" />
          <stop offset=".82" stopColor="#cc3b27" />
          <stop offset="1" stopColor="#4a211c" />
        </radialGradient>
        <linearGradient id="ring" x1="0" x2="1">
          <stop stopColor="#44312c" />
          <stop offset=".5" stopColor="#ff9b81" />
          <stop offset="1" stopColor="#4d2620" />
        </linearGradient>
        <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M28 0H0V28" fill="none" stroke="#40332d" strokeWidth=".4" />
        </pattern>
      </defs>
      <rect width="600" height="400" fill="url(#grid)" opacity=".5" />
      <g transform="translate(320 210) rotate(-27)">
        <ellipse
          rx="235"
          ry="78"
          fill="none"
          stroke="url(#ring)"
          strokeWidth="1.3"
        />
        <ellipse
          rx="195"
          ry="125"
          fill="none"
          stroke="#57413a"
          strokeDasharray="3 7"
        />
        <ellipse rx="146" ry="185" fill="none" stroke="#50372f" />
        <circle r="110" fill="url(#orb)" />
        <g stroke="#692b22" opacity=".5" fill="none">
          <ellipse rx="110" ry="32" />
          <ellipse rx="110" ry="65" />
          <ellipse rx="32" ry="110" />
          <ellipse rx="65" ry="110" />
          <path d="M-110 0h220M0-110v220" />
        </g>
        <path
          d="M-235 0a235 78 0 0 0 470 0"
          stroke="url(#ring)"
          strokeWidth="3"
          fill="none"
        />
        <circle cx="-205" cy="38" r="12" fill="#eac9ba" />
        <circle cx="164" cy="-55" r="6" fill="#ff7657" />
        <circle cx="35" cy="-179" r="5" fill="#a2a28d" />
      </g>
      <g fontFamily="monospace" fontSize="10" fill="#c7a79b" letterSpacing="2">
        <text x="100" y="76">
          COLLECTIVE INTELLIGENCE
        </text>
        <text x="400" y="350">
          THE NEXT CHAPTER
        </text>
      </g>
    </svg>
  );
}
export function ArenaArt({
  kind,
  large = false,
}: {
  kind: string;
  large?: boolean;
}) {
  const networkKind = kind.startsWith("network-") ? kind.slice(8) : null;
  const color =
    networkKind === "event"
      ? "#e5a26e"
      : networkKind === "action"
        ? "#8eb8ac"
        : networkKind === "consequence"
          ? "#d7bc75"
          : networkKind === "correlation"
            ? "#a9a0d5"
            : kind === "bitcoin"
              ? "#d78e2c"
              : kind === "solana"
                ? "#b7b4df"
                : kind === "ethereum"
                  ? "#8b93ce"
                  : kind === "stadium"
                    ? "#a2b8a2"
                    : kind === "ai"
                      ? "#b6b7a7"
                      : "#c5aa87";
  return (
    <div
      className={`arena-art art-${kind} ${large ? "large" : ""}`}
      style={{ "--art-color": color } as React.CSSProperties}
    >
      <svg viewBox="0 0 400 210" aria-hidden="true">
        <defs>
          <pattern
            id={`p-${kind}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path d="M20 0H0V20" fill="none" stroke={color} strokeWidth=".4" />
          </pattern>
        </defs>
        <rect width="400" height="210" fill={`url(#p-${kind})`} opacity=".16" />
        {networkKind === "event" ? (
          <g transform="translate(205 105)">
            <path
              d="M-145-54h190l32 30v104h-222z"
              fill="#242a2a"
              stroke={color}
              strokeWidth="2"
            />
            <path
              d="M45-54v31h32M-112-28h88m-88 22h127m-127 22h116m-116 22h71"
              stroke="#f0d8c5"
              strokeOpacity=".7"
              strokeWidth="2"
            />
            <path
              d="M78-4h86M102 22h62M122 48h42"
              stroke={color}
              strokeWidth="2"
            />
            <circle cx="89" cy="-4" r="5" fill={color} />
            <circle cx="111" cy="22" r="5" fill={color} />
            <circle cx="130" cy="48" r="5" fill={color} />
            <path d="M91 1 107 17m8 9 11 17" stroke={color} strokeWidth="1.5" />
            <path d="M-132 94h270" stroke="#e9cdb9" strokeOpacity=".4" />
          </g>
        ) : networkKind === "action" ? (
          <g transform="translate(200 105)">
            <circle
              cx="-91"
              cy="0"
              r="54"
              fill="#263331"
              stroke={color}
              strokeWidth="2"
            />
            <circle
              cx="91"
              cy="0"
              r="54"
              fill="#263331"
              stroke={color}
              strokeWidth="2"
            />
            <path
              d="M-57-7h113l-15-15m15 15-15 15M57 31H-56l15-15m-15 15 15 15"
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M-106-4h30m-15-15v30M78-12h27m-13-13v27"
              stroke="#e1e5d9"
              strokeWidth="2"
              opacity=".8"
            />
            <circle cx="0" cy="-73" r="7" fill="#f1dbc7" />
            <circle cx="0" cy="73" r="7" fill={color} />
            <path
              d="M0-66v31m0 60v-16"
              stroke="#ddd5c8"
              strokeDasharray="3 5"
            />
          </g>
        ) : networkKind === "consequence" ? (
          <g transform="translate(200 105)">
            <path
              d="M-143 64V-48M-143 64h286"
              stroke="#e1d4ba"
              strokeOpacity=".6"
            />
            <path
              d="m-124 35 39-18 34 11 37-45 34 15 37-38 42 8"
              fill="none"
              stroke={color}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="m-124 48 51-9 38 3 40-14 40 3 43-14 38 7"
              fill="none"
              stroke="#d5c8ab"
              strokeWidth="2"
              strokeDasharray="5 6"
            />
            <circle
              cx="57"
              cy="-55"
              r="13"
              fill="#d0a752"
              stroke="#ffe09c"
              strokeWidth="2"
            />
            <path
              d="M57-64v18m-6-13h9a4 4 0 0 1 0 8h-7a4 4 0 0 0 0 8h10"
              stroke="#fff1cb"
              strokeWidth="1.6"
              fill="none"
            />
            <circle cx="-51" cy="-20" r="5" fill={color} />
            <circle cx="99" cy="-38" r="5" fill={color} />
          </g>
        ) : networkKind === "correlation" ? (
          <g transform="translate(200 105)">
            <path d="M-142-62h284v124h-284z" fill="#232630" stroke="#77718f" />
            <path
              d="M-126 37 126-38M-126-36 126 40"
              stroke="#d9d4df"
              strokeOpacity=".13"
              strokeDasharray="4 6"
            />
            <path
              d="m-120 28 44-16 45 21 39-32 48 14 44-34 42-8"
              fill="none"
              stroke="#e8bd76"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="m-120-25 45 9 42-23 45 20 43-12 49 25 38 19"
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="1"
              cy="1"
              r="6"
              fill="#f1ecdf"
              stroke={color}
              strokeWidth="2"
            />
            <path d="M-120 74h88m64 0h88" stroke="#aaa4bd" strokeWidth="1.5" />
            <circle cx="-120" cy="74" r="3" fill="#e8bd76" />
            <circle cx="120" cy="74" r="3" fill={color} />
          </g>
        ) : kind === "bitcoin" ? (
          <g transform="translate(205 105) rotate(-18)">
            <circle r="77" fill="#9b5c20" />
            <circle r="70" fill="#ce8a34" stroke="#edbf6c" strokeWidth="2" />
            <circle r="60" fill="none" stroke="#f2c676" strokeDasharray="2 4" />
            <text
              x="-27"
              y="33"
              fontSize="96"
              fill="#f6ce8c"
              fontFamily="Arial"
              fontWeight="bold"
            >
              ₿
            </text>
            <path
              d="M-125-40h32m190 85h40M-130 60h14m213-125h25"
              stroke="#ad7841"
            />
          </g>
        ) : kind === "solana" ? (
          <g transform="translate(135 55) rotate(-8 65 50)">
            <path
              d="M20 0h122l-23 22H-3Zm-23 40h122l23 22H20Zm23 40h122l-23 22H-3Z"
              fill="#bdb8e7"
            />
            <path
              d="M-25-15h180v132H-25Z"
              fill="none"
              stroke="#7f7b9c"
              strokeDasharray="2 6"
            />
          </g>
        ) : kind === "ethereum" ? (
          <g transform="translate(200 105)">
            <path d="M0-82 51 2 0 29-51 2Z" fill="#9da7e9" />
            <path d="m0 39 51-28L0 86-51 11Z" fill="#6a73b2" />
            <path d="M0-82v111L51 2Z" fill="#737dbf" />
          </g>
        ) : kind === "stadium" ? (
          <g transform="translate(200 108) rotate(-10)">
            <ellipse
              rx="142"
              ry="77"
              fill="#29392e"
              stroke="#718374"
              strokeWidth="12"
            />
            <ellipse
              rx="123"
              ry="60"
              fill="#3a5741"
              stroke="#a5b6a4"
              strokeWidth="3"
            />
            <rect
              x="-80"
              y="-37"
              width="160"
              height="74"
              fill="#56744d"
              stroke="#a3b798"
            />
            <path
              d="M0-37v74m-80-52h25v30h-25m160-30H55v30h25"
              fill="none"
              stroke="#a3b798"
            />
            <circle r="16" fill="none" stroke="#a3b798" />
          </g>
        ) : kind === "ai" ? (
          <g transform="translate(200 105)">
            {Array.from({ length: 12 }, (_, i) => (
              <ellipse
                key={i}
                rx={70}
                ry={28}
                fill="none"
                stroke="#b4b9a3"
                opacity=".7"
                transform={`rotate(${i * 15})`}
              />
            ))}
            <circle r="8" fill="#d7dcc5" />
          </g>
        ) : kind === "gaming" ? (
          <g transform="translate(200 108)">
            <path
              d="M-68-35Q-88-35-96 28q-6 35 20 28l39-24h74l39 24q26 7 20-28L85-11Q81-35 62-35Z"
              fill="#73628b"
              stroke="#b5a5d2"
              strokeWidth="3"
            />
            <path d="M-60-10v38m-19-19h38" stroke="#d1c7e1" strokeWidth="8" />
            <circle cx="56" cy="2" r="7" fill="#e6b5a1" />
            <circle cx="71" cy="17" r="7" fill="#b2cab1" />
          </g>
        ) : (
          <g fill="#a38a68" stroke="#d3b78e" strokeWidth="1">
            <path d="m100 65 100-43 100 43Z" />
            {[115, 157, 199, 241, 283].map((x) => (
              <path key={x} d={`M${x} 70h18v95h-18Z`} />
            ))}
            <path d="M90 169h220v13H90Zm-10 16h240v10H80Z" />
          </g>
        )}
      </svg>
      <span className="art-caption">
        {networkKind === "event"
          ? "EVENT / THE POLICY AT THE CENTRE"
          : networkKind === "action"
            ? "RESPONSE / WHAT HAPPENS NEXT"
            : networkKind === "consequence"
              ? "CONSEQUENCE / FOLLOW THE SIGNAL"
              : networkKind === "correlation"
                ? "COMBINATION / TWO OUTCOMES, ONE THESIS"
                : kind === "bitcoin"
                  ? "BTC / THE CONVICTION TRADE"
                  : kind === "solana"
                    ? "SOL / THE NEXT FRONTIER"
                    : kind === "stadium"
                      ? "FOOTBALL / EVERY POINT MATTERS"
                      : kind === "ai"
                        ? "TECHNOLOGY / THE OPEN QUESTION"
                        : kind === "ethereum"
                          ? "ETH / THE SECOND CHAPTER"
                          : kind === "gaming"
                            ? "FRIENDS / GAME ON"
                            : "MACRO / A WORLD IN MOTION"}
      </span>
    </div>
  );
}
