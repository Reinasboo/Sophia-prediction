import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import timing from "./tech-timing.json";
import {
  Atmosphere, Box, C, Captions, Chapter, Code, Constellation, Counter, Edge3, Finish, Flash, Flow, Kinetic, Label, Lens, Node3, Timed,
  cue, easeIO, f, fade, fadeOut, lerp, oldCap,
} from "./kit";

/*
 * Sophia technical film (under 5 minutes). Every code panel is an excerpt of the repository as
 * committed; every diagram names a real module. See FILMS-BRIEF.md.
 */
type S = { s: Timed };
const scenes = timing.scenes as Timed[];
const len = (s: Timed) => f(s.length);

function Title({ children, at = 4, y = 120, size = 62, width = 1700 }: { children: string; at?: number; y?: number; size?: number; width?: number }) {
  return <Kinetic text={children} at={at} x={110} y={y} size={size} width={width} stagger={0.5} />;
}
function Chip({ at, x, y, children, color = C.coral, size = 21 }: { at: number; x: number; y: number; children: React.ReactNode; color?: string; size?: number }) {
  const frame = useCurrentFrame();
  const p = fade(frame, at, 12);
  return <div style={{ position: "absolute", left: x, top: y, padding: "9px 18px", borderRadius: 30, border: `1px solid ${color}66`, background: `${color}14`, fontFamily: "DM", fontSize: size, color, opacity: p, transform: `translateY(${(1 - p) * 16}px) scale(${0.92 + 0.08 * p})`, whiteSpace: "nowrap" }}>{children}</div>;
}
function Check({ at, x, y, ok = true, children, width = 760 }: { at: number; x: number; y: number; ok?: boolean; children: React.ReactNode; width?: number }) {
  const frame = useCurrentFrame();
  const p = fade(frame, at, 12);
  const col = ok ? C.sage : C.coral;
  return (
    <div style={{ position: "absolute", left: x, top: y, width, display: "flex", gap: 16, alignItems: "flex-start", opacity: p, transform: `translateX(${(1 - p) * -24}px)` }}>
      <svg width={30} height={30} viewBox="0 0 24 24" style={{ flex: "none", marginTop: 3, filter: `drop-shadow(0 0 8px ${col})` }}>
        <circle cx="12" cy="12" r="11" fill={`${col}22`} stroke={col} strokeWidth="1.5" />
        {ok ? <path d="M7 12.5l3.2 3.2L17 9" stroke={col} strokeWidth="2.2" fill="none" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - lerp(frame, at + 4, at + 16, 0, 1)} />
          : <path d="M8 8l8 8M16 8l-8 8" stroke={col} strokeWidth="2.2" />}
      </svg>
      <div style={{ fontFamily: "DM", fontSize: 25, lineHeight: 1.4, color: C.paper }}>{children}</div>
    </div>
  );
}

const NET: Node3[] = [
  { id: "e", label: "Will the Fed cut at its December 8–9 meeting?", kind: "event", x: 0, y: 0, z: 0, at: 0 },
  { id: "a", label: "Will any FOMC voter dissent?", kind: "action", tag: "actor response", x: -600, y: -240, z: 200, at: 8 },
  { id: "c", label: "Will bitcoin trade above $48,000?", kind: "consequence", tag: "what moves", x: 600, y: -250, z: -150, at: 14 },
  { id: "k", label: "The Fed cuts and bitcoin holds above $48,000", kind: "combination", tag: "ALL · window", x: 40, y: 330, z: 120, at: 20 },
];
const NET_E: Edge3[] = [{ a: "e", b: "a", at: 10 }, { a: "e", b: "c", at: 16 }, { a: "e", b: "k", at: 22 }, { a: "c", b: "k", at: 26, dashed: true }];

