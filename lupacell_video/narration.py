"""Narração (Piper, voz pt_BR faber) + mapa de tempo que ajusta as cenas à fala.

Uso: python narration.py <piper_python> <voz.onnx> <pasta_saida>
Gera, para cada versão (full, short):
  <pasta>/<v>_warp.json  grupos de vídeo com âncoras (tempo original -> tempo novo)
  <pasta>/<v>_voice.wav  narração já posicionada (mono 22050 Hz)
"""
import json, re, subprocess, sys, wave
import numpy as np

# (id, tempo âncora na animação original, texto falado)
CHUNKS = [
    ('c1', 0.05, 'Ainda caçando preço em lista de WhatsApp?'),
    ('c2', 2.5, 'Lista velha, com preço que já mudou.'),
    ('c3', 4.1, 'E esse preço... é de qual fornecedor?'),
    ('c4', 5.5, 'Enquanto isso, o cliente fica esperando.'),
    ('c5', 6.9, 'Se você é lojista,'),
    ('c6', 8.2, 'conheça o Lupa Céu.'),
    ('c7', 10.2, 'Ele junta, num lugar só, os preços que os fornecedores passaram hoje.'),
    ('c8', 15.0, 'É só digitar o modelo que você procura,'),
    ('c9', 16.9, 'filtrar por gê bê e por cor... e pronto, só aparece o que interessa.'),
    ('c10', 20.5, 'O menor preço de cada cor vem na frente, e logo abaixo, os outros fornecedores pra comparar.'),
    ('c11', 22.6, 'Lacrado, cê pê óh, e seminôvo ficam separados, nunca misturados.'),
    ('c12', 26.0, 'Achou? Um toque e você chama o fornecedor no WhatsApp,'),
    ('c13', 28.2, 'e a mensagem já vai pronta. É só enviar.'),
    ('c14', 31.5, 'Só lojista verificado entra.'),
    ('c15', 33.0, 'E cada preço vem com a data da lista, o fornecedor e o local.'),
    ('c16', 37.0, 'Responda o cliente em segundos, com o menor preço do dia.'),
    ('c17', 39.0, 'E o primeiro dia é grátis, pra você testar.'),
    ('c18', 42.7, 'Acesse lupacéu ponto com ponto bê erre.'),
]
# versões: grupos contínuos da animação original [A, B] e as falas dentro deles
PLANS = {
    'full': [(0.0, 46.0, [c[0] for c in CHUNKS])],
    'short': [(0.0, 7.0, ['c1', 'c2', 'c3', 'c4']),
              (9.9, 14.8, ['c7']),
              (20.45, 31.4, ['c10', 'c11', 'c12', 'c13']),
              (37.0, 46.0, ['c16', 'c17', 'c18'])],
}
# frases mais curtas só na versão de 30 s
SHORT_TEXT = {
    'c10': 'O menor preço de cada cor vem na frente.',
    'c11': 'Lacrado, cê pê óh, e seminôvo, sempre separados.',
    'c17': 'E o primeiro dia é grátis.',
    'c7': 'No Lupa Céu, os preços dos fornecedores do dia ficam num lugar só.',
}
# "Lupa Céu" = pronúncia brasileira de "Lupa Cell" (com a grafia em inglês a voz erra)
# frases com o nome: gera várias tomadas e fica com a que o Whisper entende certo
CHECK = {'c6': r'lupa ?(cel|céu)\b', 'c7s': r'lupa ?(cel|céu)\b', 'c18': r'lupa ?(cel|céu)\.com\.br'}
_whisper = None


def heard(a, sr):
    global _whisper
    from faster_whisper import WhisperModel
    if _whisper is None: _whisper = WhisperModel('small', device='cpu', compute_type='int8')
    x = a[np.arange(0, len(a), sr / 16000).astype(int)]
    segs, _ = _whisper.transcribe(x, language='pt', beam_size=5)
    return ' '.join(s.text for s in segs).lower()
