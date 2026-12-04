#!/usr/bin/env bash
# Even out loudness of room sounds so quiet ones (a dripping tap) are still audible through a wall.
# Originals from ElevenLabs are kept in assets/raw/sfx; normalized copies go to public/sfx.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p assets/raw/sfx
for f in public/sfx/*.mp3; do
  n=$(basename "$f")
  [ -f "assets/raw/sfx/$n" ] || cp "$f" "assets/raw/sfx/$n"
  ffmpeg -y -hide_banner -loglevel error -i "assets/raw/sfx/$n" -af loudnorm=I=-20:TP=-1.5:LRA=11 -ar 44100 -b:a 128k "$f"
done
