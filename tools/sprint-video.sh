#!/bin/sh
set -eu
mkdir -p "$1" "$2" reports
SPRINT=1 PORT="${PORT:-3768}" python tools/film.py "$1" 768x432 > "$1/touch.log"
grep '^{' "$1/touch.log" >reports/sprint.jsonl
ffmpeg -hide_banner -loglevel error -y -threads 2 -framerate 30 -i "$1/%03d.jpg" -frames:v 132 -an -c:v libx264 -preset fast -crf 15 -threads 2 -pix_fmt yuv420p -movflags +faststart "$2/Chay-nhanh.mp4"