GAP = 0.12        # respiro entre frases
SCENE_GAP = 0.22  # respiro em troca de cena
MIN_RATIO = 0.72  # a animação pode acelerar até ~1,8x
LEAD = 0.15       # a voz começa um pouco depois do corte
END_HOLD = 1.4    # logo final na tela depois da última fala
XF = 0.35         # transição entre grupos (versão curta)
SCENE_STARTS = {'c5', 'c7', 'c8', 'c10', 'c12', 'c14', 'c16'}


def tts(py, voice, text, path):
    subprocess.run([py, '-m', 'piper', '-m', voice, '--length-scale', '0.88', '--noise-scale', '0.5', '--sentence-silence', '0', '-f', path],
                   input=text.encode(), check=True, stderr=subprocess.DEVNULL)
    w = wave.open(path); sr = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    env = np.convolve(np.abs(a), np.ones(256) / 256, 'same'); idx = np.where(env > 0.01)[0]
    a = a[max(0, idx[0] - 300): idx[-1] + 1200]
    return a, sr


def tts_checked(py, voice, text, path, key):
    a, sr = tts(py, voice, text, path)
    if key not in CHECK: return a, sr
    for take in range(8):
        h = heard(a, sr)
        print(f'    {key} tomada {take + 1}: {h}')
        if re.search(CHECK[key], h.replace('-', ' ').replace('lupa ', 'lupa')): return a, sr
        a, sr = tts(py, voice, text, path)
    raise SystemExit(f'{key}: nenhuma tomada passou na conferência')


def main():
    py, voice, out = sys.argv[1:4]
    audio = {}; sr = 22050
    for cid, _, text in CHUNKS:
        audio[cid], sr = tts_checked(py, voice, text, f'{out}/{cid}.wav', cid)
    for cid, text in SHORT_TEXT.items():
        audio[cid + 's'], sr = tts_checked(py, voice, text, f'{out}/{cid}s.wav', cid + 's')
    anchor = {c[0]: c[1] for c in CHUNKS}
    full_audio = dict(audio)
    for name, groups in PLANS.items():
        audio = dict(full_audio)
        if name == 'short':
            for cid in SHORT_TEXT: audio[cid] = full_audio[cid + 's']
        gl = []; place = []; offset = 0.0
        for gi, (A, B, ids) in enumerate(groups):
            pts = [(A, 0.0)]
            n = min(anchor[ids[0]] - A, 0.3) + LEAD
            for i, cid in enumerate(ids):
                pts.append((anchor[cid], n)); place.append((cid, offset + n))
                dur = len(audio[cid]) / sr
                if i + 1 < len(ids):
                    nxt = ids[i + 1]
                    gap = SCENE_GAP if nxt in SCENE_STARTS else GAP
                    n += max(dur + gap, (anchor[nxt] - anchor[cid]) * MIN_RATIO)
                else:
                    tail = END_HOLD if gi == len(groups) - 1 else 0.3
                    n += max(dur + tail, (B - anchor[cid]) * MIN_RATIO)
            pts.append((B, n))
            gl.append({'A': A, 'B': B, 'dur': round(n, 3), 'pts': pts})
            offset += n - XF
        total = sum(g['dur'] for g in gl) - XF * (len(gl) - 1)
        json.dump({'groups': gl, 'xf': XF, 'total': total, 'voice': place}, open(f'{out}/{name}_warp.json', 'w'), indent=1)
        v = np.zeros(int(total * sr) + sr)
        for cid, t in place:
            i = int(t * sr); v[i:i + len(audio[cid])] += audio[cid]
        v = (np.clip(v, -1, 1) * 32767).astype('<i2')
        with wave.open(f'{out}/{name}_voice.wav', 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(v.tobytes())
        for i,(cid,t) in enumerate(place):
            nt = place[i+1][1] if i+1 < len(place) else total
            print(f'  {cid:4} {t:6.2f}  fala {len(audio[cid])/sr:4.2f}  silêncio depois {nt-t-len(audio[cid])/sr:4.2f}')
        print(name, f'{total:.2f}s', [(g['A'], g['B'], g['dur']) for g in gl])


if __name__ == '__main__':
    main()
