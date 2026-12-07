import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import timing from "./demo-timing.json";
import "./style.css";

/*
 * Sophia demo film. Built to DEMO-BRIEF.md: graphite, paper and one coral accent;
 * Manrope display, DM Sans captions; slow push-ins; one callout at a time.
 * Every product image is a capture of the live app or a render from its code.
 */
export const FPS = 30;
const INK = "#111113",
  PAPER = "#f1efe9",
  SLATE = "#a2a1a9",
  SIGNAL = "#ff8b70",
  SAGE = "#a9c9b1",
  HAIR = "#2e2e33";
const ease = Easing.bezier(0.22, 0.7, 0.15, 1);
const f = (s: number) => Math.round(s * FPS);
type Scene = (typeof timing.scenes)[number];
const scene = (id: string) => timing.scenes.find((s) => s.id === id) as Scene;
const cap = (name: string) => staticFile(`demo/captures/${name}`);

const fade = (frame: number, start: number, len = 12) =>
  interpolate(frame, [start, start + len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const fadeOut = (frame: number, end: number, len = 12) =>
  interpolate(frame, [end - len, end], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const rise = (frame: number, start: number, len = 18, distance = 18) =>
  interpolate(frame, [start, start + len], [distance, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/* ---------- Shared pieces ---------- */

function Backdrop({ glow = true }: { glow?: boolean }) {
  return (
    <AbsoluteFill style={{ background: INK }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: 0.09 }}>
        {Array.from({ length: 22 }, (_, i) => (
          <path key={i} d={`M${-300 + i * 110} 1120L${300 + i * 110} -40`} stroke={SLATE} strokeWidth={1.2} />
        ))}
      </svg>
      {glow && (
        <div style={{ position: "absolute", left: -380, bottom: -520, width: 1400, height: 1000, background: "radial-gradient(ellipse, #ff8b7014, transparent 62%)" }} />
      )}
    </AbsoluteFill>
  );
}

type Camera = { scale: number; x: number; y: number };
type Callout = { at: number; x: number; y: number; w: number; h: number; label: string; side?: "below" | "above" | "right" | "left"; until?: number };

/** A captured screen in a floating frame. The camera eases from `from` to `to` over the shot. */
function Device({
  src, iw, ih, frame, length, left, top, width, height, from, to, callouts = [], radius = 14,
}: {
  src: string; iw: number; ih: number; frame: number; length: number;
  left: number; top: number; width: number; height: number;
  from: Camera; to: Camera; callouts?: Callout[]; radius?: number;
}) {
  const p = interpolate(frame, [0, length], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const scale = from.scale + (to.scale - from.scale) * p;
  const fx = from.x + (to.x - from.x) * p, fy = from.y + (to.y - from.y) * p;
  const imgW = width, imgH = (width * ih) / iw;
  const tx = width / 2 - fx * imgW * scale, ty = height / 2 - fy * imgH * scale;
  return (
    <div style={{ position: "absolute", left, top, width, height, borderRadius: radius, overflow: "hidden", border: `1px solid ${HAIR}`, background: "#161618", boxShadow: "0 40px 90px #00000070, 0 2px 0 #ffffff08 inset" }}>
      <div style={{ position: "absolute", width: imgW, height: imgH, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${scale})` }}>
        <Img src={src} style={{ width: imgW, height: imgH, display: "block" }} />
        {callouts.map((c, i) => {
          const o = fade(frame, f(c.at), 10) * (c.until ? fadeOut(frame, f(c.until), 10) : 1);
          if (o <= 0) return null;
          const k = 1 / scale;
          const side = c.side || "below";
          const label: React.CSSProperties = {
            position: "absolute", whiteSpace: "nowrap", background: SIGNAL, color: INK, fontFamily: "DM",
            fontSize: 22 * k, fontWeight: 600, padding: `${7 * k}px ${14 * k}px`, borderRadius: 8 * k,
            ...(side === "below" ? { left: 0, top: `calc(100% + ${12 * k}px)` } : side === "above" ? { left: 0, bottom: `calc(100% + ${12 * k}px)` } : side === "right" ? { left: `calc(100% + ${14 * k}px)`, top: 0 } : { right: `calc(100% + ${14 * k}px)`, top: 0 }),
          };
          return (
            <div key={i} style={{ position: "absolute", left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%`, opacity: o, transform: `scale(${0.97 + 0.03 * o})`, transformOrigin: "center" }}>
              <div style={{ position: "absolute", inset: 0, border: `${2.5 * k}px solid ${SIGNAL}`, borderRadius: 10 * k, boxShadow: `0 0 0 ${6 * k}px #ff8b7022` }} />
              <div style={label}>{c.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** A phone-sized frame for mobile captures. */
function Phone({ src, left, top, height, opacity = 1, y = 0 }: { src: string; left: number; top: number; height: number; opacity?: number; y?: number }) {
  const width = (height * 780) / 1688;
  return (
    <div style={{ position: "absolute", left, top: top + y, width: width + 20, height: height + 20, padding: 10, borderRadius: 46, background: "#1b1b1e", border: `1px solid ${HAIR}`, boxShadow: "0 40px 90px #00000080", opacity }}>
      <Img src={src} style={{ width, height, borderRadius: 36, display: "block" }} />
    </div>
  );
}

function Heading({ frame, at, children, left = 120, top = 150, size = 64, width = 760 }: { frame: number; at: number; children: React.ReactNode; left?: number; top?: number; size?: number; width?: number }) {
  return (
    <div style={{ position: "absolute", left, top, width, fontFamily: "Manrope", fontWeight: 600, fontSize: size, lineHeight: 1.06, letterSpacing: -size * 0.03, color: PAPER, opacity: fade(frame, at, 16), transform: `translateY(${rise(frame, at)}px)` }}>
      {children}
    </div>
  );
}
function Sub({ frame, at, children, left = 120, top = 330, width = 640 }: { frame: number; at: number; children: React.ReactNode; left?: number; top?: number; width?: number }) {
  return (
    <div style={{ position: "absolute", left, top, width, fontFamily: "DM", fontSize: 27, lineHeight: 1.5, color: SLATE, opacity: fade(frame, at, 16), transform: `translateY(${rise(frame, at, 18, 10)}px)` }}>
      {children}
    </div>
  );
}

function Captions() {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const c = timing.scenes.flatMap((s) => s.captions).find((c) => t >= c.start - 0.05 && t < c.end + 0.15);
  if (!c) return null;
  const o = Math.min(1, (t - (c.start - 0.05)) / 0.12, (c.end + 0.15 - t) / 0.12);
  return (
    <div style={{ position: "absolute", left: 96, bottom: 70, maxWidth: 1180, padding: "14px 22px", background: "#111113b8", borderRadius: 10, fontFamily: "DM", fontSize: 34, lineHeight: 1.35, color: PAPER, opacity: o }}>
      {c.text}
    </div>
  );
}

/* ---------- Scenes ---------- */

function Hook({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const words = "One headline is never one question.".split(" ");
  const draw = interpolate(frame, [f(1.2), f(4.2)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill style={{ background: INK }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: 22 }, (_, i) => (
          <path key={i} d={`M${-300 + i * 110} 1120L${300 + i * 110} -40`} stroke={SLATE} strokeOpacity={0.1} strokeWidth={1.2} pathLength={1} strokeDasharray={1} strokeDashoffset={draw} />
        ))}
      </svg>
      <div style={{ position: "absolute", left: 150, top: 400, fontFamily: "Manrope", fontWeight: 600, fontSize: 104, letterSpacing: -3.4, color: PAPER, lineHeight: 1.05 }}>
        {words.map((w, i) => (
          <span key={i} style={{ display: "inline-block", marginRight: 26, opacity: fade(frame, f(0.35) + i * 4, 12), transform: `translateY(${rise(frame, f(0.35) + i * 4, 14, 22)}px)` }}>
            {w}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function Problem({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const apart = interpolate(frame, [f(7.2), f(10.5)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const tiles = [
    { q: "Will China retaliate?", x: 330, y: 250, dx: -170, dy: -90, at: 2.6 },
    { q: "Will the Fed respond?", x: 1210, y: 250, dx: 180, dy: -100, at: 3.6 },
    { q: "Will gold move?", x: 360, y: 700, dx: -190, dy: 110, at: 4.6 },
    { q: "Will the yuan weaken?", x: 1200, y: 700, dx: 190, dy: 120, at: 5.4 },
  ];
  const cx = 960, cy = 520;
  return (
    <AbsoluteFill style={{ opacity: fadeOut(frame, L, 10) }}>
      <Backdrop />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {tiles.map((t, i) => (
          <path key={i} d={`M${cx} ${cy}L${t.x + 190 + t.dx * apart} ${t.y + 45 + t.dy * apart}`} stroke={SLATE} strokeOpacity={0.45 * fade(frame, f(t.at), 10) * (1 - apart)} strokeDasharray="4 8" strokeWidth={1.5} />
        ))}
      </svg>
      <div style={{ position: "absolute", left: cx - 360, top: cy - 85, width: 720, padding: "30px 36px", background: "#1a1a1d", border: `1px solid ${HAIR}`, borderRadius: 16, opacity: fade(frame, f(0.3), 14), boxShadow: "0 30px 80px #00000070" }}>
        <div style={{ fontFamily: "DM", fontSize: 22, color: SIGNAL, marginBottom: 12 }}>Headline</div>
        <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 44, lineHeight: 1.12, letterSpacing: -1.2, color: PAPER }}>U.S. announces new tariffs on Chinese EVs</div>
      </div>
      {tiles.map((t, i) => (
        <div key={i} style={{ position: "absolute", left: t.x + t.dx * apart, top: t.y + t.dy * apart, width: 380, padding: "22px 26px", background: "#18181b", border: `1px solid ${HAIR}`, borderRadius: 12, fontFamily: "Manrope", fontWeight: 600, fontSize: 30, color: PAPER, opacity: fade(frame, f(t.at), 12) * (1 - 0.55 * apart), transform: `translateY(${rise(frame, f(t.at), 16, 14)}px) rotate(${(i % 2 ? 1 : -1) * 2 * apart}deg)` }}>
          {t.q}
          <div style={{ fontFamily: "DM", fontWeight: 400, fontSize: 19, color: SLATE, marginTop: 8, opacity: apart }}>{["Another app", "Not listed", "A separate exchange", "Not listed"][i]}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
}

function Product({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const cut = Math.round(L * 0.56);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 10) * fadeOut(frame, L, 10) }}>
      <Backdrop />
      <Sequence durationInFrames={cut + 12}>
        <AbsoluteFill style={{ opacity: fadeOut(frame, cut + 12, 12) }}>
          <Device src={cap("spotlight.png")} iw={2272} ih={1574} frame={frame} length={cut + 12} left={150} top={90} width={1620} height={810}
            from={{ scale: 0.72, x: 0.5, y: 0.42 }} to={{ scale: 0.8, x: 0.6, y: 0.4 }}
            callouts={[{ at: 2.6, x: 0.565, y: 0.13, w: 0.43, h: 0.5, label: "Its connected markets, by real state", side: "below" }]} />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={cut}>
        <AbsoluteFill style={{ opacity: fade(frame - cut, 0, 12) }}>
          <Device src={cap("grid.png")} iw={2880} ih={1800} frame={frame - cut} length={L - cut} left={150} top={90} width={1620} height={810}
            from={{ scale: 1.0, x: 0.6, y: 0.45 }} to={{ scale: 1.06, x: 0.58, y: 0.5 }}
            callouts={[{ at: 1.0, x: 0.183, y: 0.224, w: 0.253, h: 0.143, label: "Art drawn from each market's own data", side: "below" }]} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
}

function Depth({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const a = Math.round(L * 0.34), b = Math.round(L * 0.68);
  const shot = (start: number, end: number, node: (local: number, len: number) => React.ReactNode) => (
    <Sequence from={start} durationInFrames={end - start + 12}>
      <AbsoluteFill style={{ opacity: fade(frame - start, 0, 12) * fadeOut(frame - start, end - start + 12, 12) }}>{node(frame - start, end - start + 12)}</AbsoluteFill>
    </Sequence>
  );
  return (
    <AbsoluteFill style={{ opacity: fadeOut(frame, L, 10) }}>
      <Backdrop />
      {shot(0, a, (lf, len) => (
        <Device src={cap("fed-evidence.png")} iw={2880} ih={1800} frame={lf} length={len} left={150} top={90} width={1620} height={810}
          from={{ scale: 1.08, x: 0.46, y: 0.4 }} to={{ scale: 1.16, x: 0.47, y: 0.42 }}
          callouts={[{ at: 1.0, x: 0.198, y: 0.168, w: 0.076, h: 0.04, label: "Evidence for each side", side: "right" }]} />
      ))}
      {shot(a, b, (lf, len) => (
        <Device src={cap("fed-network.png")} iw={2880} ih={1800} frame={lf} length={len} left={150} top={90} width={1620} height={810}
          from={{ scale: 1.08, x: 0.46, y: 0.6 }} to={{ scale: 1.14, x: 0.47, y: 0.62 }}
          callouts={[{ at: 1.0, x: 0.195, y: 0.445, w: 0.245, h: 0.165, label: "The event at the centre", side: "right" }]} />
      ))}
      {shot(b, L, (lf, len) => (
        <Device src={cap("combo-rule.png")} iw={2880} ih={1800} frame={lf} length={len} left={150} top={90} width={1620} height={810}
          from={{ scale: 1.1, x: 0.47, y: 0.3 }} to={{ scale: 1.18, x: 0.47, y: 0.33 }}
          callouts={[{ at: 0.7, x: 0.2, y: 0.385, w: 0.555, h: 0.095, label: "What would prove it wrong", side: "below" }]} />
      ))}
    </AbsoluteFill>
  );
}

function Combination({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 10) * fadeOut(frame, L, 10) }}>
      <Backdrop />
      <Device src={cap("combo-rule.png")} iw={2880} ih={1800} frame={frame} length={L} left={150} top={90} width={1620} height={810}
        from={{ scale: 1.12, x: 0.47, y: 0.64 }} to={{ scale: 1.16, x: 0.47, y: 0.65 }}
        callouts={[
          { at: 0.9, x: 0.198, y: 0.81, w: 0.555, h: 0.05, label: "The Fed cuts", side: "above", until: 3.4 },
          { at: 3.4, x: 0.198, y: 0.872, w: 0.555, h: 0.05, label: "And bitcoin holds above $48,000", side: "below" },
        ]} />
    </AbsoluteFill>
  );
}

function Chat({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const swap = f(9.2);
  const bubble = (at: number, name: string, text: React.ReactNode, mono = false) => (
    <div style={{ opacity: fade(frame, f(at), 10), transform: `translateY(${rise(frame, f(at), 14, 12)}px)`, marginBottom: 18 }}>
      <div style={{ fontFamily: "DM", fontSize: 19, color: "#c9c7cd", marginBottom: 6 }}>{name}</div>
      <div style={{ display: "inline-block", maxWidth: 560, padding: "14px 18px", borderRadius: 14, background: "#24242a", fontFamily: mono ? "ui-monospace, Consolas, monospace" : "DM", fontSize: mono ? 22 : 24, color: PAPER, lineHeight: 1.35 }}>{text}</div>
    </div>
  );
  const cardIn = f(5.6);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 10) * fadeOut(frame, L, 10) }}>
      <Backdrop />
      <Heading frame={frame} at={6}>Bets between friends, in the chat.</Heading>
      <Sub frame={frame} at={18} top={330}>
        <span style={{ fontFamily: "ui-monospace, Consolas, monospace", color: PAPER }}>/bet</span> in a Telegram group or Discord channel creates an invite-only USDC market and posts a live card.
      </Sub>
      <div style={{ position: "absolute", left: 120, top: 520, fontFamily: "DM", fontSize: 21, color: SLATE, opacity: fade(frame, f(2), 14) }}>
        Illustrative chat. The card is rendered by Sophia's code.
      </div>
      <div style={{ position: "absolute", left: 960, top: 70, width: 820, height: 930, borderRadius: 26, background: "#151518", border: `1px solid ${HAIR}`, boxShadow: "0 40px 100px #00000080", overflow: "hidden", opacity: fade(frame, 0, 14) }}>
        <div style={{ padding: "22px 28px", borderBottom: `1px solid ${HAIR}`, display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, background: "#2a3a2f", color: SAGE, display: "grid", placeItems: "center", fontFamily: "Manrope", fontWeight: 600, fontSize: 24 }}>5</div>
          <div>
            <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 26, color: PAPER }}>Saturday five-a-side</div>
            <div style={{ fontFamily: "DM", fontSize: 18, color: SLATE }}>6 members</div>
          </div>
        </div>
        <div style={{ padding: "26px 28px" }}>
          {bubble(0.6, "Tunde", "Arsenal will walk this one")}
          {bubble(2.0, "Kemi", "Put your money where your mouth is")}
          {bubble(3.4, "Tunde", "/bet Will Arsenal beat Chelsea on Saturday? | 3d", true)}
          <div style={{ opacity: fade(frame, cardIn, 12), transform: `translateY(${rise(frame, cardIn, 16, 14)}px)` }}>
            <div style={{ fontFamily: "DM", fontSize: 19, color: SIGNAL, marginBottom: 8 }}>Sophia</div>
            <div style={{ position: "relative", width: 640, height: 336, borderRadius: 14, overflow: "hidden", border: `1px solid ${HAIR}` }}>
              <Img src={cap("card-empty.png")} style={{ position: "absolute", width: 640, height: 336 }} />
              <Img src={cap("card-funded.png")} style={{ position: "absolute", width: 640, height: 336, opacity: fade(frame, swap, 6) }} />
            </div>
            <div style={{ marginTop: 10, width: 640, padding: "14px 0", textAlign: "center", borderRadius: 10, background: "#24242a", fontFamily: "DM", fontSize: 22, color: PAPER }}>Join and pick a side</div>
            <div style={{ marginTop: 12, fontFamily: "DM", fontSize: 19, color: SAGE, opacity: fade(frame, swap + 6, 10) }}>Card updated: Tunde, Ada and Kemi are in</div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Wallet({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const second = f(4.0), qr = f(7.4);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 10) * fadeOut(frame, L, 10) }}>
      <Backdrop />
      <Heading frame={frame} at={6}>A Solana wallet, inside Telegram.</Heading>
      <Sub frame={frame} at={18}>Phantom and Solflare connect through their encrypted deep links. Sophia never sees a private key.</Sub>
      <Phone src={cap("wallet-picker.png")} left={980} top={70} height={900} opacity={fade(frame, 0, 14) * (1 - 0.65 * fade(frame, second, 14))} />
      <Phone src={cap("wallet-sheet.png")} left={1380} top={70} height={900} opacity={fade(frame, second, 14)} y={rise(frame, second, 18, 30)} />
      <div style={{ position: "absolute", left: 120, top: 560, width: 760, opacity: fade(frame, qr, 14), transform: `translateY(${rise(frame, qr, 18, 14)}px)` }}>
        <div style={{ borderRadius: 14, overflow: "hidden", border: `1px solid ${HAIR}`, boxShadow: "0 30px 70px #00000070" }}>
          <Img src={cap("wallet-qr.png")} style={{ width: 760, display: "block" }} />
        </div>
        <div style={{ fontFamily: "DM", fontSize: 21, color: SLATE, marginTop: 12 }}>On a computer, scan the code and approve on your phone.</div>
      </div>
    </AbsoluteFill>
  );
}

function Chain({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const steps = [
    { title: "Funding", body: "Friends commit USDC to YES or NO. Commitments set the opening price and seed liquidity.", at: 2.2 },
    { title: "Trading on the pm-AMM", body: "Liquidity follows the deadline, so anyone can buy or sell before it resolves.", at: 4.6 },
    { title: "Settlement", body: "The pool resolves on Solana and winners claim USDC from their own wallet.", at: 8.0 },
  ];
  const curve = interpolate(frame, [f(4.8), f(7.6)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const pts = Array.from({ length: 61 }, (_, i) => {
    const t = i / 60;
    return `${i ? "L" : "M"}${(1060 + t * 640).toFixed(1)} ${(880 - 190 * Math.sqrt(1 - t)).toFixed(1)}`;
  }).join("");
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 10) * fadeOut(frame, L, 10) }}>
      <Backdrop />
      <Heading frame={frame} at={6} width={1400}>Every market runs on PREDICT's pm-AMM, on Solana.</Heading>
      {steps.map((st, i) => (
        <div key={i} style={{ position: "absolute", left: 120 + i * 570, top: 330, width: 520, padding: "30px 32px", borderRadius: 16, background: "#18181b", border: `1px solid ${i === 1 ? "#ff8b7060" : HAIR}`, opacity: fade(frame, f(st.at), 14), transform: `translateY(${rise(frame, f(st.at), 18, 16)}px)` }}>
          <div style={{ fontFamily: "DM", fontSize: 21, color: i === 1 ? SIGNAL : SLATE, marginBottom: 12 }}>{`Step ${i + 1}`}</div>
          <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 36, color: PAPER, letterSpacing: -0.8, marginBottom: 12 }}>{st.title}</div>
          <div style={{ fontFamily: "DM", fontSize: 24, lineHeight: 1.45, color: SLATE }}>{st.body}</div>
        </div>
      ))}
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: fade(frame, f(4.8), 12) }}>
        <path d="M1040 880H1720M1040 880V660" stroke={SLATE} strokeOpacity={0.4} strokeWidth={1.5} />
        <path d={pts} fill="none" stroke={SIGNAL} strokeWidth={3} pathLength={1} strokeDasharray={1} strokeDashoffset={curve} />
        <text x={1700} y={912} textAnchor="end" fill={SLATE} fontFamily="DM" fontSize={20}>deadline</text>
        <text x={1048} y={650} fill={SLATE} fontFamily="DM" fontSize={20}>liquidity</text>
      </svg>
      <div style={{ position: "absolute", left: 120, top: 700, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 40, color: PAPER, opacity: fade(frame, f(5.6), 14) }}>
        L<sub style={{ fontSize: 24 }}>eff</sub> = L<sub style={{ fontSize: 24 }}>0</sub> · √(T − t)
        <div style={{ fontFamily: "DM", fontSize: 23, color: SLATE, marginTop: 14, maxWidth: 760 }}>Liquidity shrinks as the deadline nears, so liquidity providers are not wiped out at resolution.</div>
      </div>
    </AbsoluteFill>
  );
}

function Proof({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  const L = f(s.length);
  const cut = Math.round(L * 0.5);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 10) * fadeOut(frame, L, 10) }}>
      <Backdrop />
      <Sequence durationInFrames={cut + 12}>
        <AbsoluteFill style={{ opacity: fadeOut(frame, cut + 12, 12) }}>
          <Device src={cap("explorer-pool.png")} iw={2880} ih={1800} frame={frame} length={cut + 12} left={150} top={90} width={1620} height={810}
            from={{ scale: 1.05, x: 0.47, y: 0.33 }} to={{ scale: 1.14, x: 0.47, y: 0.34 }}
            callouts={[{ at: 0.9, x: 0.158, y: 0.405, w: 0.43, h: 0.04, label: "Owned by PREDICT's pm-AMM program", side: "below" }]} />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={cut}>
        <AbsoluteFill style={{ opacity: fade(frame - cut, 0, 12) }}>
          <Device src={cap("grid.png")} iw={2880} ih={1800} frame={frame - cut} length={L - cut} left={150} top={90} width={1620} height={810}
            from={{ scale: 0.86, x: 0.6, y: 0.5 }} to={{ scale: 0.9, x: 0.6, y: 0.52 }} />
          <div style={{ position: "absolute", left: 150, top: 90, width: 1620, height: 810, borderRadius: 14, background: "linear-gradient(90deg, #111113f2 0%, #111113c0 45%, #11111320 100%)" }} />
          <div style={{ position: "absolute", left: 230, top: 330, opacity: fade(frame - cut, 6, 14), transform: `translateY(${rise(frame - cut, 6)}px)` }}>
            <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 190, letterSpacing: -8, color: PAPER, lineHeight: 0.9 }}>26</div>
            <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 46, color: PAPER, letterSpacing: -1, marginTop: 16 }}>market pools opened on Solana devnet</div>
            <div style={{ fontFamily: "DM", fontSize: 24, color: SLATE, marginTop: 14 }}>Created by the Sophia team for December 7 to 17, 2026. Test activity, not users.</div>
          </div>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
}