/* 01 */
function Open({ s }: S) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Atmosphere energy={1.1} />
      <AbsoluteFill style={{ opacity: 0.45 }}>
        <Constellation nodes={NET.map((n) => ({ ...n, at: n.at + 30 }))} edges={NET_E.map((e) => ({ ...e, at: e.at + 30 }))} yaw={[-30, 10]} t0={0} t1={len(s) + 200} scale={0.8} dimAll={0.55} showKinds={false} focus={-800} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 45% at 50% 50%, ${C.ink}ee, transparent)` }} />
      <Flash at={f(1.2)} size={1700} />
      <Label at={f(0.6)} x={0} y={330} width={1920} size={24} color={C.coral}><div style={{ textAlign: "center", letterSpacing: 3 }}>TECHNICAL WALKTHROUGH</div></Label>
      <Kinetic text="How Sophia works." at={f(1.2)} x={160} y={400} size={128} width={1600} align="center" />
      <Label at={f(2.4)} x={0} y={590} width={1920} size={28}><div style={{ textAlign: "center" }}>Next.js · Supabase Postgres · Solana devnet · PREDICT pm-AMM · Helius</div></Label>
    </AbsoluteFill>
  );
}

/* 02 Architecture */
function Arch({ s }: S) {
  const frame = useCurrentFrame();
  const c = (x: number) => cue(s, x);
  const clients = ["Web app", "Telegram mini app", "Discord activity", "Telegram and Discord bots", "Developer API"];
  const boxes: Box[] = [
    ...clients.map((t, i) => ({ id: `c${i}`, x: 110, y: 250 + i * 128, w: 380, h: 100, title: t, at: c(0.12) + i * 5, color: C.slate })),
    { id: "svc", x: 700, y: 380, w: 520, h: 300, title: "Shared services", sub: "Next.js on Vercel. Validated mutations, permission checks, transaction journal, lib/services.ts", at: c(0.33) },
    { id: "db", x: 1420, y: 250, w: 400, h: 150, title: "Postgres", sub: "Supabase. Application state", at: c(0.62), color: C.sage },
    { id: "sol", x: 1420, y: 520, w: 400, h: 170, title: "Solana devnet", sub: "PREDICT pm-AMM program. USDC pools", at: c(0.82), color: "#b9b3ff" },
    { id: "hel", x: 1420, y: 760, w: 400, h: 110, title: "Helius", sub: "RPC and webhooks", at: c(0.88), color: C.gold },
  ];
  const links = [
    ...clients.map((_, i) => ({ a: `c${i}`, b: "svc", at: c(0.36) + i * 3, color: C.slate, bend: 0 })),
    { a: "svc", b: "db", at: c(0.64), color: C.sage, bend: 0.08 },
    { a: "svc", b: "sol", at: c(0.84), color: "#b9b3ff", bend: -0.05 },
    { a: "hel", b: "svc", at: c(0.9), color: C.gold, bend: 0.1 },
  ];
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>One set of services behind every surface.</Title>
      <AbsoluteFill style={{ transform: `scale(${lerp(frame, 0, len(s), 0.97, 1.02)})` }}>
        <Flow boxes={boxes} links={links} tilt={lerp(frame, 0, len(s), 10, 4)} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* 03 Domain model */
function Model({ s }: S) {
  const frame = useCurrentFrame();
  const card = cue(s, 0.5);
  const kinds = ["causal", "conditional", "correlated", "contradictory", "sequential"];
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>Four dimensions. Links are hypotheses, not money.</Title>
      <AbsoluteFill style={{ transform: `translateX(${lerp(frame, card - 10, card + 20, 0, -330, easeIO)}px)` }}>
        <Constellation nodes={NET.map((n) => ({ ...n, at: n.at + 6 }))} edges={NET_E.map((e) => ({ ...e, at: e.at + 6 }))} yaw={[-20, 20]} t0={0} t1={len(s)} cy={590} scale={0.78} cardW={340} />
      </AbsoluteFill>
      {kinds.map((k, i) => <Chip key={k} at={cue(s, 0.3) + i * 4} x={110 + i * 250} y={860} color={C.gold}>{k}</Chip>)}
      <div style={{ position: "absolute", left: 1180, top: 280, width: 640, padding: "28px 32px", borderRadius: 20, background: "#17171af4", border: `1px solid ${C.gold}55`, boxShadow: `0 40px 100px #000c, 0 0 60px ${C.gold}18`, opacity: fade(frame, card, 16), transform: `translateX(${(1 - fade(frame, card, 18)) * 80}px) rotateY(-6deg)` }}>
        <div style={{ fontFamily: "DM", fontSize: 19, color: C.gold }}>Proposed relationship · conditional</div>
        <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 30, color: C.paper, marginTop: 10, lineHeight: 1.2 }}>If the Fed cuts, bitcoin holds above $48,000</div>
        {[["Direction and window", "Fed cut → bitcoin, by December 11"], ["Evidence", "HTTPS sources attached"], ["Wrong if", "Bitcoin closes below $48,000 after a cut"], ["Moves funds", "Never"], ["Changes a resolution", "Never"]].map(([k, v], i) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 20, padding: "12px 0", borderTop: `1px solid ${C.hair}`, marginTop: i ? 0 : 18, fontFamily: "DM", fontSize: 21, opacity: fade(frame, card + 10 + i * 6, 10) }}>
            <span style={{ color: C.slate }}>{k}</span><span style={{ color: i > 2 ? C.coral : C.paper, textAlign: "right" }}>{v}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}

