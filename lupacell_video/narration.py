"""Narração (Piper, voz brasileira nativa pt_BR "faber") + mapa de tempo que ajusta as cenas à fala.

Uso: python narration.py <voz.onnx> <pasta_saida>
Gera, para cada versão (full, short):
  <pasta>/<v>_warp.json  grupos de vídeo com âncoras (tempo original -> tempo novo)
  <pasta>/<v>_voice.wav  narração já posicionada (mono)

Para soar como gente falando:
- velocidade e entonação naturais do modelo (sem acelerar nem achatar);
- cada fala é dividida nos pontos de respiração e os trechos são unidos com pausas
  de locutor (vírgula ~0,2 s, ponto ~0,4 s);
- a voz varia a cada geração, então cada trecho é gerado em várias tomadas e o
  Whisper escolhe a mais nítida (a que é transcrita mais perto do texto).
"""
import difflib, json, re, sys, unicodedata, wave
import numpy as np

LENGTH = 0.95      # 1.0 = velocidade natural do modelo
NOISE = 0.667      # padrão do modelo (valores menores deixam a fala robótica)
NOISE_W = 0.8
TAKES = 10         # tomadas por trecho (para antes se uma sair perfeita)
PAUSE = {',': 0.20, ':': 0.28, ';': 0.28, '.': 0.40, '?': 0.42, '!': 0.40}
# como escrever para a voz pronunciar certo (texto da tela -> texto falado)
SPOKEN = [('Lupa Cell ponto com ponto br', 'lupacéu ponto com ponto bê erre'), ('Lupa Cell', 'Lupa Céu'),
          ('GB', 'gê bê'), ('o CPO e', 'o cê pê óh, e'), ('seminovo', 'semi-nôvo')]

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
    ('c11', 22.6, 'O lacrado, o CPO e o seminovo ficam separados.'),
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
_voice = None
_whisper = None


def norm(t):
    t = unicodedata.normalize('NFKD', t.lower()); t = ''.join(c for c in t if not unicodedata.combining(c))
    t = t.replace('.com.br', ' ponto com ponto br').replace('logista', 'lojista').replace('semi novo', 'seminovo').replace('semi-novo', 'seminovo')
    t = re.sub(r'lupa[ -]?(cell|cel|ceu)', 'lupacell', t)
    return re.sub(r'[^a-z0-9 ]', ' ', t).split()


def clarity(a, sr, text):
    global _whisper
    from faster_whisper import WhisperModel
    if _whisper is None: _whisper = WhisperModel('small', device='cpu', compute_type='int8')
    x = np.concatenate([np.zeros(4000, np.float32), a[np.arange(0, len(a), sr / 16000).astype(int)], np.zeros(4000, np.float32)])
    segs, _ = _whisper.transcribe(x, language='pt', beam_size=5)
    h = ' '.join(s.text for s in segs)
    return difflib.SequenceMatcher(None, norm(h), norm(text)).ratio(), h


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


def say(p):
    from piper import SynthesisConfig
    for x, y in SPOKEN: p = p.replace(x, y)
    cfg = SynthesisConfig(length_scale=LENGTH, noise_scale=NOISE, noise_w_scale=NOISE_W)
    a = np.concatenate([c.audio_float_array for c in _voice.synthesize(p, syn_config=cfg)]).astype(np.float32)
    return trim(a, _voice.config.sample_rate)


_cache = {}


def best_take(p):
    if p in _cache: return _cache[p]
    best = None
    for k in range(TAKES):
        a = say(p); sc, h = clarity(a, _voice.config.sample_rate, p)
        if best is None or sc > best[0]: best = (sc, a, h)
        if sc >= 0.97: break
    print(f'      {best[0]:.2f} [{k + 1} tomada(s)] {p!r} -> {best[2].strip()!r}')
    _cache[p] = best[1]
    return best[1]


def tts(text):
    """fala completa = trechos (melhor tomada de cada) unidos com pausas naturais"""
    sr = _voice.config.sample_rate; out = []
    ph = phrases(text)
    for i, p in enumerate(ph):
        out.append(best_take(p))
        if i + 1 < len(ph): out.append(np.zeros(int(PAUSE.get(p[-1], 0.2) * sr), np.float32))
    return np.concatenate(out), sr


def main():
    global _voice
    from piper import PiperVoice
    voice, out = sys.argv[1:3]
    _voice = PiperVoice.load(voice)
    audio = {}; sr = _voice.config.sample_rate; text_of = {}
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