function Close({ s }: { s: Scene }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, 14) }}>
      <Backdrop />
      <div style={{ position: "absolute", left: 150, top: 300 }}>
        <Img src={staticFile("logo.svg")} style={{ width: 110, opacity: fade(frame, 4, 14) }} />
        <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 96, letterSpacing: -3.5, color: PAPER, marginTop: 26, lineHeight: 1.04, opacity: fade(frame, f(0.9), 16), transform: `translateY(${rise(frame, f(0.9))}px)` }}>
          One event.
          <br />
          Multiple connected markets.
        </div>
        <div style={{ fontFamily: "DM", fontSize: 34, color: SIGNAL, marginTop: 48, opacity: fade(frame, f(2.6), 14) }}>sophiax402.dev</div>
        <div style={{ fontFamily: "DM", fontSize: 24, color: SLATE, marginTop: 14, opacity: fade(frame, f(3.2), 14) }}>Built on Solana. Powered by PREDICT. USDC on devnet.</div>
      </div>
    </AbsoluteFill>
  );
}

const SCENES: Record<string, (p: { s: Scene }) => React.ReactElement> = {
  "d01-hook": Hook, "d02-problem": Problem, "d03-product": Product, "d04-depth": Depth, "d05-combination": Combination,
  "d06-chat": Chat, "d07-wallet": Wallet, "d08-chain": Chain, "d09-proof": Proof, "d10-close": Close,
};

/** Music ducks under every narration line and swells on the title and close. */
function musicVolume(frame: number) {
  const t = frame / FPS;
  const speaking = timing.scenes.some((s) => t >= s.audioStart - 0.25 && t <= s.audioStart + s.audio + 0.25);
  const base = speaking ? 0.16 : 0.42;
  const intro = Math.min(1, t / 1.2);
  const outro = Math.min(1, (timing.total - t) / 2.5);
  return Math.max(0, base * intro * outro);
}

export function SophiaDemo() {
  return (
    <AbsoluteFill style={{ background: INK }}>
      {timing.scenes.map((s) => {
        const C = SCENES[s.id];
        return (
          <Sequence key={s.id} from={f(s.start)} durationInFrames={f(s.length) + 1} name={s.id}>
            <C s={s} />
          </Sequence>
        );
      })}
      {timing.scenes.map((s) => (
        <Sequence key={`a-${s.id}`} from={f(s.audioStart)} name={`voice ${s.id}`}>
          <Audio src={staticFile(`demo/audio/${s.id}.mp3`)} />
        </Sequence>
      ))}
      <Audio src={staticFile("demo/score.wav")} volume={musicVolume} />
      <Captions />
    </AbsoluteFill>
  );
}
