#!/usr/bin/env bash
# Gera as duas versões do vídeo do Lupa Cell.
#   ./build.sh <pasta_temporaria> <pasta_saida>
set -euo pipefail
cd "$(dirname "$0")"
TMP=${1:-/tmp/lupacell}; OUT=${2:-..}; mkdir -p "$TMP"

[ -f "$TMP/full_noaudio.mp4" ] || node render.js "$TMP/full_noaudio.mp4"
python3 -I music.py full  "$TMP/music_full.wav"
python3 -I music.py short "$TMP/music_short.wav"

AUD="-c:a aac -b:a 192k -ar 44100"
VID="-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 30 -movflags +faststart"

# Versão completa (~46 s)
ffmpeg -y -v error -i "$TMP/full_noaudio.mp4" -i "$TMP/music_full.wav" \
  -filter_complex "[1:a]loudnorm=I=-16:TP=-1.5:LRA=11[a]" -map 0:v -map "[a]" \
  -c:v copy $AUD -shortest -movflags +faststart "$OUT/lupacell_divulgacao_completo.mp4"

# Versão de 30 s: cenas 1, 3, 5+6 e 8 (mesmos trechos de music.py → SEGS), transição de 0,4 s
V="$TMP/full_noaudio.mp4"
ffmpeg -y -v error -i "$V" -i "$TMP/music_short.wav" -filter_complex "
 [0:v]trim=0:7.0,setpts=PTS-STARTPTS[v1];
 [0:v]trim=9.4:15.0,setpts=PTS-STARTPTS[v2];
 [0:v]trim=20.3:31.0,setpts=PTS-STARTPTS[v3];
 [0:v]trim=37.0:44.9,setpts=PTS-STARTPTS[v4];
 [v1][v2]xfade=transition=fade:duration=0.4:offset=6.6[x1];
 [x1][v3]xfade=transition=fade:duration=0.4:offset=11.8[x2];
 [x2][v4]xfade=transition=fade:duration=0.4:offset=22.1,format=yuv420p[v];
 [1:a]loudnorm=I=-16:TP=-1.5:LRA=11[a]" \
 -map "[v]" -map "[a]" $VID $AUD -t 30 "$OUT/lupacell_divulgacao_30s.mp4"
ls -la "$OUT"/lupacell_divulgacao_*.mp4
