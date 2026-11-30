#!/bin/sh
# The Top Sliver — one command: data (if missing), voice + speech check, events, picture, mix, master, subtitles, poster.
#   sh build.sh            (WORKERS=2 default; on a machine with a GPU set LEMO_ANGLE accordingly, on a VM LEMO_ANGLE=swiftshader)
# Needs the Lemo-Opuscar library with the core + voice tiers and ffmpeg 7+ on PATH (this project keeps one in .tools/bin, from the imageio-ffmpeg wheel).
set -e
LIB=${LIB:-/root/lemo-opuscar}
export LIB
HERE=$(cd "$(dirname "$0")" && pwd)
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the library folder"; exit 1; }
[ -x "$HERE/.tools/bin/ffmpeg" ] && PATH="$HERE/.tools/bin:$PATH"
PY="$LIB/.venv/bin/python"
NAME=the-top-sliver

# map data (AWS Terrain Tiles + Sentinel-2 cloudless 2016 by EOX) and the baked terrain
[ -f "$HERE/raw/terrain.png" ] || "$PY" -I "$HERE/tools/fetch_map.py" "$HERE"
[ -f "$HERE/assets/map/albedo.jpg" ] || "$PY" -I "$HERE/tools/prep_map.py" "$HERE"

cd "$LIB"
# narration (Kokoro bf_emma) and the speech-to-text check
[ "${VOICE:-0}" = "1" ] || [ ! -f "$HERE/voice/v10.wav" ] && "$PY" core/tts/tts.py "$HERE/voice/lines.json" "$HERE/voice"
"$PY" core/tts/asr_check.py "$HERE/voice/lines.json" "$HERE/voice" --lang en
rm -f "$HERE/voice/words.json"

# events → picture (in segments) → mix → master
"$PY" core/audio/sampler.py --need "$HERE/mix.py"
node core/render/events.mjs "$HERE" --out "$HERE/out/events.json"
sh "$HERE/render_segments.sh"
"$PY" "$HERE/mix.py" "$HERE/out/events.json" "$HERE/out/mix.wav"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/$NAME.mp4" 24 1

# subtitles (burned in; exported as subtitles_en.srt) and poster
"$PY" - "$HERE" <<'EOF'
import json, sys, os
H = sys.argv[1]
lines = json.load(open(f'{H}/voice/lines.json')); dur = json.load(open(f'{H}/voice/dur.json'))
VO = [('v01', .5), ('v02', 6.8), ('v03', 9.8), ('v04', 14.2), ('v05', 18.5), ('v06', 22.4), ('v07', 28.0), ('v08', 37.4), ('v09', 45.0), ('v10', 51.0)]
cues = []
for i, (k, t) in enumerate(VO):
    t1 = max(t + dur[k] + .6, t + 1.8)
    if i < len(VO) - 1: t1 = min(t1, VO[i + 1][1] - .05)
    cues.append(dict(t0=t, t1=round(t1, 3), text=next(l['sub'] for l in lines if l['id'] == k)))
json.dump(cues, open(f'{H}/out/subs.json', 'w'), indent=1)
EOF
"$PY" core/render/srt.py "$HERE/out/subs.json" "$HERE/subtitles_en.srt"
ffmpeg -v error -y -ss 50.5 -i "$HERE/$NAME.mp4" -frames:v 1 -q:v 3 "$HERE/poster.jpg"
echo "done: $HERE/$NAME.mp4"
