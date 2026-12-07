import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import timing from "./pitch-timing.json";
import {
  Atmosphere, C, Captions, Chapter, Constellation, Counter, Edge3, Finish, Flash, Kinetic, Label, Lens, Node3, Phone, Screen, Timed,
  cap, cl, cue, ease, easeIO, f, fade, fadeOut, lerp, oldCap,
} from "./kit";

/*
 * Sophia pitch film (under 3 minutes). Built to FILMS-BRIEF.md. The network is the Fed
 * decision exactly as it exists in the live app; every screen is a capture of sophiax402.dev.
 */
type S = { s: Timed };
const scenes = timing.scenes as Timed[];
const len = (s: Timed) => f(s.length);
/** A ring in a capture's own coordinates, given as fractions of the image. */
const ring = (w: number, iw: number, ih: number, fx: number, fy: number, fw: number, fh: number) => {
  const h = (w * ih) / iw;
  return { x: fx * w, y: fy * h, w: fw * w, h: fh * h };
};

const FED: Node3[] = [
  { id: "fed", label: "Will the Fed cut at its December 8–9 meeting?", kind: "event", x: 0, y: 0, z: 0, at: 0 },
  { id: "dissent", label: "Will any FOMC voter dissent from the decision?", kind: "action", tag: "Who responds", x: -620, y: -250, z: 220, at: 6 },
  { id: "btc", label: "Will bitcoin trade above $48,000 on December 11?", kind: "consequence", tag: "What moves", x: 600, y: -280, z: -160, at: 12 },
  { id: "gold", label: "Will gold be above $3,750 on December 10?", kind: "consequence", tag: "What moves", x: 640, y: 250, z: 260, at: 18 },
  { id: "combo", label: "The Fed cuts and bitcoin holds above $48,000", kind: "combination", tag: "Together", x: -560, y: 290, z: -220, at: 24 },
];
const FED_EDGES: Edge3[] = [
  { a: "fed", b: "dissent", at: 8 }, { a: "fed", b: "btc", at: 14 }, { a: "fed", b: "gold", at: 20 }, { a: "fed", b: "combo", at: 26 }, { a: "btc", b: "combo", at: 30, dashed: true },
];
const shift = (nodes: Node3[], at: number) => nodes.map((n) => ({ ...n, at: n.at + at }));
const shiftE = (edges: Edge3[], at: number) => edges.map((e) => ({ ...e, at: e.at + at }));

/* 01 · One headline is never one question */
function Open({ s }: S) {
  const frame = useCurrentFrame();
  const L = len(s);
  const textOut = fadeOut(frame, L - 6, 20);
  return (
    <AbsoluteFill>
      <Atmosphere energy={lerp(frame, 0, 60, 0, 1)} />
      <AbsoluteFill style={{ opacity: lerp(frame, 30, 70, 0, 1) }}>
        <Constellation nodes={shift(FED, 34).map((n) => (n.id === "fed" ? { ...n, hidden: true } : n))} edges={shiftE(FED_EDGES, 34)} yaw={[-18, 6]} t0={0} t1={L + 300} dist={1600} scale={1.25} dimAll={lerp(frame, 34, L, 0.75, 0.35)} showKinds={false} focus={-400} />
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: textOut, background: `radial-gradient(ellipse 52% 30% at 50% 52%, ${C.ink}f6 40%, transparent)` }}>
        <Kinetic text="One headline is never one question." at={f(1.1) - 6} x={160} y={455} size={112} width={1600} align="center" stagger={0.9} accent={["one"]} />
      </AbsoluteFill>
      <Flash at={34} size={1300} />
    </AbsoluteFill>
  );
}

