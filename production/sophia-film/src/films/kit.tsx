import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import "../style.css";

/*
 * Motion kit for the pitch and technical films. Brand: graphite, paper, signal coral and sage,
 * Manrope display and DM Sans text. Depth comes from real 3D projection, focus blur and light,
 * never from stock effects. Every product image is a capture of the live app.
 */
export const FPS = 30;
export const C = {
  ink: "#0c0c0e", ink2: "#141417", panel: "#18181b", paper: "#f1efe9", slate: "#a2a1a9", dim: "#6d6c74",
  coral: "#ff8b70", sage: "#a9c9b1", hair: "#2c2c31", gold: "#e8c58a",
};
export const ease = Easing.bezier(0.22, 0.7, 0.15, 1);
export const easeIO = Easing.bezier(0.65, 0, 0.35, 1);
export const f = (s: number) => Math.round(s * FPS);
export const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const lerp = (frame: number, a: number, b: number, from: number, to: number, e = ease) =>
  interpolate(frame, [a, b], [from, to], { ...cl, easing: e });
export const fade = (frame: number, at: number, len = 14) => lerp(frame, at, at + len, 0, 1);
export const fadeOut = (frame: number, end: number, len = 14) => lerp(frame, end - len, end, 1, 0);
export const cap = (name: string) => staticFile(`films/captures/${name}`);
export const oldCap = (name: string) => staticFile(`demo/captures/${name}`);

export type Timed = { id: string; chapter: string; start: number; length: number; audioStart: number; audio: number; captions: { text: string; start: number; end: number }[] };
/** Local frame at which a given fraction of the scene's narration is reached. */
export const cue = (s: Timed, frac: number) => f(s.audioStart - s.start + frac * s.audio);

/* ---------- Atmosphere ---------- */

export function Atmosphere({ tint = C.coral, second = C.sage, energy = 1 }: { tint?: string; second?: string; energy?: number }) {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: -500 + Math.sin(t * 0.13) * 160, bottom: -700 + Math.cos(t * 0.11) * 90, width: 1700, height: 1300, background: `radial-gradient(ellipse at center, ${tint}2a, transparent 62%)`, opacity: 0.85 * energy, filter: "blur(30px)" }} />
      <div style={{ position: "absolute", right: -600 + Math.cos(t * 0.09) * 180, top: -700 + Math.sin(t * 0.12) * 120, width: 1800, height: 1300, background: `radial-gradient(ellipse at center, ${second}1c, transparent 60%)`, opacity: 0.9 * energy, filter: "blur(30px)" }} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, opacity: 0.07 }}>
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} d={`M${-300 + i * 105 + ((t * 6) % 105)} 1120L${300 + i * 105 + ((t * 6) % 105)} -40`} stroke={C.slate} strokeWidth={1} />
        ))}
      </svg>
    </AbsoluteFill>
  );
}

/** Grain and vignette over everything: binds captures, type and light into one image. */
export function Finish() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 70% at 50% 46%, transparent 55%, #000000a8 100%)" }} />
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile(`films/grain-${Math.floor(frame / 2) % 4}.png`)})`, backgroundSize: "384px 384px", opacity: 0.055, mixBlendMode: "overlay" }} />
    </AbsoluteFill>
  );
}

/** A bloom of light used on reveals. */
export function Flash({ at, color = C.coral, size = 1600, x = 960, y = 540 }: { at: number; color?: string; size?: number; x?: number; y?: number }) {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [at - 4, at, at + 26], [0, 1, 0], cl);
  if (o <= 0) return null;
  return <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: "50%", background: `radial-gradient(circle, ${color}66, ${color}14 35%, transparent 65%)`, opacity: o, mixBlendMode: "screen", transform: `scale(${0.6 + 0.6 * (1 - o)})` }} />;
}

/* ---------- Type ---------- */

export function Kinetic({ text, at, x, y, size = 96, width = 1600, color = C.paper, weight = 600, stagger = 0.8, accent, align = "left", font = "Manrope", lineHeight = 1.04 }: {
  text: string; at: number; x: number; y: number; size?: number; width?: number; color?: string; weight?: number; stagger?: number; accent?: string[]; align?: "left" | "center"; font?: string; lineHeight?: number;
}) {
  const frame = useCurrentFrame();
  let k = 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, width, fontFamily: font, fontWeight: weight, fontSize: size, lineHeight, letterSpacing: font === "Manrope" ? -size * 0.035 : 0, color, textAlign: align }}>
      {text.split(" ").map((word, wi) => (
        <span key={wi} style={{ display: "inline-block", whiteSpace: "nowrap", marginRight: size * 0.24 }}>
          {[...word].map((ch, ci) => {
            const s = at + (k++) * stagger;
            const p = lerp(frame, s, s + 16, 0, 1);
            const hot = accent?.some((a) => word.replace(/[.,?:]/g, "") === a);
            return (
              <span key={ci} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * size * 0.42}px) rotateX(${(1 - p) * 70}deg)`, filter: `blur(${(1 - p) * 10}px)`, color: hot ? C.coral : undefined }}>
                {ch}
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
}

