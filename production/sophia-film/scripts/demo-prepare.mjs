// Builds the demo timeline from the measured narration takes, writes captions (burned-in
// timings and an SRT), and synthesises a restrained original score to the exact length.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import probe from "ffprobe-static";

const story = JSON.parse(fs.readFileSync("src/demo-story.json", "utf8"));
const FPS = 30;
const LEAD = 0.45; // silence before each line
const TAIL = { default: 0.75, "d01-hook": 2.4, "d02-problem": 1.1, "d06-chat": 1.4, "d09-proof": 1.2, "d10-close": 4.2 };
const duration = (f) =>
  Number(JSON.parse(execFileSync(probe.path, ["-v", "quiet", "-show_format", "-of", "json", f], { encoding: "utf8" })).format.duration);

/** Balanced caption chunks: one sentence per caption, long sentences split evenly, no widows. */
function chunks(text) {
  const sentences = text.split(/(?<=[.?!:])\s+/);
  const out = [];
  for (const sentence of sentences) {
    const prev = out.at(-1);
    if (prev && prev.length + sentence.length + 1 <= 46) {
      out[out.length - 1] = `${prev} ${sentence}`;
      continue;
    }
    const parts = Math.ceil(sentence.length / 58);
    const words = sentence.split(" ");
    const target = sentence.length / parts;
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && next.length > target + 6 && out.length < 99) {
        out.push(cur);
        cur = w;
      } else cur = next;
    }
    out.push(cur);
  }
  return out;
}

let t = 0;
const scenes = story.map((s) => {
  const audio = duration(`public/demo/audio/${s.id}.mp3`);
  const len = LEAD + audio + (TAIL[s.id] ?? TAIL.default);
  const parts = chunks(s.caption || s.text);
  const total = parts.reduce((n, p) => n + p.length, 0);
  let c = t + LEAD;
  const captions = parts.map((text) => {
    const d = (audio * text.length) / total;
    const cap = { text, start: c, end: c + d };
    c += d;
    return cap;
  });
  const scene = { id: s.id, text: s.text, start: t, length: len, audioStart: t + LEAD, audio, captions };
  t += len;
  return scene;
});
const total = t;
fs.writeFileSync("src/demo-timing.json", JSON.stringify({ fps: FPS, total, scenes }, null, 2));

const stamp = (x) => new Date(x * 1000).toISOString().slice(11, 23).replace(".", ",");
const srt = scenes
  .flatMap((s) => s.captions)
  .map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`)
  .join("\n");
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync("out/sophia-demo.srt", srt);

// Score: warm extended chords with slow filter movement, a soft bell on each change,
// and a sub swell under the title and the close. Original synthesis, 48 kHz stereo.
const rate = 48000, seconds = Math.ceil(total + 1), n = seconds * rate;
const L = new Float32Array(n), R = new Float32Array(n);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const progression = [
  [50, 57, 61, 64, 69], // Dmaj9 colour
  [47, 54, 57, 62, 66], // Bm7
  [43, 50, 54, 59, 62], // Gmaj7
  [45, 52, 57, 61, 64], // A sus colour
];
const BAR = 4.8;
for (let i = 0; i < n; i++) {
  const time = i / rate;
  const idx = Math.floor(time / BAR);
  const into = time - idx * BAR;
  const cur = progression[idx % 4], prev = progression[(idx + 3) % 4];
  const blend = Math.min(1, into / 1.4);
  const cutoff = 0.55 + 0.25 * Math.sin(time * 0.11);
  let l = 0, r = 0;
  const pad = (notes, gain) => {
    notes.forEach((m, k) => {
      const f = hz(m);
      const det = 1 + (k % 2 ? 0.0021 : -0.0018);
      const tone = (ph) => Math.sin(ph) + 0.28 * cutoff * Math.sin(2 * ph) + 0.1 * cutoff * Math.sin(3 * ph);
      const a = tone(2 * Math.PI * f * time), b = tone(2 * Math.PI * f * det * time);
      const amp = (k === 0 ? 0.034 : 0.018) * gain;
      l += (a * 0.62 + b * 0.38) * amp;
      r += (a * 0.38 + b * 0.62) * amp;
    });
  };
  pad(cur, blend);
  if (blend < 1) pad(prev, 1 - blend);
  // Bell on each chord change, alternating sides.
  const bell = Math.exp(-into * 1.6) * (into < 3.5 ? 1 : 0);
  const top = hz(cur[4] + 12);
  const bv = (Math.sin(2 * Math.PI * top * into) + 0.35 * Math.sin(2 * Math.PI * top * 2.76 * into)) * 0.016 * bell;
  if (idx % 2) { l += bv * 0.8; r += bv * 0.35; } else { l += bv * 0.35; r += bv * 0.8; }
  // Sub swell under the title and the close.
  const swell = Math.max(0, 1 - Math.abs(time - 3.2) / 3.2) + Math.max(0, 1 - Math.abs(time - (total - 3.5)) / 4);
  const sub = Math.sin(2 * Math.PI * hz(38) * time) * 0.05 * swell;
  l += sub; r += sub;
  const fade = Math.min(1, time / 2.5, (seconds - time) / 3.5);
  L[i] = l * fade; R[i] = r * fade;
}
// A light stereo room: two feedback delays per side.
for (const [buf, d1, d2] of [[L, 0.0371, 0.0517], [R, 0.0413, 0.0571]]) {
  const a = Math.round(d1 * rate), b = Math.round(d2 * rate);
  for (let i = b; i < n; i++) buf[i] += buf[i - a] * 0.32 + buf[i - b] * 0.24;
}
let peak = 0;
for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const pcm = Buffer.alloc(n * 4);
for (let i = 0; i < n; i++) {
  pcm.writeInt16LE(Math.round((L[i] / peak) * 0.7 * 32767), i * 4);
  pcm.writeInt16LE(Math.round((R[i] / peak) * 0.7 * 32767), i * 4 + 2);
}
const head = Buffer.alloc(44);
head.write("RIFF"); head.writeUInt32LE(pcm.length + 36, 4); head.write("WAVEfmt ", 8);
head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32);
head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
fs.writeFileSync("public/demo/score.wav", Buffer.concat([head, pcm]));
console.log(`timeline ${total.toFixed(1)}s, ${scenes.length} scenes, ${scenes.reduce((n, s) => n + s.captions.length, 0)} captions`);
