#!/usr/bin/env bash
# Renders both films, then masters audio to -16 LUFS and writes the deliverables.
set -e
cd "$(dirname "$0")/.."
FF=$(node -e 'console.log(require("ffmpeg-static"))')
for film in pitch tech; do
  id=$([ $film = pitch ] && echo SophiaPitch || echo SophiaTech)
  # Windows can fail to start the stitching FFmpeg (0xC0000142) when render processes pile up; retry once.
  npx remotion render src/films/root.tsx $id out/raw-$film.mp4 --codec h264 --crf 17 --concurrency 4 --log=error     || npx remotion render src/films/root.tsx $id out/raw-$film.mp4 --codec h264 --crf 17 --concurrency 4 --log=error
  "$FF" -y -loglevel error -i out/raw-$film.mp4 -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 256k -movflags +faststart deliverables/sophia-$film.mp4
  cp out/sophia-$film.srt deliverables/sophia-$film.srt
  echo "done $film"
done