/* 02 · Separate listings, no liquidity */
function Problem({ s }: S) {
  const frame = useCurrentFrame();
  const L = len(s);
  const apart = lerp(frame, cue(s, 0.55), cue(s, 0.75), 0, 1, easeIO);
  const drain = lerp(frame, cue(s, 0.72), cue(s, 0.95), 0, 1, easeIO);
  const cards = [
    { q: "Will the Fed cut on Wednesday?", app: "Listing A", at: cue(s, 0.08), x: 560, y: 360, rz: -3, dx: -170, dy: -60, liq: 0.55 },
    { q: "Will any FOMC voter dissent?", app: "Not listed", at: cue(s, 0.18), x: 1360, y: 330, rz: 2, dx: 190, dy: -70, liq: 0 },
    { q: "Will bitcoin hold $48,000?", app: "Listing B", at: cue(s, 0.27), x: 600, y: 720, rz: 2.5, dx: -200, dy: 80, liq: 0.35 },
    { q: "Will gold close above $3,750?", app: "Listing C", at: cue(s, 0.36), x: 1330, y: 740, rz: -2, dx: 200, dy: 90, liq: 0.18 },
  ];
  return (
    <AbsoluteFill>
      <Atmosphere tint="#6d6c74" second="#3a3a40" energy={1 - apart * 0.5} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {cards.map((c, i) => cards.slice(i + 1).map((d, j) => (
          <line key={`${i}${j}`} x1={c.x} y1={c.y} x2={d.x} y2={d.y} stroke={C.coral} strokeOpacity={0.35 * fade(frame, d.at, 14) * (1 - apart)} strokeDasharray="6 10" strokeWidth={1.5} />
        )))}
      </svg>
      <div style={{ position: "absolute", inset: 0, perspective: 2000 }}>
        {cards.map((c, i) => {
          const sp = spring({ frame: frame - c.at, fps: 30, config: { damping: 15, mass: 0.8 } });
          const liq = c.liq * (1 - drain * 0.85);
          return (
            <div key={i} style={{ position: "absolute", left: c.x + c.dx * apart - 290, top: c.y + c.dy * apart - 120, width: 580, padding: "26px 30px", borderRadius: 20, background: "#17171aee", border: `1px solid ${C.hair}`, boxShadow: "0 40px 90px #000b", opacity: Math.min(1, sp) * (1 - apart * 0.45), transform: `scale(${0.7 + 0.3 * sp}) rotateZ(${c.rz * apart}deg) rotateY(${(i % 2 ? -1 : 1) * 14 * apart}deg)`, filter: `blur(${apart * 2.5}px) saturate(${1 - apart * 0.8})` }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "DM", fontSize: 19, color: C.dim, marginBottom: 12 }}>
                <span>{c.app}</span><span style={{ opacity: apart }}>{liq < 0.06 ? "No one to trade with" : "Thin book"}</span>
              </div>
              <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 33, color: C.paper, letterSpacing: -0.8, lineHeight: 1.15 }}>{c.q}</div>
              <div style={{ marginTop: 20, height: 6, borderRadius: 3, background: "#ffffff10", overflow: "hidden" }}>
                <div style={{ width: `${liq * 100}%`, height: 6, background: liq < 0.1 ? "#8c4a3e" : C.sage, transition: "none" }} />
              </div>
              <div style={{ fontFamily: "DM", fontSize: 17, color: C.dim, marginTop: 8 }}>Liquidity</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

/* 03 · This is Sophia */
function Reveal({ s }: S) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = len(s);
  const flip = cue(s, 0.33);
  const logo = spring({ frame: frame - 4, fps, config: { damping: 12, mass: 0.9 } });
  const titleOut = fadeOut(frame, flip + 6, 16);
  const W = 1500, H = (W * 1574) / 2272;
  return (
    <AbsoluteFill>
      <Atmosphere energy={1.2} />
      <Flash at={2} size={2000} />
      <AbsoluteFill style={{ opacity: titleOut, transform: `scale(${1 + (1 - titleOut) * 0.08})`, filter: `blur(${(1 - titleOut) * 10}px)` }}>
        <Img src={staticFile("logo.svg")} style={{ position: "absolute", left: 960 - 70, top: 250, width: 140, transform: `scale(${logo}) rotate(${(1 - logo) * -40}deg)`, filter: `drop-shadow(0 0 ${40 * logo}px ${C.coral}aa)` }} />
        <Kinetic text="Sophia makes the event the market." at={f(1.4)} x={160} y={470} size={104} width={1600} align="center" accent={["event", "market."]} />
      </AbsoluteFill>
      <Sequence from={flip}>
        <Screen src={oldCap("spotlight.png")} iw={2272} ih={1574} width={W} height={H} t0={0} t1={L - flip}
          from={{ rx: 28, ry: -30, z: -1400, x: 1100, y: 640 }} to={{ rx: 6, ry: -9, z: -160, x: 960, y: 560 }}
          sweep={20}
          rings={[
            { at: cue(s, 0.62) - flip, ...ring(W, 2272, 1574, 0.6, 0.16, 0.39, 0.39), label: "The event, drawn from its own data", side: "below", until: cue(s, 0.8) - flip },
            { at: cue(s, 0.8) - flip, ...ring(W, 2272, 1574, 0, 0.7, 1, 0.3), label: "Who responds · What moves · What happens together", side: "above" },
          ]} />
      </Sequence>
    </AbsoluteFill>
  );
}

/* 04 · Every node is a real market */
function Network({ s }: S) {
  const frame = useCurrentFrame();
  const L = len(s);
  const cut = cue(s, 0.52);
  const nodes = FED.map((n) => ({ ...n, at: n.at * 2 + 4 }));
  const W = 1560, H = (W * 1800) / 2880;
  return (
    <AbsoluteFill>
      <Atmosphere />
      <AbsoluteFill style={{ opacity: fadeOut(frame, cut + 10, 18), transform: `scale(${1 + lerp(frame, cut - 10, cut + 10, 0, 0.25)})`, filter: `blur(${lerp(frame, cut - 4, cut + 10, 0, 12)}px)` }}>
        <Constellation nodes={nodes} edges={FED_EDGES.map((e) => ({ ...e, at: e.at * 2 + 6 }))} yaw={[-28, 22]} pitch={14} t0={0} t1={cut + 20} scale={0.92} cardW={380} />
        {[
          { at: cue(s, 0.12), t: "Its own rules" }, { at: cue(s, 0.2), t: "Its own USDC pool" }, { at: cue(s, 0.28), t: "Its own resolution" },
        ].map((b, i) => (
          <div key={i} style={{ position: "absolute", left: 96 + i * 300, top: 940, padding: "12px 22px", borderRadius: 40, border: `1px solid ${C.sage}55`, background: "#a9c9b112", fontFamily: "DM", fontSize: 24, color: C.sage, opacity: fade(frame, b.at, 12), transform: `translateY(${(1 - fade(frame, b.at, 12)) * 20}px)` }}>{b.t}</div>
        ))}
      </AbsoluteFill>
      <Sequence from={cut - 4}>
        <Screen src={oldCap("combo-rule.png")} iw={2880} ih={1800} width={W} height={H} t0={0} t1={L - cut}
          from={{ rx: -14, ry: 22, z: -900, x: 960, y: 560 }} to={{ rx: 3, ry: 5, z: 40, x: 960, y: 540, s: 1.02 }} sweep={14}
          rings={[{ at: cue(s, 0.62) - cut, ...ring(W, 2880, 1800, 0.2, 0.385, 0.555, 0.095), label: "What would prove it wrong", side: "below" }]} />
      </Sequence>
    </AbsoluteFill>
  );
}

/* 05 · Taking a side: join, seal, approve */
function Trade({ s }: S) {
  const frame = useCurrentFrame();
  const L = len(s);
  const W = 1500, H = 900;
  const click = cue(s, 0.16), seal = cue(s, 0.3), approve = cue(s, 0.55), instant = cue(s, 0.72);
  const b = ring(W, 2880, 3344, 2299 / 2880, 1341 / 3344, 446 / 2880, 85 / 3344);
  const sealP = lerp(frame, seal + 30, seal + 54, 0, 1);
  const hash = "3f9a c21e 77d0 b5a4 09ce 1f6b 8d2a e310";
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Screen src={cap("market-full.png")} iw={2880} ih={3344} width={W} height={H} t0={0} t1={L}
        from={{ rx: 10, ry: 14, z: -300, x: 900, y: 540 }} to={{ rx: 4, ry: 8, z: -420, x: 760, y: 540 }}
        scroll={[0, 1, 0.03, 0.03]} opacity={1 - 0.55 * fade(frame, seal, 14)}
        cursor={[{ at: 6, x: 700, y: 820 }, { at: click - 2, x: b.x + b.w / 2, y: b.y + b.h / 2 }, { at: click, x: b.x + b.w / 2, y: b.y + b.h / 2, click: true }, { at: click + 30, x: b.x + b.w / 2 - 40, y: b.y + b.h / 2 + 60 }]}
        rings={[{ at: click - 18, until: seal, ...b }]} />
      {/* Sealed forecast */}
      <div style={{ position: "absolute", left: 1010, top: 200, width: 760, perspective: 1800, opacity: fade(frame, seal, 14) * fadeOut(frame, approve + 20, 16) }}>
        <div style={{ padding: "34px 38px", borderRadius: 22, background: "#18171aef", border: `1px solid ${C.coral}44`, boxShadow: `0 50px 120px #000c, 0 0 90px ${C.coral}22`, transform: `rotateY(${-10 + 6 * fade(frame, seal, 30)}deg) translateY(${(1 - fade(frame, seal, 16)) * 40}px)` }}>
          <div style={{ fontFamily: "DM", fontSize: 21, color: C.slate }}>Your original forecast</div>
          <div style={{ display: "flex", gap: 16, marginTop: 18 }}>
            {["YES", "NO"].map((side, i) => (
              <div key={side} style={{ flex: 1, padding: "18px 0", textAlign: "center", borderRadius: 14, fontFamily: "Manrope", fontWeight: 600, fontSize: 32, color: i === 0 ? C.ink : C.slate, background: i === 0 ? C.coral : "#ffffff08", border: `1px solid ${i ? C.hair : C.coral}`, transform: i === 0 ? `scale(${1 + 0.04 * Math.sin(Math.min(1, (frame - seal - 8) / 10) * Math.PI)})` : undefined }}>{side}</div>
            ))}
          </div>
          <div style={{ position: "relative", marginTop: 22, padding: "18px 20px", borderRadius: 12, background: "#0f0f11", border: `1px solid ${C.hair}`, fontFamily: "DM", fontSize: 23, lineHeight: 1.45, color: C.paper, minHeight: 104 }}>
            <span style={{ filter: `blur(${sealP * 9}px)`, opacity: 1 - sealP * 0.4 }}>
              {"The dot plot and a soft November jobs report both point to a cut.".slice(0, Math.max(0, Math.round((frame - seal - 8) * 2.2)))}
            </span>
            {sealP > 0 && (
              <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", opacity: sealP }}>
                <svg width={58} height={58} viewBox="0 0 24 24" style={{ transform: `scale(${0.6 + 0.4 * sealP})`, filter: `drop-shadow(0 0 16px ${C.coral})` }}>
                  <rect x="5" y="11" width="14" height="10" rx="2" fill={C.coral} />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke={C.coral} strokeWidth="2" fill="none" />
                </svg>
              </div>
            )}
          </div>
          <div style={{ marginTop: 16, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 19, color: C.sage, opacity: sealP }}>
            sealed · {hash.slice(0, Math.round(sealP * hash.length))}
          </div>
          <div style={{ marginTop: 8, fontFamily: "DM", fontSize: 19, color: C.dim, opacity: sealP }}>Revealed only when the rules allow. Never rewritten.</div>
        </div>
      </div>
      {/* Wallet approval */}
      <Sequence from={approve}>
        <Phone src={oldCap("wallet-sheet.png")} x={1390} y={540} h={880} t0={0} t1={40} from={{ rx: 20, ry: -30, z: -900, x: 120, y: 80 }} to={{ rx: 2, ry: -10, z: 0, x: 0, y: 0 }}
          opacity={1 - 0.0 * fade(frame - approve, instant - approve, 14)}
          cursor={[{ at: 22, x: 230, y: 760 }, { at: 34, x: 200, y: 700 }, { at: 40, x: 200, y: 700, click: true }]} />
      </Sequence>
      {/* Instant test wallet */}
      <div style={{ position: "absolute", left: 120, top: 760, display: "flex", gap: 16, opacity: fade(frame, instant, 14), transform: `translateY(${(1 - fade(frame, instant, 14)) * 26}px)` }}>
        {[
          { t: "Instant test wallet", d: "Made in your browser. The key never leaves it.", c: C.coral },
          { t: "Test funds", d: "Devnet USDC and SOL for fees, in one tap.", c: C.sage },
        ].map((x, i) => (
          <div key={i} style={{ width: 470, padding: "22px 26px", borderRadius: 18, background: "#17171af2", border: `1px solid ${x.c}55`, boxShadow: `0 30px 80px #000b, 0 0 50px ${x.c}1c`, opacity: fade(frame, instant + i * 8, 14) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "Manrope", fontWeight: 600, fontSize: 28, color: C.paper }}>
              <span style={{ width: 10, height: 10, borderRadius: 5, background: x.c, boxShadow: `0 0 14px ${x.c}` }} />{x.t}
            </div>
            <div style={{ fontFamily: "DM", fontSize: 21, color: C.slate, marginTop: 8 }}>{x.d}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}

/* 06 · In the chat */
function Chat({ s }: S) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = len(s);
  const cmdAt = cue(s, 0.16), cardAt = cue(s, 0.36), walletAt = cue(s, 0.55), fundedAt = cue(s, 0.82);
  const cmd = "/bet Will Arsenal beat Chelsea on Saturday? | 3d";
  const typed = cmd.slice(0, Math.max(0, Math.round((frame - cmdAt + 24) * 2.6)));
  const msg = (at: number, who: string, body: React.ReactNode, mine = false, mono = false) => {
    const sp = spring({ frame: frame - at, fps, config: { damping: 14, mass: 0.6 } });
    if (frame < at) return null;
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start", marginBottom: 16, opacity: Math.min(1, sp), transform: `translateY(${(1 - sp) * 30}px) scale(${0.9 + 0.1 * sp})`, transformOrigin: mine ? "right bottom" : "left bottom" }}>
        <div style={{ fontFamily: "DM", fontSize: 18, color: who === "Sophia" ? C.coral : "#c9c7cd", marginBottom: 5 }}>{who}</div>
        <div style={{ maxWidth: 600, padding: "13px 18px", borderRadius: 16, background: mine ? "#3a2b27" : "#232328", fontFamily: mono ? "ui-monospace, Consolas, monospace" : "DM", fontSize: mono ? 21 : 23, color: C.paper, lineHeight: 1.35 }}>{body}</div>
      </div>
    );
  };
  const swap = fade(frame, fundedAt, 8);
  return (
    <AbsoluteFill>
      <Atmosphere tint={C.coral} second="#6aa1ff" />
      <Kinetic text="Bets between friends, in the chat." at={8} x={110} y={210} size={84} width={780} accent={["chat."]} />
      <Label at={30} x={112} y={430} width={700} size={27}>
        <span style={{ fontFamily: "ui-monospace, Consolas, monospace", color: C.paper }}>/bet</span> in a Telegram group or a Discord channel opens an invite-only USDC market and posts a live card.
      </Label>
      <Label at={50} x={112} y={600} width={700} size={20} color={C.dim}>Illustrative chat. The card is rendered by Sophia's own code.</Label>
      <div style={{ position: "absolute", inset: 0, perspective: 2200 }}>
        <div style={{ position: "absolute", left: 990, top: 60, width: 800, height: 960, borderRadius: 30, background: "#121215f4", border: `1px solid #ffffff14`, boxShadow: `0 60px 140px #000d, 0 0 120px ${C.coral}18`, overflow: "hidden", transform: `rotateY(${lerp(frame, 0, L, -14, -6)}deg) rotateX(${lerp(frame, 0, L, 5, 2)}deg) translateZ(${lerp(frame, 0, 24, -400, 0)}px)`, opacity: fade(frame, 0, 16) }}>
          <div style={{ padding: "20px 26px", borderBottom: `1px solid ${C.hair}`, display: "flex", alignItems: "center", gap: 16, background: "#17171b" }}>
            <div style={{ width: 52, height: 52, borderRadius: 26, background: "linear-gradient(135deg,#2a3a2f,#1d2a22)", color: C.sage, display: "grid", placeItems: "center", fontFamily: "Manrope", fontWeight: 600, fontSize: 24 }}>5</div>
            <div>
              <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 25, color: C.paper }}>Saturday five-a-side</div>
              <div style={{ fontFamily: "DM", fontSize: 17, color: C.slate }}>{frame > cmdAt - 30 && frame < cmdAt ? "Tunde is typing…" : "6 members"}</div>
            </div>
          </div>
          <div style={{ padding: "22px 26px", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: 880 }}>
            {msg(4, "Tunde", "Arsenal will walk this one")}
            {msg(22, "Kemi", "Put your money where your mouth is", true)}
            {msg(cmdAt - 24, "Tunde", <span>{typed}<span style={{ opacity: frame % 20 < 10 && typed.length < cmd.length ? 1 : 0 }}>▍</span></span>, false, true)}
            {frame >= cardAt && (
              <div style={{ marginBottom: 14, opacity: fade(frame, cardAt, 10), transform: `translateY(${(1 - spring({ frame: frame - cardAt, fps, config: { damping: 14 } })) * 60}px)` }}>
                <div style={{ fontFamily: "DM", fontSize: 18, color: C.coral, marginBottom: 6 }}>Sophia</div>
                <div style={{ position: "relative", width: 620, height: 326, borderRadius: 16, overflow: "hidden", border: `1px solid ${C.hair}`, boxShadow: swap > 0 && swap < 1 ? `0 0 60px ${C.sage}88` : "none" }}>
                  <Img src={oldCap("card-empty.png")} style={{ position: "absolute", width: 620, height: 326 }} />
                  <Img src={oldCap("card-funded.png")} style={{ position: "absolute", width: 620, height: 326, opacity: swap, filter: `brightness(${1 + (1 - swap) * 0.6})` }} />
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 10, width: 620 }}>
                  {["Join and pick a side", "Connect wallet"].map((b, i) => <div key={b} style={{ flex: 1, padding: "13px 0", textAlign: "center", borderRadius: 12, background: i ? "#24242a" : "#3a2b27", fontFamily: "DM", fontSize: 20, color: C.paper }}>{b}</div>)}
                </div>
              </div>
            )}
            {frame >= walletAt && (
              <div style={{ alignSelf: "center", padding: "9px 18px", borderRadius: 30, background: "#a9c9b118", border: `1px solid ${C.sage}55`, fontFamily: "DM", fontSize: 19, color: C.sage, opacity: fade(frame, walletAt, 10), marginBottom: 6 }}>
                {frame < fundedAt ? "Ada connected Phantom · Kemi connected Solflare" : "Card updated: Tunde, Ada and Kemi are in"}
              </div>
            )}
          </div>
        </div>
      </div>
      <Flash at={fundedAt} color={C.sage} x={1390} y={700} size={900} />
    </AbsoluteFill>
  );
}