/* 04 Lifecycle */
function Lifecycle({ s }: S) {
  const frame = useCurrentFrame();
  const states = [
    { t: "Funding", d: "Bet Vault", at: cue(s, 0.05) },
    { t: "Launch", d: "Commitments set the price", at: cue(s, 0.5) },
    { t: "Trading", d: "pm-AMM", at: cue(s, 0.68) },
    { t: "Settled", d: "By the resolver", at: cue(s, 0.84) },
  ];
  const bead = states.filter((st) => frame >= st.at).length - 1;
  const bx = 200 + Math.max(0, bead) * 430 + (bead >= 0 ? 0 : 0);
  const codeAt = cue(s, 0.15);
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>The market lifecycle, checked before signing.</Title>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="lg"><feGaussianBlur stdDeviation="5" /></filter></defs>
        {states.slice(1).map((st, i) => (
          <path key={i} d={`M${200 + i * 430 + 150} 300H${200 + (i + 1) * 430 - 150}`} stroke={C.coral} strokeWidth={2} strokeOpacity={0.7} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - fade(frame, st.at - 8, 12)} />
        ))}
        <path d={`M${200 + 3 * 430} 340 V 400 H ${200 + 3 * 430 + 120}`} stroke={C.slate} strokeDasharray="5 7" strokeWidth={1.5} opacity={fade(frame, cue(s, 0.92), 12)} fill="none" />
        {bead >= 0 && <circle cx={lerp(frame, states[bead].at, states[bead].at + 14, bx - (bead ? 430 : 0), bx, easeIO)} cy={300} r={10} fill="#fff" filter="url(#lg)" />}
      </svg>
      {states.map((st, i) => {
        const on = frame >= st.at;
        return (
          <div key={st.t} style={{ position: "absolute", left: 200 + i * 430 - 150, top: 240, width: 300, height: 120, borderRadius: 18, background: on ? "#1d1716f2" : "#151517e8", border: `1px solid ${on ? C.coral + "88" : C.hair}`, boxShadow: on && bead === i ? `0 0 60px ${C.coral}40` : "0 20px 50px #0008", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 24px", opacity: fade(frame, i * 5, 14) }}>
            <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 32, color: on ? C.paper : C.dim }}>{st.t}</div>
            <div style={{ fontFamily: "DM", fontSize: 19, color: C.slate, marginTop: 4 }}>{st.d}</div>
          </div>
        );
      })}
      <Chip at={cue(s, 0.92)} x={200 + 3 * 430 + 130} y={382} color={C.slate}>or voided</Chip>
      <Code file="lib/pool-lifecycle.ts" at={codeAt} x={110} y={440} w={1220} size={20} perLine={1.6}
        lines={[
          "export function predictScheduleError(commitDeadline, deadline, now = Date.now()) {",
          "  const commit = Date.parse(commitDeadline), end = Date.parse(deadline);",
          "  if (!Number.isFinite(commit) || commit <= now)",
          "    return \"Choose a prediction closing time in the future.\";",
          "  if (commit - now > MAX_COMMIT_MS) // 7 days",
          "    return \"USDC pools accept predictions for up to 7 days.\";",
          "  if (end - commit < MIN_MARKET_MS) // 10 minutes to launch",
          "    return \"Allow at least ten minutes between predictions closing and the deadline.\";",
          "  if (end - commit > MAX_MARKET_MS) // 30 days",
          "    return \"USDC markets can trade for up to 30 days after predictions close.\";",
        ]}
        focus={[{ at: cue(s, 0.22), from: 4, to: 5 }, { at: cue(s, 0.3), from: 8, to: 9 }, { at: cue(s, 0.4), from: 0, to: 9 }]} />
      <Label at={cue(s, 0.42)} x={1390} y={520} width={420} size={24}>Called by the create action, so an impossible schedule never reaches a wallet.</Label>
    </AbsoluteFill>
  );
}

