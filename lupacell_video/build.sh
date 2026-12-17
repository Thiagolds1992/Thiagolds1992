#!/usr/bin/env bash
# Gera as duas versões narradas do vídeo do Lupa Cell.
#   ./build.sh <python_com_kokoro> <kokoro.onnx> <voices.bin> <pasta_temporaria> <pasta_saida>
# A narração define o tempo: narration.py cria o mapa de tempo, render.js desenha
# cada quadro seguindo esse mapa, music.py gera trilha e efeitos no mesmo mapa.
set -euo pipefail
cd "$(dirname "$0")"
PY=$1; KMODEL=$2; KVOICES=$3; TMP=$4; OUT=$5; mkdir -p "$TMP"

"$PY" -I narration.py "$KMODEL" "$KVOICES" "$TMP"
for v in full short; do
  python3 -I music.py "$TMP/${v}_warp.json" "$TMP/${v}_music.wav"
  node render.js "$TMP/${v}_warp.json" "$TMP/$v"
done

# junta os grupos de vídeo (só a versão curta tem mais de um) com transição suave
join_groups() { # $1 = prefixo, $2 = warp.json, $3 = saída
  python3 -I - "$1" "$2" "$3" <<'EOF'
import json, subprocess, sys
pre, wf, out = sys.argv[1:4]; W = json.load(open(wf)); g = W['groups']; xf = W['xf']
args = []; [args.extend(['-i', f'{pre}_g{i}.mp4']) for i in range(len(g))]
if len(g) == 1:
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *args, '-c', 'copy', out], check=True); sys.exit()
fc = []; last = '[0:v]'; off = 0.0
for i in range(1, len(g)):
    off += g[i - 1]['dur'] - xf
    fc.append(f'{last}[{i}:v]xfade=transition=fade:duration={xf}:offset={off:.3f}[x{i}]'); last = f'[x{i}]'
subprocess.run(['ffmpeg', '-y', '-v', 'error', *args, '-filter_complex', ';'.join(fc), '-map', last,
                '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', out], check=True)
EOF
}

mix() { # $1 = versão, $2 = arquivo final
  ffmpeg -y -v error -i "$TMP/${1}_video.mp4" -i "$TMP/${1}_voice.wav" -i "$TMP/${1}_music.wav" -filter_complex "
   [1:a]aresample=44100,highpass=f=90,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=4:release=90:makeup=2,volume=1.0,asplit=2[vo][key];
   [2:a]volume=0.42[mu];
   [mu][key]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=320[mud];
   [vo][mud]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=9[a]" \
   -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 44100 -shortest -movflags +faststart "$2"
}

join_groups "$TMP/full" "$TMP/full_warp.json" "$TMP/full_video.mp4"
join_groups "$TMP/short" "$TMP/short_warp.json" "$TMP/short_video.mp4"
mix full  "$OUT/lupacell_divulgacao_narrado_completo.mp4"
mix short "$OUT/lupacell_divulgacao_narrado_30s.mp4"
ls -la "$OUT"/lupacell_divulgacao_narrado_*.mp4