/* 07 · Why the pm-AMM */
function Amm({ s }: S) {
  const frame = useCurrentFrame();
  const L = len(s);
  const fund = cue(s, 0.32), curveAt = cue(s, 0.52), exitAt = cue(s, 0.72), tail = cue(s, 0.86);
  const yes = lerp(frame, fund, fund + 50, 0, 62), no = lerp(frame, fund + 6, fund + 56, 0, 38);
  const draw = lerp(frame, curveAt, curveAt + 50, 0, 1, easeIO);
  const pts = Array.from({ length: 81 }, (_, i) => { const t = i / 80; return [880 + t * 860, 860 - 380 * Math.sqrt(1 - t)]; });
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const many: Node3[] = Array.from({ length: 22 }, (_, i) => ({ id: `m${i}`, label: "", kind: "plain", x: Math.cos(i * 2.4) * (300 + (i % 5) * 120), y: Math.sin(i * 1.7) * 300, z: Math.sin(i * 3.1) * 500, at: i * 2 }));
  return (
    <AbsoluteFill>
      <Atmosphere />
      {/* Many markets, each needing liquidity */}
      <AbsoluteFill style={{ opacity: fadeOut(frame, fund + 8, 18) }}>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          {many.map((n, i) => {
            const a = frame / 200 + i;
            const x = 960 + n.x * Math.cos(frame / 300) + n.z * 0.3, y = 560 + n.y;
            const p = fade(frame, n.at, 10);
            return (
              <g key={i} opacity={p}>
                <line x1={960} y1={560} x2={x} y2={y} stroke={C.coral} strokeOpacity={0.18} />
                <circle cx={x} cy={y} r={14 + (i % 3) * 5} fill="#17171a" stroke={i % 4 ? C.slate : C.coral} strokeOpacity={0.7} />
                <text x={x} y={y + 5} textAnchor="middle" fill={C.slate} fontFamily="DM" fontSize={13}>{Math.sin(a) > 0.7 ? "?" : ""}</text>
              </g>
            );
          })}
          <circle cx={960} cy={560} r={26} fill={C.coral} opacity={0.9} />
        </svg>
        <Kinetic text="Every connected market needs a price." at={10} x={160} y={110} size={68} width={1600} align="center" />
      </AbsoluteFill>
      {/* Funding sets the opening price */}
      <AbsoluteFill style={{ opacity: fade(frame, fund, 14) }}>
        <Label at={fund} x={150} y={200} size={22}>Funding · Bet Vault</Label>
        <Kinetic text="Commitments set the opening price." at={fund + 4} x={150} y={240} size={54} width={700} />
        {[{ k: "YES", v: yes, c: C.coral }, { k: "NO", v: no, c: C.slate }].map((b, i) => (
          <div key={b.k} style={{ position: "absolute", left: 150, top: 420 + i * 110, width: 600 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "DM", fontSize: 22, color: C.paper }}><span>{b.k}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{(b.v * 2.5).toFixed(0)} USDC</span></div>
            <div style={{ marginTop: 10, height: 14, borderRadius: 7, background: "#ffffff0d" }}>
              <div style={{ width: `${b.v}%`, height: 14, borderRadius: 7, background: b.c, boxShadow: `0 0 24px ${b.c}88` }} />
            </div>
          </div>
        ))}
        <div style={{ position: "absolute", left: 150, top: 660, fontFamily: "Manrope", fontWeight: 600, fontSize: 30, color: C.paper, opacity: fade(frame, fund + 56, 12) }}>
          Opens at <span style={{ color: C.coral }}>{Math.round(yes)}%</span> YES
        </div>
      </AbsoluteFill>
      {/* Liquidity follows the deadline */}
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: fade(frame, curveAt - 6, 12) }}>
        <defs><filter id="cg"><feGaussianBlur stdDeviation="6" /></filter>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.coral} stopOpacity={0.28} /><stop offset="1" stopColor={C.coral} stopOpacity={0} /></linearGradient></defs>
        <path d="M880 860H1760M880 860V440" stroke={C.slate} strokeOpacity={0.35} strokeWidth={1.5} />
        <path d={`${d}L1740 860L880 860Z`} fill="url(#area)" opacity={draw} />
        <path d={d} fill="none" stroke={C.coral} strokeWidth={10} filter="url(#cg)" opacity={0.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        <path d={d} fill="none" stroke="#ffc2b3" strokeWidth={3.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        <text x={1760} y={898} textAnchor="end" fill={C.slate} fontFamily="DM" fontSize={21}>deadline</text>
        <text x={888} y={428} fill={C.slate} fontFamily="DM" fontSize={21}>liquidity</text>
        {frame > exitAt && (() => {
          const t = lerp(frame, exitAt, exitAt + 60, 0.15, 0.62);
          const x = 880 + t * 860, y = 860 - 380 * Math.sqrt(1 - t);
          return (<g><circle cx={x} cy={y} r={11} fill={C.sage} filter="url(#cg)" /><circle cx={x} cy={y} r={7} fill={C.sage} />
            <text x={x + 18} y={y - 18} fill={C.sage} fontFamily="DM" fontSize={22} opacity={fade(frame, exitAt + 10, 10)}>sell any time before resolution</text></g>);
        })()}
      </svg>
      <div style={{ position: "absolute", left: 1000, top: 200, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 46, color: C.paper, opacity: fade(frame, curveAt + 20, 14), textShadow: `0 0 30px ${C.coral}66` }}>
        L<sub style={{ fontSize: 26 }}>eff</sub> = L<sub style={{ fontSize: 26 }}>0</sub> · √(T − t)
      </div>
      <Label at={tail} x={1000} y={290} size={26} color={C.sage} width={760}>Long-tail markets finally get a price.</Label>
    </AbsoluteFill>
  );
}

