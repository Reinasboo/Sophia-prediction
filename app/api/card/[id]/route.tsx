import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { NextRequest, NextResponse } from "next/server";
import { readState } from "@/lib/store";
import { validCardSignature } from "@/lib/chat-bets";
import { betCard, usdcLabel, type BetSide } from "@/lib/bet-card";
export const runtime = "nodejs";

const INK = "#111113",
  PAPER = "#f1efe9",
  SLATE = "#a2a1a9",
  SIGNAL = "#ff8b70",
  SAGE = "#a9c9b1",
  HAIR = "#2e2e33";

let assets: Promise<{ manrope: Buffer; dm: Buffer; logo: string }> | undefined;
function loadAssets() {
  assets ??= (async () => {
    const root = process.cwd();
    const [manrope, dm, logo] = await Promise.all([
      readFile(join(root, "public/fonts/manrope-600.ttf")),
      readFile(join(root, "public/fonts/dm-sans-400.ttf")),
      readFile(join(root, "public/brand/logos/sophia-symbol-signal.svg"), "utf8"),
    ]);
    return {
      manrope,
      dm,
      logo: `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`,
    };
  })();
  return assets;
}

const sightlines = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${Array.from(
    { length: 12 },
    (_, i) =>
      `<path d="M${560 + i * 52} 700 L${900 + i * 52} -70" stroke="${SLATE}" stroke-opacity="0.11" stroke-width="1.2"/>`,
  ).join("")}</svg>`,
).toString("base64")}`;

function Side({
  label,
  side,
  colour,
  align,
}: {
  label: string;
  side: BetSide;
  colour: string;
  align: "flex-start" | "flex-end";
}) {
  const names = side.names.join(", ") + (side.people > side.names.length ? ` and ${side.people - side.names.length} more` : "");
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align, gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 12, height: 12, borderRadius: 6, background: colour }} />
        <div style={{ fontSize: 24, fontWeight: 600, color: colour, fontFamily: "Manrope" }}>{label}</div>
      </div>
      <div style={{ fontSize: 44, fontWeight: 600, color: PAPER, fontFamily: "Manrope", letterSpacing: -1 }}>
        {side.people ? usdcLabel(side.atomic) : "No one yet"}
      </div>
      <div style={{ fontSize: 22, color: SLATE }}>{side.people ? names : "Be the first to back it"}</div>
    </div>
  );
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!validCardSignature(id, req.nextUrl.searchParams.get("s") || ""))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const state = await readState();
  const arena = state.arenas.find((a) => a.id === id && !a.sample);
  if (!arena) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const card = betCard(state, arena);
  const { manrope, dm, logo } = await loadAssets();
  const titleSize = card.title.length < 50 ? 64 : card.title.length < 90 ? 54 : 44;
  const yesWidth = card.yesShare === null ? 0 : Math.max(0.03, Math.min(0.97, card.yesShare));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: INK,
          color: PAPER,
          fontFamily: "DM Sans",
          padding: "54px 64px 46px",
          position: "relative",
        }}
      >
        <img src={sightlines} width={1200} height={630} style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <img src={logo} width={44} height={44} />
            <div style={{ fontFamily: "Manrope", fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>sophia</div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: SLATE,
              border: `1px solid ${HAIR}`,
              borderRadius: 999,
              padding: "8px 18px",
            }}
          >
            {`A bet in ${card.group}`}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 40,
            fontFamily: "Manrope",
            fontSize: titleSize,
            fontWeight: 600,
            lineHeight: 1.08,
            letterSpacing: -titleSize * 0.03,
            maxWidth: 1040,
          }}
        >
          {card.title}
        </div>
        <div style={{ display: "flex", flex: 1 }} />
        <div
          style={{
            display: "flex",
            width: "100%",
            height: 18,
            borderRadius: 9,
            overflow: "hidden",
            background: card.yesShare === null ? "#26262a" : SIGNAL,
          }}
        >
          {card.yesShare !== null && (
            <div style={{ width: `${yesWidth * 100}%`, height: "100%", background: SAGE }} />
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 22 }}>
          <Side label="YES" side={card.yes} colour={SAGE} align="flex-start" />
          <Side label="NO" side={card.no} colour={SIGNAL} align="flex-end" />
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 30,
            paddingTop: 18,
            borderTop: `1px solid ${HAIR}`,
            fontSize: 21,
            color: SLATE,
          }}
        >
          <div style={{ display: "flex", gap: 24 }}>
            <div style={{ color: PAPER }}>{card.status}</div>
            <div>{card.closes}</div>
          </div>
          <div>USDC on Solana devnet</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Manrope", data: manrope, weight: 600, style: "normal" },
        { name: "DM Sans", data: dm, weight: 400, style: "normal" },
      ],
      headers: { "Cache-Control": "public, max-age=60, s-maxage=60" },
    },
  );
}
