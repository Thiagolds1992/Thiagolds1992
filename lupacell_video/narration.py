"""Narração (Kokoro, voz pt-BR "pm_alex") + mapa de tempo que ajusta as cenas à fala.

Uso: python narration.py <kokoro.onnx> <voices.bin> <pasta_saida>
Gera, para cada versão (full, short):
  <pasta>/<v>_warp.json  grupos de vídeo com âncoras (tempo original -> tempo novo)
  <pasta>/<v>_voice.wav  narração já posicionada (mono)

Para soar como gente falando, cada fala é dividida nos pontos de respiração
(ponto, interrogação, dois-pontos e vírgulas entre trechos longos), cada trecho é
gerado com a própria pontuação e os trechos são unidos com pausas de locutor.
"""
import json, re, sys, wave
import numpy as np

VOICE = 'pm_alex'
# grafias escolhidas por teste com transcrição automática: "cê pê ó" (CPO), "O lacrado"
# (frase começando em "L" a voz atropela) e "Lupa Cell ponto com ponto br" (site)
SPEED = 1.1
# pausa depois de cada sinal (s)
PAUSE = {',': 0.20, ':': 0.28, ';': 0.28, '.': 0.38, '?': 0.40, '!': 0.38}

# (id, tempo âncora na animação original, texto falado)
CHUNKS = [
    ('c1', 0.05, 'Ainda caçando preço em lista de WhatsApp?'),
    ('c2', 2.5, 'Lista velha, com preço que já mudou.'),
    ('c3', 4.1, 'E esse preço, é de qual fornecedor?'),
    ('c4', 5.5, 'Enquanto isso, o cliente fica esperando.'),
    ('c5', 6.9, 'Se você é lojista,'),
    ('c6', 8.2, 'conheça o Lupa Cell.'),
    ('c7', 10.2, 'Ele junta, num lugar só, os preços dos fornecedores do dia.'),
    ('c8', 15.0, 'É só digitar o modelo que você procura,'),
    ('c9', 16.9, 'filtrar por GB e por cor, e pronto: só aparece o que interessa.'),
    ('c10', 20.5, 'O menor preço de cada cor vem na frente. E, logo abaixo, os outros fornecedores.'),
    ('c11', 22.6, 'O lacrado, o cê pê ó e o seminovo ficam separados.'),
    ('c12', 26.0, 'Achou o melhor preço? Com um toque, você chama o fornecedor no WhatsApp,'),
    ('c13', 28.2, 'e a mensagem já vai pronta. É só enviar.'),
    ('c14', 31.5, 'Só lojista verificado entra.'),
    ('c15', 33.0, 'E cada preço vem com a data da lista, o fornecedor e o local.'),
    ('c16', 37.0, 'Responda o cliente em segundos, com o menor preço do dia.'),
    ('c17', 39.0, 'E o primeiro dia é grátis.'),
    ('c18', 42.7, 'Acesse: Lupa Cell ponto com ponto br.'),
]
# versões: grupos contínuos da animação original [A, B] e as falas dentro deles
PLANS = {
    'full': [(0.0, 46.0, [c[0] for c in CHUNKS])],
    'short': [(0.0, 2.45, ['c1']),
              (5.45, 7.0, ['c4']),
              (9.9, 14.8, ['c7']),
              (20.45, 31.4, ['c10', 'c11', 'c12', 'c13']),
              (37.0, 46.0, ['c16', 'c17', 'c18'])],
}
# frases mais curtas só na versão de 30 s
SHORT_TEXT = {
    'c4': 'E o cliente esperando.',
    'c7': 'No Lupa Cell, os preços do dia ficam num lugar só.',
    'c10': 'O menor preço de cada cor vem na frente.',
    'c12': 'Achou o melhor preço? Um toque, e você chama o fornecedor no WhatsApp,',
    'c13': 'com a mensagem pronta.',
    'c17': 'E o primeiro dia é grátis.',
}
SCENE_EXTRA = 0.08  # respiro a mais quando a cena muda
MIN_RATIO = 0.6     # a animação pode acelerar até ~1,7x
LEAD = 0.15         # a voz começa um pouco depois do corte
END_HOLD = 1.2      # logo final na tela depois da última fala
XF = 0.35           # transição entre grupos (versão curta)
SCENE_STARTS = {'c5', 'c7', 'c8', 'c10', 'c12', 'c14', 'c16'}
_k = None


def phrases(text):
    """divide nos pontos de respiração; vírgula só separa se os dois lados tiverem 3+ palavras"""
    parts = re.findall(r'[^,.:;?!]+[,.:;?!]?', text)
    out = []
    for p in (x.strip() for x in parts if x.strip()):
        if out and out[-1].endswith(',') and (len(out[-1].split()) < 3 or len(p.split()) < 3):
            out[-1] = out[-1] + ' ' + p
        else:
            out.append(p)
    return out


def trim(a, sr, tail=0.10):
    env = np.convolve(np.abs(a), np.ones(256) / 256, 'same'); idx = np.where(env > 0.006)[0]
    a = a[max(0, idx[0] - int(0.05 * sr)): idx[-1] + int(tail * sr)].copy()
    f = int(0.008 * sr); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    return a


def tts(text):
    """fala completa = trechos unidos com pausas naturais"""
    out = []; sr = 24000
    ph = phrases(text)
    for i, p in enumerate(ph):
        a, sr = _k.create(p, voice=VOICE, speed=SPEED, lang='pt-br')
        out.append(trim(np.asarray(a, np.float32), sr))
        if i + 1 < len(ph): out.append(np.zeros(int(PAUSE.get(p[-1], 0.2) * sr), np.float32))
    return np.concatenate(out), sr


def main():
    global _k
    from kokoro_onnx import Kokoro
    model, voices, out = sys.argv[1:4]
    _k = Kokoro(model, voices)
    audio = {}; sr = 24000; text_of = {}
    for cid, _, text in CHUNKS:
        audio[cid], sr = tts(text); text_of[cid] = text
        print(f'  {cid}: ' + ' | '.join(phrases(text)))
    for cid, text in SHORT_TEXT.items():
        audio[cid + 's'], sr = tts(text); text_of[cid + 's'] = text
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
                    end = (SHORT_TEXT.get(cid) if name == 'short' and cid in SHORT_TEXT else text_of[cid])[-1]
                    gap = PAUSE.get(end, 0.3) + (SCENE_EXTRA if nxt in SCENE_STARTS else 0)
                    n += max(dur + gap, (anchor[nxt] - anchor[cid]) * MIN_RATIO)
                else:
                    tail = END_HOLD if gi == len(groups) - 1 else 0.6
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
            print(f'    {cid:4} {t:6.2f}  fala {len(audio[cid])/sr:4.2f}  silêncio depois {nt-t-len(audio[cid])/sr:4.2f}')
        print(name, f'{total:.2f}s', [(g['A'], g['B'], g['dur']) for g in gl])


if __name__ == '__main__':
    main()