export function Label({ children, at, x, y, color = C.slate, size = 24, width, mono = false }: { children: React.ReactNode; at: number; x: number; y: number; color?: string; size?: number; width?: number; mono?: boolean }) {
  const frame = useCurrentFrame();
  const p = fade(frame, at, 16);
  return (
    <div style={{ position: "absolute", left: x, top: y, width, fontFamily: mono ? "ui-monospace, Consolas, monospace" : "DM", fontSize: size, lineHeight: 1.45, color, opacity: p, transform: `translateY(${(1 - p) * 14}px)`, filter: `blur(${(1 - p) * 6}px)` }}>
      {children}
    </div>
  );
}

export function Counter({ to, at, len = 40, x, y, size = 200, suffix = "", color = C.paper }: { to: number; at: number; len?: number; x: number; y: number; size?: number; suffix?: string; color?: string }) {
  const frame = useCurrentFrame();
  const v = Math.round(lerp(frame, at, at + len, 0, to, Easing.out(Easing.cubic)));
  return <div style={{ position: "absolute", left: x, top: y, fontFamily: "Manrope", fontWeight: 600, fontSize: size, letterSpacing: -size * 0.045, color, opacity: fade(frame, at, 8), lineHeight: 0.9, fontVariantNumeric: "tabular-nums" }}>{v}{suffix}</div>;
}

/* ---------- Screens ---------- */

export type Pose = { rx: number; ry: number; rz?: number; z: number; x: number; y: number; s?: number };
export type CursorKey = { at: number; x: number; y: number; click?: boolean };

function Cursor({ keys, frame }: { keys: CursorKey[]; frame: number }) {
  if (!keys.length || frame < keys[0].at - 10) return null;
  let i = 0;
  while (i < keys.length - 1 && frame >= keys[i + 1].at) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const p = b === a ? 1 : lerp(frame, a.at, b.at, 0, 1, easeIO);
  const x = a.x + (b.x - a.x) * p, y = a.y + (b.y - a.y) * p;
  const clicks = keys.filter((k) => k.click && frame >= k.at && frame < k.at + 22);
  const press = keys.some((k) => k.click && frame >= k.at - 3 && frame < k.at + 4);
  return (
    <>
      {clicks.map((k, j) => {
        const q = (frame - k.at) / 22;
        return <div key={j} style={{ position: "absolute", left: k.x - 50, top: k.y - 50, width: 100, height: 100, borderRadius: "50%", border: `3px solid ${C.coral}`, opacity: 1 - q, transform: `scale(${0.2 + q * 1.3})`, boxShadow: `0 0 30px ${C.coral}88` }} />;
      })}
      <svg width={44} height={44} viewBox="0 0 24 24" style={{ position: "absolute", left: x - 6, top: y - 4, opacity: fade(frame, keys[0].at - 10, 10), transform: `scale(${press ? 0.86 : 1})`, filter: "drop-shadow(0 6px 10px #000a)" }}>
        <path d="M5 3l14 8-6 1.6L9.6 19z" fill={C.paper} stroke={C.ink} strokeWidth={1.3} strokeLinejoin="round" />
      </svg>
    </>
  );
}

/**
 * A live-app capture on a floating 3D pane: it moves between poses, can scroll a tall capture,
 * carries a cursor and focus rings in its own space, and catches a sweep of light.
 */