/* 05 pm-AMM */
function Amm({ s }: S) {
  const frame = useCurrentFrame();
  const a = cue(s, 0.02), b = cue(s, 0.4);
  const d1 = lerp(frame, a, a + 50, 0, 1, easeIO), d2 = lerp(frame, b, b + 50, 0, 1, easeIO);
  const curve = (fn: (t: number) => number, x0: number, w: number, y0: number, h: number) =>
    Array.from({ length: 101 }, (_, i) => { const t = i / 100; return `${i ? "L" : "M"}${(x0 + t * w).toFixed(1)} ${(y0 - h * fn(t)).toFixed(1)}`; }).join("");
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>Liquidity that follows the deadline.</Title>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="ag"><feGaussianBlur stdDeviation="6" /></filter></defs>
        {/* Liquidity */}
        <path d="M140 820H900M140 820V360" stroke={C.slate} strokeOpacity={0.35} />
        <path d={curve((t) => Math.sqrt(1 - t), 140, 740, 820, 420)} fill="none" stroke={C.coral} strokeWidth={10} opacity={0.45} filter="url(#ag)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - d1} />
        <path d={curve((t) => Math.sqrt(1 - t), 140, 740, 820, 420)} fill="none" stroke="#ffc2b3" strokeWidth={3.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - d1} />
        <text x={150} y={350} fill={C.slate} fontFamily="DM" fontSize={21}>liquidity L_eff</text>
        <text x={900} y={858} textAnchor="end" fill={C.slate} fontFamily="DM" fontSize={21}>time → deadline T</text>
        {/* LP loss rate */}
        <g opacity={fade(frame, b - 6, 12)}>
          <path d="M1040 820H1800M1040 820V360" stroke={C.slate} strokeOpacity={0.35} />
          <path d={curve((t) => Math.min(1, 0.08 / (1.04 - t)), 1040, 740, 820, 420)} fill="none" stroke={C.slate} strokeWidth={3} strokeDasharray="8 8" opacity={d2} />
          <path d={curve(() => 0.28, 1040, 740, 820, 420)} fill="none" stroke={C.sage} strokeWidth={10} opacity={0.45} filter="url(#ag)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - d2} />
          <path d={curve(() => 0.28, 1040, 740, 820, 420)} fill="none" stroke={C.sage} strokeWidth={3.5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - d2} />
          <text x={1050} y={350} fill={C.slate} fontFamily="DM" fontSize={21}>LP loss rate (illustrative shape)</text>
          <text x={1800} y={858} textAnchor="end" fill={C.slate} fontFamily="DM" fontSize={21}>time → deadline T</text>
          <text x={1790} y={430} textAnchor="end" fill={C.slate} fontFamily="DM" fontSize={22} opacity={fade(frame, b + 30, 12)}>constant product</text>
          <text x={1790} y={680} textAnchor="end" fill={C.sage} fontFamily="DM" fontSize={22} opacity={fade(frame, b + 40, 12)}>pm-AMM: uniform</text>
        </g>
      </svg>
      <div style={{ position: "absolute", left: 420, top: 430, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 42, color: C.paper, opacity: fade(frame, a + 30, 14), textShadow: `0 0 30px ${C.coral}77` }}>
        L<sub style={{ fontSize: 24 }}>eff</sub> = L<sub style={{ fontSize: 24 }}>0</sub>·√(T − t)
      </div>
      <Label at={cue(s, 0.85)} x={110} y={900} size={26} color={C.paper} width={1600}>Viable long-tail markets: every node in a network can carry a price.</Label>
    </AbsoluteFill>
  );
}

/* 06 Transaction journal */
function Journal({ s }: S) {
  const frame = useCurrentFrame();
  const lanes = [{ t: "Participant wallet", x: 330 }, { t: "Sophia server", x: 960 }, { t: "Solana", x: 1590 }];
  const steps = [
    { from: 1, to: 1, y: 330, t: "Build and simulate · check fee SOL · idempotency key", at: cue(s, 0.1) },
    { from: 1, to: 0, y: 420, t: "Unsigned transaction and a plain summary", at: cue(s, 0.3) },
    { from: 0, to: 1, y: 510, t: "Signed by the participant", at: cue(s, 0.4) },
    { from: 1, to: 1, y: 600, t: "Verify signature and exact message bytes", at: cue(s, 0.52) },
    { from: 1, to: 2, y: 690, t: "Submit", at: cue(s, 0.62) },
    { from: 2, to: 1, y: 780, t: "Reconcile with confirmed chain state", at: cue(s, 0.7) },
  ];
  const ambiguous = cue(s, 0.84);
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>Every financial action is journaled.</Title>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="jg"><feGaussianBlur stdDeviation="4" /></filter>
          <marker id="ar" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0L10 5L0 10z" fill={C.coral} /></marker></defs>
        {lanes.map((l, i) => <line key={i} x1={l.x} y1={290} x2={l.x} y2={860} stroke={C.slate} strokeOpacity={0.25 * fade(frame, i * 4, 14)} strokeDasharray="4 8" />)}
        {steps.map((st, i) => {
          const p = lerp(frame, st.at, st.at + 16, 0, 1, easeIO);
          if (p <= 0) return null;
          const x1 = lanes[st.from].x, x2 = lanes[st.to].x;
          if (x1 === x2) return <g key={i}><path d={`M${x1} ${st.y - 26}c90 0 90 52 0 52`} fill="none" stroke={C.coral} strokeWidth={2} markerEnd="url(#ar)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} /></g>;
          const xe = x1 + (x2 - x1) * p;
          return (
            <g key={i}>
              <line x1={x1} y1={st.y} x2={xe} y2={st.y} stroke={C.coral} strokeWidth={6} opacity={0.3} filter="url(#jg)" />
              <line x1={x1} y1={st.y} x2={xe} y2={st.y} stroke={C.coral} strokeWidth={2} markerEnd={p > 0.95 ? "url(#ar)" : undefined} />
              <circle cx={xe} cy={st.y} r={6} fill="#fff" filter="url(#jg)" opacity={1 - p * 0.8} />
            </g>
          );
        })}
      </svg>
      {lanes.map((l, i) => (
        <div key={i} style={{ position: "absolute", left: l.x - 170, top: 228, width: 340, textAlign: "center", fontFamily: "Manrope", fontWeight: 600, fontSize: 26, color: C.paper, opacity: fade(frame, i * 4, 14) }}>
          <span style={{ padding: "10px 20px", borderRadius: 14, background: "#18181bea", border: `1px solid ${i === 1 ? C.coral + "77" : C.hair}` }}>{l.t}</span>
        </div>
      ))}
      {steps.map((st, i) => {
        const same = st.from === st.to;
        const x = same ? lanes[st.from].x + 110 : Math.min(lanes[st.from].x, lanes[st.to].x) + 30;
        return <div key={i} style={{ position: "absolute", left: x, top: st.y - 42, fontFamily: "DM", fontSize: 21, color: C.paper, opacity: fade(frame, st.at + 6, 12), whiteSpace: "nowrap" }}>
          <span style={{ color: C.coral, marginRight: 10 }}>{i + 1}</span>{st.t}</div>;
      })}
      <Chip at={ambiguous} x={1240} y={830} color={C.sage}>Ambiguous broadcast? Look it up, never resend blind.</Chip>
    </AbsoluteFill>
  );
}

