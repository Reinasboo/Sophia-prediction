// Narrates the pitch and technical films, one file per scene.
//   node scripts/films-voice.mjs [pitch|tech|all] [edge|eleven] [--force]
// "eleven" uses the ElevenLabs CLI (voice George), "edge" a Microsoft neural voice as a scratch
// track. Re-run with "eleven --force" once ElevenLabs credit is available; timing follows the takes.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const [which = "all", engine = "edge"] = process.argv.slice(2);
const force = process.argv.includes("--force");
// Call the CLI's script directly: going through the .cmd shim would split the text on spaces.
const ELEVEN = `${process.env.APPDATA}/npm/node_modules/@elevenlabs/cli/bin/cli.js`;
for (const film of which === "all" ? ["pitch", "tech"] : [which]) {
  const story = JSON.parse(fs.readFileSync(`src/films/${film}-story.json`, "utf8"));
  const dir = `public/films/audio`;
  fs.mkdirSync(dir, { recursive: true });
  for (const s of story) {
    const out = `${dir}/${s.id}.mp3`;
    if (fs.existsSync(out) && fs.statSync(out).size > 4096 && !force) continue;
    if (engine === "eleven")
      execFileSync(process.execPath, [ELEVEN, "text-to-speech", "convert", "--voice-id", "JBFqnCBsd6RMkjVDRZzb", "--model-id", "eleven_turbo_v2_5",
        "--voice-settings.stability", "0.5", "--voice-settings.similarity-boost", "0.78", "--voice-settings.speed", "1.04",
        "--text", s.text, "--output", out, "--no-retry"], { stdio: "inherit" });
    else
      execFileSync("python", ["-m", "edge_tts", "--voice", "en-US-AndrewMultilingualNeural", "--rate=+4%", "--text", s.text, "--write-media", out], { stdio: "inherit" });
    console.log(film, s.id);
  }
}
fs.writeFileSync("public/films/audio/ENGINE.txt", `${engine}\n`);
