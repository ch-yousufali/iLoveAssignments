#!/usr/bin/env bash
# Usage: ./master.sh <video.mp4> <soundtrack.wav> <out.mp4>
set -euo pipefail
PRE="aresample=192000,alimiter=limit=0.28:attack=1:release=60:level=disabled,aresample=48000"
J=$(ffmpeg -hide_banner -i "$2" -af "$PRE,loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$J" | grep "\"$1\"" | grep -o '[-0-9.]*' | head -1; }
ffmpeg -v error -y -i "$1" -i "$2" -map 0:v:0 -map 1:a:0 -c:v copy \
  -af "$PRE,loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" \
  -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart "$3"