/* 07 Wallets */
function Wallets({ s }: S) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const burner = cue(s, 0.5);
  const merge = lerp(frame, cue(s, 0.2), cue(s, 0.32), 0, 1, easeIO);
  const fly = lerp(frame, cue(s, 0.34), cue(s, 0.46), 0, 1, easeIO);
  const key = (x: number, label: string, sub: string, at: number, color: string) => {
    const sp = spring({ frame: frame - at, fps, config: { damping: 14 } });
    return (
      <div style={{ position: "absolute", left: x, top: 330, width: 320, textAlign: "center", opacity: Math.min(1, sp), transform: `scale(${0.7 + 0.3 * sp})` }}>
        <div style={{ width: 130, height: 130, margin: "0 auto", borderRadius: 34, background: "#18181bee", border: `1px solid ${color}77`, display: "grid", placeItems: "center", boxShadow: `0 0 60px ${color}33` }}>
          <svg width={64} height={64} viewBox="0 0 24 24"><circle cx="8" cy="12" r="4.5" fill="none" stroke={color} strokeWidth="1.8" /><path d="M12.5 12H21M18 12v3M21 12v2" stroke={color} strokeWidth="1.8" /></svg>
        </div>
        <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 28, color: C.paper, marginTop: 18 }}>{label}</div>
        <div style={{ fontFamily: "DM", fontSize: 19, color: C.slate, marginTop: 4 }}>{sub}</div>
      </div>
    );
  };
  return (
    <AbsoluteFill>
      <Atmosphere tint="#b9b3ff" />
      <Title>Encrypted deep links, and a wallet that refuses.</Title>
      <AbsoluteFill style={{ opacity: fadeOut(frame, burner + 8, 18), filter: `blur(${lerp(frame, burner - 4, burner + 10, 0, 10)}px)` }}>
        {key(220, "Sophia", "X25519 key for this session", cue(s, 0.05), C.coral)}
        {key(1380, "Phantom or Solflare", "The wallet's X25519 key", cue(s, 0.1), "#b9b3ff")}
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          <defs><filter id="wg"><feGaussianBlur stdDeviation="6" /></filter></defs>
          <path d={`M540 395 H${540 + 300 * merge}`} stroke={C.coral} strokeWidth={3} />
          <path d={`M1380 395 H${1380 - 300 * merge}`} stroke="#b9b3ff" strokeWidth={3} />
          <circle cx={960} cy={395} r={34 * merge} fill={C.paper} opacity={0.15 * merge} filter="url(#wg)" />
          {merge >= 1 && <circle cx={960} cy={395} r={16} fill={C.paper} filter="url(#wg)" />}
        </svg>
        <Label at={cue(s, 0.3)} x={760} y={450} width={400} size={21} color={C.paper}><div style={{ textAlign: "center" }}>Shared secret<br /><span style={{ color: C.slate }}>nacl.box.before</span></div></Label>
        {fly > 0 && (
          <div style={{ position: "absolute", left: 760 + 560 * fly - 90, top: 590 - Math.sin(fly * Math.PI) * 60, width: 180, padding: "14px 0", textAlign: "center", borderRadius: 14, background: "#1c1a24", border: `1px solid #b9b3ff88`, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 18, color: "#d6d3ff", boxShadow: `0 0 40px #b9b3ff55`, opacity: Math.sin(fly * Math.PI) * 0.6 + 0.4 }}>box + nonce</div>
        )}
        <Code file="lib/wallet-relay.ts" at={cue(s, 0.36)} x={110} y={680} w={1000} size={19} perLine={1.4}
          lines={[
            "export function encryptPayload(payload: unknown, shared: Uint8Array) {",
            "  const nonce = nacl.randomBytes(24);",
            "  const box = nacl.box.after(new TextEncoder().encode(JSON.stringify(payload)), nonce, shared);",
            "  return { nonce: bs58.encode(nonce), payload: bs58.encode(box) };",
            "}",
          ]} />
      </AbsoluteFill>
      <Sequence from={burner}>
        <AbsoluteFill>
          <Chip at={4} x={110} y={250} color={C.coral} size={23}>Instant test wallet · key generated and kept in the browser</Chip>
          <Code file="lib/burner-wallet.ts" at={10} x={110} y={330} w={1080} size={20} perLine={1.5}
            lines={[
              "const genesis = await fetch(rpcUrl, { method: \"POST\", body: getGenesisHash })",
              "if (genesis !== DEVNET_GENESIS)",
              "  throw Error(\"The test wallet only signs on Solana devnet. Nothing was signed.\");",
              "const tx = VersionedTransaction.deserialize(Buffer.from(unsignedBase64, \"base64\"));",
              "const payer = tx.message.staticAccountKeys[0];",
              "if (!payer?.equals(k.publicKey))",
              "  throw Error(\"This transaction is not for your test wallet. Nothing was signed.\");",
              "tx.sign([k]);",
            ]}
            focus={[{ at: cue(s, 0.72) - burner, from: 0, to: 2 }, { at: cue(s, 0.86) - burner, from: 4, to: 6 }]} />
          <Check at={cue(s, 0.7) - burner} x={1260} y={400} width={560}>Signs only on devnet</Check>
          <Check at={cue(s, 0.84) - burner} x={1260} y={480} width={560}>Signs only as its own fee payer</Check>
          <Check at={cue(s, 0.92) - burner} x={1260} y={560} width={560} ok={false}>The server never receives the key</Check>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
}

