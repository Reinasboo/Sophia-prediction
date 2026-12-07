// Review stills: frames at chosen fractions of every scene, then a contact sheet per film.
//   node scripts/films-stills.mjs pitch|tech [fractions, default 0.35,0.8]
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const film = process.argv[2];
const fracs = (process.argv[3] || "0.35,0.8").split(",").map(Number);
const id = film === "pitch" ? "SophiaPitch" : "SophiaTech";
const timing = JSON.parse(fs.readFileSync(`src/films/${film}-timing.json`, "utf8"));
const serveUrl = await bundle({ entryPoint: path.resolve("src/films/root.tsx") });
const composition = await selectComposition({ serveUrl, id });
const dir = `out/stills-${film}`;
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
for (const s of timing.scenes)
  for (const fr of fracs) {
    const frame = Math.round((s.start + s.length * fr) * 30);
    await renderStill({ serveUrl, composition, frame, output: `${dir}/${s.id}-${Math.round(fr * 100)}.png`, scale: 0.5 });
    console.log(s.id, fr);
  }