/* 08 · Running today */
function Proof({ s }: S) {
  const frame = useCurrentFrame();
  const L = len(s);
  const b = cue(s, 0.38), c = cue(s, 0.66);
  const W = 1560, H = (W * 1800) / 2880;
  return (
    <AbsoluteFill>
      <Atmosphere tint={C.sage} second={C.coral} />
      <Sequence durationInFrames={b + 16}>
        <AbsoluteFill style={{ opacity: fadeOut(frame, b + 16, 16) }}>
          <Screen src={oldCap("explorer-pool.png")} iw={2880} ih={1800} width={W} height={H} t0={0} t1={b + 16} glow={C.sage}
            from={{ rx: 18, ry: -16, z: -900, x: 960, y: 560 }} to={{ rx: 3, ry: -4, z: 120, x: 960, y: 540 }} sweep={12}
            rings={[{ at: cue(s, 0.12), ...ring(W, 2880, 1800, 0.158, 0.405, 0.43, 0.04), label: "Owned by PREDICT's pm-AMM program", side: "below" }]} />
        </AbsoluteFill>
      </Sequence>
      <Sequence from={b} durationInFrames={c - b + 16}>
        <AbsoluteFill style={{ opacity: fade(frame - b, 0, 14) * fadeOut(frame - b, c - b + 16, 16) }}>
          <Screen src={cap("discover-full.png")} iw={2880} ih={10416} width={1500} height={900} t0={0} t1={c - b + 16}
            from={{ rx: 24, ry: 0, z: -300, x: 960, y: 540 }} to={{ rx: 16, ry: 0, z: -500, x: 960, y: 520 }} scroll={[0, c - b + 16, 0.22, 0.5]} reflect={false} />
          <div style={{ position: "absolute", left: 130, top: 120, opacity: fade(frame - b, 10, 14) }}>
            <Counter to={26} at={b + 10} x={0} y={0} size={170} />
            <Label at={14} x={0} y={170} size={30} color={C.paper} width={700}>markets opened by our team, each with a real pool on devnet</Label>
          </div>
        </AbsoluteFill>
      </Sequence>
      <Sequence from={c}>
        <Screen src={cap("traction.png")} iw={2880} ih={1918} width={1500} height={720} t0={0} t1={L - c}
          from={{ rx: -16, ry: 18, z: -700, x: 960, y: 520 }} to={{ rx: 2, ry: 4, z: 0, x: 960, y: 500 }} sweep={10}
          rings={[{ at: cue(s, 0.8) - c, x: 316, y: 290, w: 865, h: 40, label: "Real people, counted apart from our testing", side: "above" }]}>
          {/* The live figures change daily, so the film shows the method, not a snapshot. */}
          <div style={{ position: "absolute", left: 780, top: 340, width: 320, height: 380, overflow: "hidden" }}>
            <Img src={cap("traction.png")} style={{ position: "absolute", left: -780, top: -340, width: 1500, filter: "blur(16px)" }} />
          </div>
        </Screen>
      </Sequence>
    </AbsoluteFill>
  );
}

