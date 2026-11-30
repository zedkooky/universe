#!/bin/sh
# Render the picture in segments (software WebGL is slow; a failed segment is re-rendered alone), then join them.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); LIB=${LIB:-/root/lemo-opuscar}; cd "$LIB"
SEGS="0:8 8:16 16:24 24:32 32:40 40:48 48:57"
mkdir -p "$HERE/out/seg"; : > "$HERE/out/seg/list.txt"
for s in $SEGS; do a=${s%:*}; b=${s#*:}; f="$HERE/out/seg/s_$a.mp4"
  n=0; until [ -f "$f" ] || [ $n -ge 3 ]; do n=$((n+1)); node core/render/video.mjs "$HERE" --fps 24 --workers ${WORKERS:-2} --q "a=$a&b=$b" --out "$f" || rm -f "$f"; done
  [ -f "$f" ] || { echo "segment $a:$b failed"; exit 1; }
  echo "file '$f'" >> "$HERE/out/seg/list.txt"; done
ffmpeg -v error -y -f concat -safe 0 -i "$HERE/out/seg/list.txt" -c copy "$HERE/out/video.mp4"
echo "picture: $HERE/out/video.mp4"