/* 08 Chat bets */
function Chat({ s }: S) {
  const frame = useCurrentFrame();
  const c = (x: number) => cue(s, x);
  const boxes: Box[] = [
    { id: "cmd", x: 110, y: 270, w: 380, h: 110, title: "/bet … | 3d", sub: "Telegram or Discord", at: c(0.04), color: C.slate },
    { id: "parse", x: 580, y: 270, w: 360, h: 110, title: "parseBet", sub: "Schedule within PREDICT's limits", at: c(0.12) },
    { id: "mk", x: 1030, y: 270, w: 380, h: 110, title: "Invite-only market", sub: "createChatBet", at: c(0.3) },
    { id: "card", x: 1030, y: 520, w: 380, h: 110, title: "Card image", sub: "Rendered on the server", at: c(0.42) },
    { id: "hel", x: 110, y: 520, w: 380, h: 110, title: "Helius webhook", sub: "Pool activity on Solana", at: c(0.6), color: C.gold },
    { id: "edit", x: 580, y: 520, w: 360, h: 110, title: "refreshChatCards", sub: "Edit the card in place", at: c(0.72), color: C.sage },
  ];
  const links = [
    { a: "cmd", b: "parse", at: c(0.1) }, { a: "parse", b: "mk", at: c(0.28) }, { a: "mk", b: "card", at: c(0.4) },
    { a: "hel", b: "edit", at: c(0.66), color: C.gold }, { a: "edit", b: "card", at: c(0.76), color: C.sage },
  ];
  const swap = fade(frame, c(0.8), 8);
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>Chat bets reuse the same core.</Title>
      <Flow boxes={boxes} links={links} tilt={6} />
      <div style={{ position: "absolute", left: 1470, top: 300, width: 380, perspective: 1600, opacity: fade(frame, c(0.44), 14) }}>
        <div style={{ position: "relative", width: 380, height: 200, borderRadius: 14, overflow: "hidden", border: `1px solid ${C.hair}`, transform: `rotateY(-12deg)`, boxShadow: `0 30px 80px #000c, 0 0 ${swap > 0 && swap < 1 ? 60 : 20}px ${C.sage}55` }}>
          <Img src={oldCap("card-empty.png")} style={{ position: "absolute", width: 380, height: 200 }} />
          <Img src={oldCap("card-funded.png")} style={{ position: "absolute", width: 380, height: 200, opacity: swap }} />
        </div>
        <Label at={c(0.84)} x={0} y={220} size={19} color={C.sage} width={380}>Redrawn with who is in, and how much.</Label>
      </div>
      <Code file="lib/chat-bets.ts" at={c(0.16)} x={110} y={690} w={1100} size={18} perLine={1.2}
        lines={[
          "export function parseBet(text: string): ParsedBet {",
          "  const body = text.replace(/^\\/bet(?:@\\w+)?/i, \"\").trim();",
          "  const [rawQuestion, rawDuration] = body.split(\"|\").map((p) => p.trim());",
          "  if (question.length > 160) throw Error(\"Keep the question under 160 characters.\");",
        ]} />
    </AbsoluteFill>
  );
}