/* 09 · What's next */
function Next({ s }: S) {
  const frame = useCurrentFrame();
  const steps = [
    { k: "Today", t: "Solana devnet", d: "Test USDC, real pools, every one on Explorer", at: cue(s, 0.0), c: C.sage },
    { k: "Next", t: "Mainnet with real USDC", d: "After eligibility checks, independent resolution and an audit", at: cue(s, 0.12), c: C.coral },
    { k: "Then", t: "Networks opened by everyone", d: "Group chats, creators and newsrooms", at: cue(s, 0.55), c: "#b9b3ff" },
  ];
  const line = lerp(frame, cue(s, 0.05), cue(s, 0.7), 0, 1, easeIO);
  return (
    <AbsoluteFill>
      <Atmosphere />
      <div style={{ position: "absolute", inset: 0, perspective: 2000 }}>
        <div style={{ position: "absolute", inset: 0, transform: `rotateX(${lerp(frame, 0, f(s.length), 16, 8)}deg) translateZ(${lerp(frame, 0, f(s.length), -200, 0)}px)` }}>
          <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
            <defs><filter id="ng"><feGaussianBlur stdDeviation="5" /></filter></defs>
            <path d="M280 560 L1640 560" stroke={C.coral} strokeWidth={8} opacity={0.35} filter="url(#ng)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - line} />
            <path d="M280 560 L1640 560" stroke="#ffc2b3" strokeWidth={2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - line} />
            <circle cx={280 + 1360 * line} cy={560} r={9} fill="#fff" filter="url(#ng)" opacity={line < 1 ? 1 : 0} />
          </svg>
          {steps.map((st, i) => {
            const p = fade(frame, st.at, 16);
            return (
              <div key={i} style={{ position: "absolute", left: 280 + i * 680 - 230, top: i % 2 ? 610 : 230, width: 460, opacity: p, transform: `translateY(${(1 - p) * (i % 2 ? 40 : -40)}px)`, filter: `blur(${(1 - p) * 8}px)` }}>
                <div style={{ fontFamily: "DM", fontSize: 22, color: st.c }}>{st.k}</div>
                <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 44, color: C.paper, letterSpacing: -1.2, marginTop: 8, lineHeight: 1.08 }}>{st.t}</div>
                <div style={{ fontFamily: "DM", fontSize: 23, color: C.slate, marginTop: 12, lineHeight: 1.4 }}>{st.d}</div>
                <div style={{ position: "absolute", left: 222, top: i % 2 ? -62 : 318, width: 16, height: 16, borderRadius: 8, background: st.c, boxShadow: `0 0 24px ${st.c}` }} />
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}

/* 10 · Close */
function Close({ s }: S) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame: frame - 2, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill>
      <Atmosphere energy={1.2} />
      <AbsoluteFill style={{ opacity: 0.35 }}>
        <Constellation nodes={FED} edges={FED_EDGES} yaw={[10, 40]} t0={0} t1={f(s.length)} scale={0.75} showKinds={false} dimAll={0.5} focus={-1000} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 55% 45% at 50% 50%, ${C.ink}f0, transparent)` }} />
      <Flash at={2} size={1800} />
      <Img src={staticFile("logo.svg")} style={{ position: "absolute", left: 960 - 60, top: 250, width: 120, transform: `scale(${logo})`, filter: `drop-shadow(0 0 40px ${C.coral}aa)` }} />
      <Kinetic text="One event." at={f(0.7)} x={160} y={420} size={110} width={1600} align="center" />
      <Kinetic text="Multiple connected markets." at={f(1.4)} x={160} y={540} size={110} width={1600} align="center" accent={["connected"]} />
      <Label at={f(3.0)} x={0} y={740} width={1920} size={36} color={C.coral}><div style={{ textAlign: "center" }}>sophiax402.dev</div></Label>
      <Label at={f(3.6)} x={0} y={800} width={1920} size={24}><div style={{ textAlign: "center" }}>Built on Solana · Powered by PREDICT · USDC on devnet</div></Label>
    </AbsoluteFill>
  );
}

const SCENES: Record<string, (p: S) => React.ReactElement> = {
  "p01-open": Open, "p02-problem": Problem, "p03-reveal": Reveal, "p04-network": Network, "p05-trade": Trade,
  "p06-chat": Chat, "p07-amm": Amm, "p08-proof": Proof, "p09-next": Next, "p10-close": Close,
};

export function SophiaPitch() {
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {scenes.map((s, i) => {
        const Scene = SCENES[s.id];
        return (
          <Sequence key={s.id} from={f(s.start)} durationInFrames={f(s.length) + 16} name={s.id}>
            <Lens len={f(s.length)} enter={i > 0}><Scene s={s} /></Lens>
          </Sequence>
        );
      })}
      {scenes.map((s) => (
        <Sequence key={`v-${s.id}`} from={f(s.audioStart)} name={`voice ${s.id}`}>
          <Audio src={staticFile(`films/audio/${s.id}.mp3`)} />
        </Sequence>
      ))}
      <Audio src={staticFile("films/score-pitch.wav")} volume={0.55} />
      <Chapter scenes={scenes} total={timing.total} film="Sophia" />
      <Captions scenes={scenes} />
      <Finish />
    </AbsoluteFill>
  );
}
export const PITCH_FRAMES = Math.ceil(timing.total * 30);
