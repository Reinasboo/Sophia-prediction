// Builds each film's timeline from its measured narration, writes captions (burned-in timings
// and an SRT), and synthesises an original score with sound design cued to the cuts.
//   node scripts/films-prepare.mjs pitch|tech
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import probe from "ffprobe-static";

const film = process.argv[2];
const story = JSON.parse(fs.readFileSync(`src/films/${film}-story.json`, "utf8"));
const FPS = 30, LEAD = 0.55;
const TAIL = {
  pitch: { default: 0.9, "p01-open": 3.2, "p02-problem": 1.2, "p03-reveal": 1.6, "p06-chat": 1.4, "p08-proof": 1.3, "p10-close": 5.2 },
  tech: { default: 0.95, "t01-title": 1.8, "t02-arch": 1.4, "t04-lifecycle": 1.4, "t06-journal": 1.4, "t07-wallets": 1.2, "t12-close": 5 },
}[film];
const HEAD = { "p01-open": 1.1, "p03-reveal": 1.4, "t01-title": 1.6 }; // silence for a visual beat
const duration = (f) => Number(JSON.parse(execFileSync(probe.path, ["-v", "quiet", "-show_format", "-of", "json", f], { encoding: "utf8" })).format.duration);

function chunks(text) {
  const out = [];
  for (const sentence of text.split(/(?<=[.?!:])\s+/)) {
    const prev = out.at(-1);
    if (prev && prev.length + sentence.length + 1 <= 44) { out[out.length - 1] = `${prev} ${sentence}`; continue; }
    const parts = Math.ceil(sentence.length / 56), target = sentence.length / parts;
    let cur = "";
    for (const w of sentence.split(" ")) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && next.length > target + 6) { out.push(cur); cur = w; } else cur = next;
    }
    out.push(cur);
  }
  return out;
}

let t = 0;
const scenes = story.map((s) => {
  const audio = duration(`public/films/audio/${s.id}.mp3`);
  const lead = HEAD[s.id] ?? LEAD;
  const length = lead + audio + (TAIL[s.id] ?? TAIL.default);
  const parts = chunks(s.caption || s.text);
  const total = parts.reduce((n, p) => n + p.length + 4, 0);
  let c = t + lead;
  const captions = parts.map((text) => {
    const d = (audio * (text.length + 4)) / total;
    const cap = { text, start: c, end: c + d };
    c += d;
    return cap;
  });
  const scene = { id: s.id, chapter: s.chapter, text: s.text, start: t, length, audioStart: t + lead, audio, captions };
  t += length;
  return scene;
});
const total = t;
fs.writeFileSync(`src/films/${film}-timing.json`, JSON.stringify({ fps: FPS, total, scenes }, null, 2));
const stamp = (x) => new Date(x * 1000).toISOString().slice(11, 23).replace(".", ",");
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync(`out/sophia-${film}.srt`, scenes.flatMap((s) => s.captions).map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join("\n"));

/* ---------- Score ---------- */
const rate = 48000, seconds = Math.ceil(total + 1), n = seconds * rate;
const L = new Float32Array(n), R = new Float32Array(n);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const progression = film === "pitch"
  ? [[45, 52, 57, 60, 64], [41, 48, 53, 57, 64], [36, 43, 52, 55, 62], [43, 50, 55, 59, 62]] // Am9 Fmaj7 C(add9) G
  : [[50, 57, 60, 65, 69], [46, 53, 58, 62, 65], [43, 50, 55, 58, 62], [45, 52, 57, 61, 64]]; // Dm9 Bb Gm A
const BPM = film === "pitch" ? 92 : 84, beat = 60 / BPM, BAR = beat * 8;
const reveal = film === "pitch" ? scenes.find((s) => s.id === "p03-reveal").start : scenes[1].start;
const cuts = scenes.map((s) => s.start).slice(1);
const hits = film === "pitch" ? [reveal, scenes.at(-1).start] : [scenes[0].start + 1.2, scenes.at(-1).start];
const speaking = (time) => scenes.some((s) => time >= s.audioStart - 0.2 && time <= s.audioStart + s.audio + 0.2);