/* 09 Keeper */
function Ops({ s }: S) {
  const frame = useCurrentFrame();
  const spin = (frame / 30) * 22;
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>A keeper for the steps anyone may take.</Title>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><filter id="kg"><feGaussianBlur stdDeviation="5" /></filter></defs>
        <circle cx={480} cy={580} r={210} fill="none" stroke={C.hair} strokeWidth={2} />
        <circle cx={480} cy={580} r={210} fill="none" stroke={C.coral} strokeWidth={3} pathLength={1} strokeDasharray="0.2 0.8" strokeDashoffset={-spin / 360} filter="url(#kg)" />
        <circle cx={480} cy={580} r={210} fill="none" stroke="#ffc2b3" strokeWidth={2} pathLength={1} strokeDasharray="0.2 0.8" strokeDashoffset={-spin / 360} />
        <line x1={480} y1={580} x2={480 + 150 * Math.cos(((spin - 90) * Math.PI) / 180)} y2={580 + 150 * Math.sin(((spin - 90) * Math.PI) / 180)} stroke={C.paper} strokeWidth={3} strokeLinecap="round" />
        <circle cx={480} cy={580} r={8} fill={C.paper} />
      </svg>
      <Label at={6} x={330} y={820} width={300} size={22}><div style={{ textAlign: "center" }}>Vercel cron · /api/jobs/keeper</div></Label>
      <Check at={cue(s, 0.12)} x={860} y={330} width={900}>Launch pools the team owns</Check>
      <Check at={cue(s, 0.3)} x={860} y={410} width={900}>Settle or void through PREDICT's permissionless steps</Check>
      <Check at={cue(s, 0.52)} x={860} y={490} width={900} ok={false}>Decide an outcome. Never: only the named resolver can.</Check>
      <div style={{ position: "absolute", left: 860, top: 620, width: 640, padding: "18px 22px", borderRadius: 18, background: "#232328", border: `1px solid ${C.hair}`, boxShadow: "0 30px 70px #000a", opacity: fade(frame, cue(s, 0.72), 14), transform: `translateY(${(1 - fade(frame, cue(s, 0.72), 14)) * 30}px)` }}>
        <div style={{ fontFamily: "DM", fontSize: 18, color: C.coral }}>Sophia · Telegram reminder</div>
        <div style={{ fontFamily: "DM", fontSize: 23, color: C.paper, marginTop: 6 }}>Predictions on "Will the Fed cut?" close in 2 hours.</div>
      </div>
    </AbsoluteFill>
  );
}

/* 10 Sealed forecasts */
function Seal({ s }: S) {
  const frame = useCurrentFrame();
  const hashAt = cue(s, 0.12), memo = cue(s, 0.35), hist = cue(s, 0.66);
  const hash = "sha256 · 9c41 07be 5fd2 a813 e6c0 2b97 41da 0f5e";
  const p = lerp(frame, hashAt, hashAt + 40, 0, 1);
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>Sealed first. Never rewritten.</Title>
      <div style={{ position: "absolute", left: 110, top: 280, display: "flex", alignItems: "center", gap: 26 }}>
        {[{ t: "Forecast and reasoning", c: C.paper }, { t: "+ 32-byte random salt", c: C.gold }].map((b, i) => (
          <div key={i} style={{ padding: "22px 26px", borderRadius: 16, background: "#17171aee", border: `1px solid ${C.hair}`, fontFamily: "DM", fontSize: 24, color: b.c, opacity: fade(frame, i * 8, 14), filter: `blur(${p * (i ? 0 : 3)}px)` }}>{b.t}</div>
        ))}
        <svg width={120} height={40} style={{ opacity: fade(frame, hashAt - 6, 10) }}><path d="M0 20H110M96 8l14 12-14 12" stroke={C.coral} strokeWidth={2.5} fill="none" /></svg>
        <div style={{ padding: "22px 26px", borderRadius: 16, background: "#1d1716f2", border: `1px solid ${C.coral}77`, boxShadow: `0 0 60px ${C.coral}33`, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 21, color: C.coral, minWidth: 560, opacity: fade(frame, hashAt, 10) }}>
          {hash.slice(0, Math.round(p * hash.length))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 1100, top: 430, opacity: fade(frame, memo, 14) }}>
        <Chip at={memo} x={0} y={0} color="#b9b3ff" size={22}>Optional Solana memo anchors the hash</Chip>
      </div>
      <div style={{ position: "absolute", left: 110, top: 520, width: 1000 }}>
        {[
          { t: "Original · YES · 70%", d: "Sealed Dec 7, 14:02. Its score is fixed.", c: C.coral, at: hist, lock: true },
          { t: "Mindshift · 62%", d: "Appended Dec 8, 09:15 with new evidence", c: C.slate, at: hist + 14 },
          { t: "Evidence added", d: "Appended Dec 9, 11:40", c: C.slate, at: hist + 26 },
        ].map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 20, padding: "18px 22px", marginBottom: 12, borderRadius: 16, background: i ? "#151517e6" : "#1d1716f2", border: `1px solid ${i ? C.hair : C.coral + "66"}`, opacity: fade(frame, r.at, 12), transform: `translateY(${(1 - fade(frame, r.at, 12)) * 24}px)` }}>
            <span style={{ width: 12, height: 12, borderRadius: 6, background: r.c, boxShadow: `0 0 12px ${r.c}` }} />
            <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 26, color: C.paper, width: 360 }}>{r.t}</div>
            <div style={{ fontFamily: "DM", fontSize: 21, color: C.slate }}>{r.d}</div>
          </div>
        ))}
      </div>
      <Label at={hist + 6} x={1180} y={560} size={20} color={C.dim} width={600}>Illustrative entries.</Label>
    </AbsoluteFill>
  );
}