export function Screen({ src, iw, ih, width, height, from, to, t0 = 0, t1, scroll, cursor = [], rings = [], sweep, radius = 18, glow = C.coral, reflect = true, opacity = 1, children }: {
  src: string; iw: number; ih: number; width: number; height: number; from: Pose; to: Pose; t0?: number; t1: number;
  scroll?: [number, number, number, number]; cursor?: CursorKey[]; rings?: { at: number; until?: number; x: number; y: number; w: number; h: number; label?: string; side?: "above" | "below" | "right" }[];
  sweep?: number; radius?: number; glow?: string; reflect?: boolean; opacity?: number; children?: React.ReactNode;
}) {
  const frame = useCurrentFrame();
  const p = lerp(frame, t0, t1, 0, 1, easeIO);
  const mix = (k: keyof Pose) => ((from[k] ?? (k === "s" ? 1 : 0)) as number) + (((to[k] ?? (k === "s" ? 1 : 0)) as number) - ((from[k] ?? (k === "s" ? 1 : 0)) as number)) * p;
  const imgH = (width * ih) / iw;
  const sy = scroll ? lerp(frame, scroll[0], scroll[1], scroll[2], scroll[3], easeIO) * (imgH - height) : 0;
  const sw = sweep !== undefined ? lerp(frame, sweep, sweep + 34, -0.4, 1.4, Easing.inOut(Easing.quad)) : -1;
  const pane = (mirror: boolean) => (
    <div style={{ position: "absolute", inset: 0, borderRadius: radius, overflow: "hidden", background: C.ink2, border: `1px solid #ffffff14`, boxShadow: mirror ? undefined : `0 60px 140px #000000c0, 0 0 0 1px #00000080, 0 0 120px ${glow}18` }}>
      <Img src={src} style={{ position: "absolute", left: 0, top: -sy, width, height: imgH }} />
      {!mirror && rings.map((r, i) => {
        const o = fade(frame, r.at, 10) * (r.until ? fadeOut(frame, r.until, 10) : 1);
        if (o <= 0) return null;
        const pulse = 1 + 0.015 * Math.sin((frame - r.at) / 5);
        return (
          <div key={i} style={{ position: "absolute", left: r.x, top: r.y - sy, width: r.w, height: r.h, opacity: o, transform: `scale(${(0.94 + 0.06 * o) * pulse})` }}>
            <div style={{ position: "absolute", inset: -6, borderRadius: 14, border: `2.5px solid ${C.coral}`, boxShadow: `0 0 0 8px ${C.coral}1f, 0 0 40px ${C.coral}55` }} />
            {r.label && (
              <div style={{ position: "absolute", whiteSpace: "nowrap", background: C.coral, color: C.ink, fontFamily: "DM", fontWeight: 600, fontSize: 22, padding: "8px 16px", borderRadius: 10, ...(r.side === "above" ? { left: -6, bottom: "calc(100% + 18px)" } : r.side === "right" ? { left: "calc(100% + 22px)", top: -6 } : { left: -6, top: "calc(100% + 18px)" }) }}>
                {r.label}
              </div>
            )}
          </div>
        );
      })}
      {!mirror && <Cursor keys={cursor} frame={frame} />}
      {!mirror && children}
      {sw > -0.4 && sw < 1.4 && (
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(105deg, transparent ${sw * 100 - 18}%, #ffffff1c ${sw * 100 - 4}%, #ffffff30 ${sw * 100}%, transparent ${sw * 100 + 10}%)`, mixBlendMode: "screen" }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, #ffffff0a, transparent 22%)" }} />
    </div>
  );
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, perspective: 2400, perspectiveOrigin: "50% 45%", opacity }}>
      <div style={{ position: "absolute", left: mix("x") - width / 2, top: mix("y") - height / 2, width, height, transformStyle: "preserve-3d", transform: `translateZ(${mix("z")}px) rotateX(${mix("rx")}deg) rotateY(${mix("ry")}deg) rotateZ(${mix("rz")}deg) scale(${mix("s")})` }}>
        {pane(false)}
        {reflect && (
          <div style={{ position: "absolute", left: 0, top: height + 14, width, height, transform: "scaleY(-1)", opacity: 0.16, maskImage: "linear-gradient(to top, #000 0%, transparent 38%)", WebkitMaskImage: "linear-gradient(to top, #000 0%, transparent 38%)", filter: "blur(2px)" }}>
            {pane(true)}
          </div>
        )}
      </div>
    </div>
  );
}