// Pads and pulse
for (let i = 0; i < n; i++) {
  const time = i / rate, idx = Math.floor(time / BAR), into = time - idx * BAR;
  const cur = progression[idx % 4], prev = progression[(idx + 3) % 4];
  const blend = Math.min(1, into / 1.2), bright = 0.5 + 0.3 * Math.sin(time * 0.09);
  let l = 0, r = 0;
  const pad = (notes, g) => notes.forEach((m, k) => {
    const f = hz(m), d = 1 + (k % 2 ? 0.0024 : -0.002);
    const tone = (ph) => Math.sin(ph) + 0.3 * bright * Math.sin(2 * ph) + 0.12 * bright * Math.sin(3 * ph);
    const a = tone(2 * Math.PI * f * time), b = tone(2 * Math.PI * f * d * time), amp = (k ? 0.016 : 0.03) * g;
    l += (a * 0.65 + b * 0.35) * amp; r += (a * 0.35 + b * 0.65) * amp;
  });
  pad(cur, blend); if (blend < 1) pad(prev, 1 - blend);
  // Pulse: soft muted plucks on eighths after the reveal, sidechain-like swell.
  if (time > reveal && time < total - 4) {
    const e = time % (beat / 2), step = Math.floor(time / (beat / 2)) % 8;
    const note = cur[[2, 3, 4, 3, 2, 4, 3, 1][step]] + 12;
    const env = Math.exp(-e * 14) * 0.022;
    const v = Math.sin(2 * Math.PI * hz(note) * e) * env;
    if (step % 2) { l += v * 0.4; r += v; } else { l += v; r += v * 0.4; }
    // Heartbeat sub on each beat
    const kb = time % beat, kick = Math.sin(2 * Math.PI * (48 + 60 * Math.exp(-kb * 30)) * kb) * Math.exp(-kb * 9) * 0.05;
    l += kick; r += kick;
  }
  const duck = 1 - 0.55 * Math.min(1, Math.max(0, (time - 0) / 1)); // pads already quiet; master ducking below
  const fade = Math.min(1, time / 2.2, (seconds - time) / 3.5);
  L[i] = l * fade * duck * 1.6; R[i] = r * fade * duck * 1.6;
}
// Sound design: whooshes on cuts, risers into hits, impacts on hits.
const add = (at, len, fn) => {
  const s0 = Math.max(0, Math.round(at * rate)), s1 = Math.min(n, s0 + Math.round(len * rate));
  let lp = 0, lp2 = 0;
  for (let i = s0; i < s1; i++) { const [a, b] = fn((i - s0) / rate, len, () => { const x = rand(); lp += 0.08 * (x - lp); lp2 += 0.3 * (x - lp2); return [lp, lp2]; }); L[i] += a; R[i] += b; }
};
for (const c of cuts) add(c - 0.35, 0.9, (u, len, noise) => {
  const [lo, mid] = noise(), env = Math.sin(Math.PI * (u / len)) ** 2, pan = u / len;
  const v = (lo * 0.8 + mid * 0.25) * env * 0.12;
  return [v * (1 - pan * 0.7), v * (0.3 + pan * 0.7)];
});
for (const h of hits) {
  add(h - 2.6, 2.6, (u, len, noise) => { // riser: noise + climbing tone
    const p = u / len, [, mid] = noise(), tone = Math.sin(2 * Math.PI * (220 + 660 * p * p) * u) * 0.025;
    const v = (mid * 0.09 + tone) * p ** 2.2; return [v, v];
  });
  add(h, 3.5, (u, len, noise) => { // impact: sub drop, body and air
    const [lo] = noise(), sub = Math.sin(2 * Math.PI * (34 + 50 * Math.exp(-u * 6)) * u) * Math.exp(-u * 1.4) * 0.32;
    const air = lo * Math.exp(-u * 3) * 0.2, bell = Math.sin(2 * Math.PI * 1318.5 * u) * Math.exp(-u * 2.2) * 0.03;
    return [sub + air + bell, sub + air * 0.9 + bell * 0.7];
  });
}
// Room
for (const [buf, d1, d2] of [[L, 0.0371, 0.0517], [R, 0.0413, 0.0571]]) {
  const a = Math.round(d1 * rate), b = Math.round(d2 * rate);
  for (let i = b; i < n; i++) buf[i] += buf[i - a] * 0.3 + buf[i - b] * 0.22;
}
// Duck under narration with smooth gain
let g = 1;
for (let i = 0; i < n; i++) {
  const target = speaking(i / rate) ? 0.32 : 1;
  g += (target - g) * (target < g ? 0.0004 : 0.00006);
  L[i] *= g; R[i] *= g;
}
let peak = 0;
for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const pcm = Buffer.alloc(n * 4);
for (let i = 0; i < n; i++) { pcm.writeInt16LE(Math.round((L[i] / peak) * 0.8 * 32767), i * 4); pcm.writeInt16LE(Math.round((R[i] / peak) * 0.8 * 32767), i * 4 + 2); }
const head = Buffer.alloc(44);
head.write("RIFF"); head.writeUInt32LE(pcm.length + 36, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(`public/films/score-${film}.wav`, Buffer.concat([head, pcm]));
console.log(`${film}: ${total.toFixed(1)}s, ${scenes.length} scenes, ${scenes.reduce((k, s) => k + s.captions.length, 0)} captions`);