/* 11 Failing closed */
function Verify({ s }: S) {
  const frame = useCurrentFrame();
  const tests = cue(s, 0.55);
  const log = [
    "✔ transaction journal binds preparation, wallet signatures, ownership, expiry and ambiguous broadcast recovery",
    "✔ tampered or forged wallet replies are rejected",
    "✔ stale, early, uncertain, mismatched and nonpositive prices never settle",
    "✔ every bet schedule fits PREDICT's funding and trading limits",
    "✔ transaction matching rejects a changed side, amount, mint account or program",
    "✔ team and test accounts are never counted as users",
    "✔ voiding is idempotent and never credits an app balance",
  ];
  return (
    <AbsoluteFill>
      <Atmosphere />
      <Title>Everything fails closed.</Title>
      <Check at={cue(s, 0.12)} x={110} y={280} ok={false} width={760}>A missing price stops a settlement</Check>
      <Check at={cue(s, 0.2)} x={110} y={350} ok={false} width={760}>An ambiguous signature stops a submission</Check>
      <Check at={cue(s, 0.28)} x={110} y={420} ok={false} width={760}>An unclear status is reconciled, never guessed</Check>
      <Check at={cue(s, 0.36)} x={110} y={490} width={760}>And each one says why, in plain language</Check>
      <div style={{ position: "absolute", left: 960, top: 260, width: 860, height: 420, borderRadius: 18, background: "#0f0f12f2", border: `1px solid #ffffff14`, boxShadow: "0 50px 120px #000c", overflow: "hidden", opacity: fade(frame, tests - 20, 14) }}>
        <div style={{ padding: "16px 22px", borderBottom: `1px solid #ffffff10`, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 18, color: C.slate }}>$ npm test && npm run test:e2e</div>
        <div style={{ padding: "16px 22px" }}>
          {log.map((l, i) => (
            <div key={i} style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 17, lineHeight: 1.9, color: C.sage, opacity: fade(frame, tests - 14 + i * 5, 6), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l}</div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 960, top: 720, display: "flex", gap: 80 }}>
        <div><Counter to={84} at={tests} x={0} y={0} size={130} /><Label at={tests + 10} x={0} y={130} size={22} width={300}>service tests</Label></div>
        <div style={{ position: "relative", left: 320 }}><Counter to={41} at={tests + 8} x={0} y={0} size={130} color={C.sage} /><Label at={tests + 18} x={0} y={130} size={22} width={300}>browser tests</Label></div>
      </div>
    </AbsoluteFill>
  );
}

/* 12 Close */
function Close({ s }: S) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame: frame - 2, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill>
      <Atmosphere energy={1.2} />
      <Flash at={2} size={1800} />
      <Img src={staticFile("logo.svg")} style={{ position: "absolute", left: 900, top: 260, width: 120, transform: `scale(${logo})`, filter: `drop-shadow(0 0 40px ${C.coral}aa)` }} />
      <Kinetic text="One event. Multiple connected markets." at={f(0.6)} x={160} y={400} size={88} width={1600} align="center" accent={["connected"]} />
      <Label at={f(2.2)} x={0} y={650} width={1920} size={36} color={C.coral}><div style={{ textAlign: "center" }}>sophiax402.dev</div></Label>
      <Label at={f(2.8)} x={0} y={712} width={1920} size={25}><div style={{ textAlign: "center" }}>github.com/Reinasboo/Sophia-prediction</div></Label>
      <Label at={f(3.4)} x={0} y={770} width={1920} size={22} color={C.dim}><div style={{ textAlign: "center" }}>Solana devnet · test USDC · PREDICT pm-AMM</div></Label>
    </AbsoluteFill>
  );
}

const SCENES: Record<string, (p: S) => React.ReactElement> = {
  "t01-title": Open, "t02-arch": Arch, "t03-model": Model, "t04-lifecycle": Lifecycle, "t05-amm": Amm, "t06-journal": Journal,
  "t07-wallets": Wallets, "t08-chat": Chat, "t09-ops": Ops, "t10-privacy": Seal, "t11-verify": Verify, "t12-close": Close,
};

export function SophiaTech() {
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
      <Audio src={staticFile("films/score-tech.wav")} volume={0.5} />
      <Chapter scenes={scenes} total={timing.total} film="Sophia · technical" />
      <Captions scenes={scenes} />
      <Finish />
    </AbsoluteFill>
  );
}
export const TECH_FRAMES = Math.ceil(timing.total * 30);