/** A phone pane with the same depth and light treatment. */
export function Phone({ src, x, y, h, from, to, t0 = 0, t1, cursor = [], opacity = 1 }: { src: string; x: number; y: number; h: number; from: Pose; to: Pose; t0?: number; t1: number; cursor?: CursorKey[]; opacity?: number }) {
  const w = (h * 780) / 1688;
  return (
    <Screen src={src} iw={780} ih={1688} width={w} height={h} from={{ ...from, x: x + from.x, y: y + from.y }} to={{ ...to, x: x + to.x, y: y + to.y }} t0={t0} t1={t1} cursor={cursor} radius={44} opacity={opacity} reflect={false} />
  );
}

/* ---------- 3D constellation ---------- */

export type Node3 = { id: string; label: string; kind: "event" | "action" | "consequence" | "combination" | "plain"; x: number; y: number; z: number; at: number; tag?: string; hidden?: boolean };
export type Edge3 = { a: string; b: string; at: number; dashed?: boolean };
const KIND: Record<Node3["kind"], { color: string; name: string }> = {
  event: { color: C.coral, name: "Event" },
  action: { color: C.gold, name: "Action" },
  consequence: { color: C.sage, name: "Consequence" },
  combination: { color: "#b9b3ff", name: "Combination" },
  plain: { color: C.slate, name: "" },
};

