#!/bin/bash
# Run from the game root with the owner's AudioGame folder. Measure integrated
# LUFS before encoding so iOS and desktop have the same baked-in backing level.
set -euo pipefail
src=${1:?AudioGame directory required}
mkdir -p public/radio
ffmpeg -nostdin -loglevel error -y -i "$src/01.mov" -map 0:a:0 -vn -map_metadata -1 -c:a copy -movflags +faststart public/radio/dance.m4a
prepare_track() {
  local db
  db=$(ffmpeg -nostdin -nostats -i "$src/$1" -vn -af ebur128=framelog=verbose -f null - 2>&1 | awk '/I:.*LUFS/{v=$2} END{if (v+0>=0) exit 1;print -25.5-v}')
  ffmpeg -nostdin -loglevel error -y -i "$src/$1" -map 0:a:0 -vn -map_metadata -1 -af "volume=${db}dB" -c:a aac -ar 44100 -b:a 112k -movflags +faststart "public/radio/$2.m4a"
  # Private visual envelope, one byte per 50 ms. Drive the cabinet without
  # redirecting the streaming audio element into Web Audio on iOS.
  ffmpeg -nostdin -loglevel error -i "public/radio/$2.m4a" \
    -af 'aresample=2000,lowpass=f=300,asetnsamples=n=100,astats=metadata=1:reset=1:measure_perchannel=none:measure_overall=RMS_level,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-' \
    -f null - | LC_ALL=C awk -F= '/RMS_level=/{v=($2+50)*9; printf "%c", v<0?0:(v>255?255:v)}' >"public/radio/$2.levels.bin"
  echo "$2 gain $db dB"
}
prepare_track 08_128k.m4a christmas
prepare_track 128k.m4a chill