/** Nodes in real 3D, orbiting with depth of field; edges draw in and carry light. */
export function Constellation({ nodes, edges, yaw = [0, 0], pitch = 12, t0 = 0, t1 = 300, cx = 960, cy = 540, dist = 1500, scale = 1, focus = 0, split = 0, dimAll = 0, cardW = 360, showKinds = true, packets = true }: {
  nodes: Node3[]; edges: Edge3[]; yaw?: [number, number]; pitch?: number; t0?: number; t1?: number; cx?: number; cy?: number; dist?: number; scale?: number;
  focus?: number; split?: number; dimAll?: number; cardW?: number; showKinds?: boolean; packets?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = ((yaw[0] + (yaw[1] - yaw[0]) * lerp(frame, t0, t1, 0, 1, Easing.inOut(Easing.sin))) * Math.PI) / 180;
  const pr = (pitch * Math.PI) / 180;
  const proj = new Map<string, { x: number; y: number; z: number; k: number; pop: number }>();
  for (const n of nodes) {
    const sx = n.x * (1 + split * 0.6), sy = n.y * (1 + split * 0.6), sz = n.z;
    const x1 = sx * Math.cos(a) + sz * Math.sin(a), z1 = -sx * Math.sin(a) + sz * Math.cos(a);
    const y2 = sy * Math.cos(pr) - z1 * Math.sin(pr), z2 = sy * Math.sin(pr) + z1 * Math.cos(pr);
    const k = (dist / (dist + z2)) * scale;
    const pop = spring({ frame: frame - n.at, fps, config: { damping: 14, stiffness: 120, mass: 0.7 } });
    proj.set(n.id, { x: cx + x1 * k, y: cy + y2 * k, z: z2, k, pop });
  }
  const sorted = [...nodes].sort((p, q) => proj.get(q.id)!.z - proj.get(p.id)!.z);
  return (
    <AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
        </defs>
        {edges.map((e, i) => {
          const p = proj.get(e.a)!, q = proj.get(e.b)!;
          const draw = lerp(frame, e.at, e.at + 22, 0, 1);
          if (draw <= 0) return null;
          const mx = (p.x + q.x) / 2 + (q.y - p.y) * 0.12, my = (p.y + q.y) / 2 - (q.x - p.x) * 0.12;
          const d = `M${p.x} ${p.y}Q${mx} ${my} ${q.x} ${q.y}`;
          const depth = Math.max(0.25, Math.min(1, 1 - (p.z + q.z) / 2 / 1600));
          const snap = 1 - split;
          const pts = packets && snap > 0.5 ? [0, 0.5].map((o) => ((frame - e.at) / 70 + o + i * 0.17) % 1) : [];
          return (
            <g key={i} opacity={(1 - dimAll * 0.85) * snap}>
              <path d={d} fill="none" stroke={C.coral} strokeOpacity={0.25 * depth} strokeWidth={6} filter="url(#glow)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
              <path d={d} fill="none" stroke={e.dashed ? C.slate : "#ffb3a1"} strokeOpacity={0.75 * depth} strokeWidth={1.6} pathLength={1} strokeDasharray={e.dashed ? "0.012 0.012" : 1} strokeDashoffset={e.dashed ? 0 : 1 - draw} />
              {draw >= 1 && pts.map((t, j) => {
                const x = (1 - t) ** 2 * p.x + 2 * (1 - t) * t * mx + t * t * q.x, y = (1 - t) ** 2 * p.y + 2 * (1 - t) * t * my + t * t * q.y;
                return <circle key={j} cx={x} cy={y} r={4} fill="#ffd9cf" opacity={Math.sin(Math.PI * t) * depth} filter="url(#glow)" />;
              })}
            </g>
          );
        })}
      </svg>
      {sorted.map((n) => {
        const p = proj.get(n.id)!;
        if (p.pop <= 0.001 || n.hidden) return null;
        const blur = Math.min(9, Math.abs(p.z - focus) / 120);
        const kind = KIND[n.kind];
        const hero = n.kind === "event";
        const w = hero ? cardW * 1.25 : cardW;
        return (
          <div key={n.id} style={{ position: "absolute", left: p.x, top: p.y, width: w, transform: `translate(-50%, -50%) scale(${p.k * (0.6 + 0.4 * p.pop)})`, opacity: Math.min(1, p.pop) * (1 - dimAll * 0.7), filter: `blur(${blur}px)`, zIndex: Math.round(3000 - p.z) }}>
            <div style={{ padding: hero ? "26px 30px" : "20px 24px", borderRadius: 18, background: hero ? "#1d1716ee" : "#17171aea", border: `1px solid ${kind.color}55`, boxShadow: `0 30px 70px #000a, 0 0 ${hero ? 80 : 40}px ${kind.color}${hero ? "40" : "22"}, inset 0 1px 0 #ffffff12` }}>
              {showKinds && kind.name && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "DM", fontSize: 18, color: kind.color, marginBottom: 10, letterSpacing: 0.4 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 5, background: kind.color, boxShadow: `0 0 12px ${kind.color}` }} />
                  {kind.name}{n.tag ? <span style={{ color: C.dim }}>· {n.tag}</span> : null}
                </div>
              )}
              <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: hero ? 30 : 23, lineHeight: 1.18, letterSpacing: -0.5, color: C.paper }}>{n.label}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/* ---------- Code ---------- */

const KW = /\b(export|function|const|let|if|throw|return|await|async|new|import|from|for|of|type|null|true|false)\b/g;
function highlight(line: string) {
  const out: React.ReactNode[] = [];
  const re = /(\/\/.*$|\/\*.*?\*\/|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|\b\d[\d_]*\b|\b(?:export|function|const|let|if|throw|return|await|async|new|import|from|for|of|type|null|true|false)\b|\b[A-Za-z_]\w*(?=\())/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const tok = m[0];
    const color = tok.startsWith("//") || tok.startsWith("/*") ? "#6f6e78" : /^["`]/.test(tok) ? "#c9dcc5" : /^\d/.test(tok) ? C.gold : KW.test(tok) ? "#ffb3a1" : "#9fc2ff";
    KW.lastIndex = 0;
    out.push(<span key={k++} style={{ color, fontStyle: tok.startsWith("//") ? "italic" : undefined }}>{tok}</span>);
    last = m.index + tok.length;
  }
  out.push(line.slice(last));
  return out;
}

/** Real code from the repository: lines type in, then a focus band settles on what matters. */
export function Code({ file, lines, at, x, y, w, size = 21, focus, perLine = 2.2, from, to, t1 }: {
  file: string; lines: string[]; at: number; x: number; y: number; w: number; size?: number; focus?: { at: number; from: number; to: number }[]; perLine?: number;
  from?: Pose; to?: Pose; t1?: number;
}) {
  const frame = useCurrentFrame();
  const lh = size * 1.62;
  const h = lines.length * lh + 90;
  const pose = from && to ? (() => { const p = lerp(frame, at, t1 ?? at + 200, 0, 1, easeIO); return { rx: from.rx + (to.rx - from.rx) * p, ry: from.ry + (to.ry - from.ry) * p, z: from.z + (to.z - from.z) * p }; })() : { rx: 0, ry: 0, z: 0 };
  const active = focus?.filter((fo) => frame >= fo.at).at(-1);
  const band = active ? lerp(frame, active.at, active.at + 14, 0, 1) : 0;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, perspective: 2200 }}>
      <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: 18, background: "#111114f2", border: `1px solid #ffffff14`, boxShadow: `0 50px 120px #000c, 0 0 100px ${C.coral}12`, opacity: fade(frame, at - 6, 14), transform: `translateZ(${pose.z}px) rotateX(${pose.rx}deg) rotateY(${pose.ry}deg)`, overflow: "hidden" }}>
        <div style={{ height: 52, display: "flex", alignItems: "center", gap: 9, padding: "0 20px", borderBottom: `1px solid #ffffff10` }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.55 }} />)}
          <span style={{ marginLeft: 14, fontFamily: "ui-monospace, Consolas, monospace", fontSize: 17, color: C.slate }}>{file}</span>
        </div>
        <div style={{ position: "relative", padding: "20px 0" }}>
          {active && (
            <div style={{ position: "absolute", left: 0, right: 0, top: 20 + active.from * lh - 4, height: (active.to - active.from + 1) * lh + 8, background: `${C.coral}16`, borderLeft: `3px solid ${C.coral}`, opacity: band }} />
          )}
          {lines.map((line, i) => {
            const s = at + i * perLine;
            const p = lerp(frame, s, s + 10, 0, 1);
            const inFocus = !active || (i >= active.from && i <= active.to);
            return (
              <div key={i} style={{ display: "flex", height: lh, alignItems: "center", fontFamily: "ui-monospace, Consolas, monospace", fontSize: size, whiteSpace: "pre", color: C.paper, opacity: p * (inFocus ? 1 : 1 - 0.6 * band), transform: `translateX(${(1 - p) * 18}px)` }}>
                <span style={{ width: 64, textAlign: "right", paddingRight: 22, color: "#4d4c55", fontSize: size * 0.8 }}>{i + 1}</span>
                <span>{highlight(line)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Diagrams ---------- */

export type Box = { id: string; x: number; y: number; w: number; h: number; title: string; sub?: string; at: number; color?: string; icon?: string };
/** Boxes connected by routed lines that carry packets of light, the signal moving through the system. */
export function Flow({ boxes, links, z = 0, tilt = 0 }: { boxes: Box[]; links: { a: string; b: string; at: number; label?: string; color?: string; bend?: number; speed?: number }[]; z?: number; tilt?: number }) {
  const frame = useCurrentFrame();
  const by = new Map(boxes.map((b) => [b.id, b]));
  const edge = (b: Box, to: Box) => {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, tx = to.x + to.w / 2, ty = to.y + to.h / 2;
    const dx = tx - cx, dy = ty - cy;
    if (Math.abs(dx) / b.w > Math.abs(dy) / b.h) return { x: cx + Math.sign(dx) * b.w / 2, y: cy };
    return { x: cx, y: cy + Math.sign(dy) * b.h / 2 };
  };
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 2400 }}>
      <div style={{ position: "absolute", inset: 0, transform: `translateZ(${z}px) rotateX(${tilt}deg)`, transformStyle: "preserve-3d" }}>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <defs><filter id="fglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" /></filter></defs>
          {links.map((l, i) => {
            const A = by.get(l.a)!, B = by.get(l.b)!;
            const p = edge(A, B), q = edge(B, A);
            const bend = l.bend ?? 0;
            const mx = (p.x + q.x) / 2 + (q.y - p.y) * bend, my = (p.y + q.y) / 2 - (q.x - p.x) * bend;
            const d = `M${p.x} ${p.y}Q${mx} ${my} ${q.x} ${q.y}`;
            const draw = lerp(frame, l.at, l.at + 18, 0, 1);
            if (draw <= 0) return null;
            const col = l.color ?? C.coral;
            const speed = l.speed ?? 46;
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={col} strokeOpacity={0.22} strokeWidth={7} filter="url(#fglow)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
                <path d={d} fill="none" stroke={col} strokeOpacity={0.7} strokeWidth={1.8} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
                {draw >= 1 && [0, 0.33, 0.66].map((o, j) => {
                  const t = ((frame - l.at) / speed + o) % 1;
                  const x = (1 - t) ** 2 * p.x + 2 * (1 - t) * t * mx + t * t * q.x, y = (1 - t) ** 2 * p.y + 2 * (1 - t) * t * my + t * t * q.y;
                  return <circle key={j} cx={x} cy={y} r={4.5} fill="#fff1ec" opacity={Math.sin(Math.PI * t)} filter="url(#fglow)" />;
                })}
                {l.label && <text x={mx} y={my - 12} textAnchor="middle" fill={C.slate} fontFamily="DM" fontSize={19} opacity={draw}>{l.label}</text>}
              </g>
            );
          })}
        </svg>
        {boxes.map((b) => {
          const p = lerp(frame, b.at, b.at + 18, 0, 1);
          const col = b.color ?? C.coral;
          return (
            <div key={b.id} style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, padding: "18px 22px", borderRadius: 16, background: "#17171ae8", border: `1px solid ${col}50`, boxShadow: `0 30px 70px #000b, 0 0 50px ${col}1c, inset 0 1px 0 #ffffff10`, opacity: p, transform: `translateY(${(1 - p) * 26}px) scale(${0.94 + 0.06 * p})`, filter: `blur(${(1 - p) * 8}px)`, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <div style={{ fontFamily: "Manrope", fontWeight: 600, fontSize: 27, letterSpacing: -0.5, color: C.paper, lineHeight: 1.15 }}>{b.title}</div>
              {b.sub && <div style={{ fontFamily: "DM", fontSize: 18, color: C.slate, marginTop: 6, lineHeight: 1.35 }}>{b.sub}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Chrome ---------- */

export function Captions({ scenes }: { scenes: Timed[] }) {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const c = scenes.flatMap((s) => s.captions).find((c) => t >= c.start - 0.05 && t < c.end + 0.12);
  if (!c) return null;
  const o = Math.min(1, (t - (c.start - 0.05)) / 0.12, (c.end + 0.12 - t) / 0.12);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 58, display: "flex", justifyContent: "center", opacity: o }}>
      <div style={{ maxWidth: 1300, padding: "12px 24px", background: "#0c0c0ec4", backdropFilter: "blur(10px)", border: "1px solid #ffffff0d", borderRadius: 12, fontFamily: "DM", fontSize: 33, lineHeight: 1.35, color: C.paper, textAlign: "center" }}>{c.text}</div>
    </div>
  );
}

/** Chapter marker and progress, so a judge always knows where they are. */
export function Chapter({ scenes, total, film }: { scenes: Timed[]; total: number; film: string }) {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const chaptered = scenes.filter((s) => s.chapter);
  const s = chaptered.filter((c) => t >= c.start).at(-1);
  const cur = scenes.filter((c) => t >= c.start).at(-1);
  if (!s || !cur?.chapter) return null;
  const local = frame - f(s.start);
  const o = fade(local, 6, 16) * fadeOut(frame, f(s.start + s.length) + 8, 12);
  const idx = chaptered.indexOf(s) + 1;
  return (
    <div style={{ position: "absolute", left: 96, top: 64, display: "flex", alignItems: "center", gap: 18, opacity: o, fontFamily: "DM", fontSize: 21, color: C.slate }}>
      <Img src={staticFile("logo.svg")} style={{ width: 26 }} />
      <span style={{ color: C.paper }}>{film}</span>
      <span style={{ width: 120, height: 2, background: "#ffffff1a", position: "relative" }}>
        <span style={{ position: "absolute", left: 0, top: 0, height: 2, width: `${(t / total) * 100}%`, background: C.coral }} />
      </span>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{String(idx).padStart(2, "0")}</span>
      <span style={{ color: C.paper }}>{s.chapter}</span>
    </div>
  );
}

/** Scene envelope: a lens-like entrance and exit (scale, focus, light), overlapping the next scene. */
export function Lens({ len, children, enter = true }: { len: number; children: React.ReactNode; enter?: boolean }) {
  const frame = useCurrentFrame();
  const i = enter ? lerp(frame, 0, 18, 0, 1) : 1;
  const o = lerp(frame, len - 2, len + 14, 1, 0, Easing.in(Easing.quad));
  return (
    <AbsoluteFill style={{ opacity: Math.min(i, o), transform: `scale(${1.05 - 0.05 * i + (1 - o) * 0.035})`, filter: `blur(${(1 - i) * 14 + (1 - o) * 10}px)` }}>
      {children}
    </AbsoluteFill>
  );
}
