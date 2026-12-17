"""Trilha original sintetizada (120 BPM) + efeitos sincronizados.
Uso: python3 music.py full|short saida.wav
"""
import sys, wave
import numpy as np

SR = 44100
BPM = 120
BEAT = 60 / BPM
rng = np.random.default_rng(7)


def note(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env_adsr(n, a, d, s, r):
    e = np.ones(n) * s
    A, D, R = int(a * SR), int(d * SR), int(r * SR)
    A = min(A, n); e[:A] = np.linspace(0, 1, A, endpoint=False)
    D = min(D, n - A); e[A:A + D] = np.linspace(1, s, D, endpoint=False)
    if R > 0 and R < n: e[-R:] *= np.linspace(1, 0, R)
    return e


def lp(x, cut):
    """passa-baixa de 1 polo (cut pode ser array)"""
    cut = np.broadcast_to(np.asarray(cut, float), x.shape)
    a = 1 - np.exp(-2 * np.pi * cut / SR)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc); y[i] = acc
    return y


def add(buf, sig, t):
    i = int(t * SR)
    if i >= len(buf): return
    j = min(len(buf), i + len(sig)); buf[i:j] += sig[:j - i]


# acordes (1 compasso = 2 s): Fmaj7 - G6 - Em7 - Am7
CHORDS = [[53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [57, 60, 64, 67]]
BASS = [41, 43, 40, 45]


def build(total, groove_start, events, impacts, whooshes, end_fade):
    n = int(total * SR)
    pad = np.zeros(n); pluck = np.zeros(n); drums = np.zeros(n); bass = np.zeros(n); sfx = np.zeros(n)
    bars = int(np.ceil(total / (4 * BEAT)))
    for b in range(bars):
        t0 = b * 4 * BEAT; ch = CHORDS[b % 4]
        L = int(4 * BEAT * SR * 1.15); tt = np.arange(L) / SR
        s = np.zeros(L)
        for m in ch:
            f = note(m + 12)
            for det in (-0.12, 0.12):
                s += np.sin(2 * np.pi * f * (1 + det / 100) * tt) + 0.25 * np.sin(2 * np.pi * 2 * f * tt)
        add(pad, s * env_adsr(L, 0.35, 0.4, 0.8, 0.6) * 0.05, t0)
        # arpejo em semicolcheias
        arp = ch + [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12]
        for k in range(16):
            tk = t0 + k * BEAT / 4
            if tk >= total: break
            f = note(arp[k % len(arp)] + 12); Lp = int(0.28 * SR); tp = np.arange(Lp) / SR
            v = (np.sin(2 * np.pi * f * tp) + 0.3 * np.sin(2 * np.pi * 3 * f * tp)) * np.exp(-tp * 16)
            add(pluck, v * (0.045 if k % 4 == 0 else 0.03), tk)
        # baixo
        if t0 + 0.01 >= groove_start - 0.01:
            for k in range(8):
                tk = t0 + k * BEAT / 2
                f = note(BASS[b % 4]); Lb = int(BEAT / 2 * SR * 0.95); tb = np.arange(Lb) / SR
                v = np.sin(2 * np.pi * f * tb) + 0.2 * np.sin(2 * np.pi * 2 * f * tb)
                add(bass, v * env_adsr(Lb, 0.005, 0.1, 0.7, 0.05) * 0.16, tk)
    # bateria
    nb = int(total / BEAT)
    for k in range(nb):
        tk = k * BEAT
        # chimbal no contratempo o vídeo todo (leve no começo)
        Lh = int(0.06 * SR); h = rng.standard_normal(Lh); h = h - lp(h, 6000)
        add(drums, h * np.exp(-np.arange(Lh) / SR * 70) * (0.05 if tk >= groove_start else 0.025), tk + BEAT / 2)
        if tk < groove_start - 1e-6: continue
        Lk = int(0.35 * SR); tkk = np.arange(Lk) / SR
        fk = 48 + 110 * np.exp(-tkk * 28)
        kick = np.sin(2 * np.pi * np.cumsum(fk) / SR) * np.exp(-tkk * 9)
        add(drums, kick * 0.55, tk)
        if k % 2 == 1:
            Lc = int(0.2 * SR); c = rng.standard_normal(Lc); c = c - lp(c, 1200)
            add(drums, c * np.exp(-np.arange(Lc) / SR * 22) * 0.12, tk)
    # "ducking" do pad/baixo na batida
    duck = np.ones(n)
    for k in range(nb):
        tk = k * BEAT
        if tk < groove_start: continue
        i = int(tk * SR); L = int(0.25 * SR); j = min(n, i + L)
        duck[i:j] = np.minimum(duck[i:j], 0.55 + 0.45 * np.linspace(0, 1, j - i) ** 0.6)
    # efeitos
    for kind, t in events:
        if kind == 'pop':
            L = int(0.12 * SR); tt = np.arange(L) / SR
            f = 900 + 700 * np.exp(-tt * 40)
            add(sfx, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 38) * 0.13, t)
        elif kind == 'tap':
            L = int(0.05 * SR); tt = np.arange(L) / SR
            nz = rng.standard_normal(L); nz = lp(nz, 3500)
            add(sfx, (nz * 0.5 + np.sin(2 * np.pi * 2200 * tt)) * np.exp(-tt * 120) * 0.12, t)
        elif kind == 'send':
            L = int(0.25 * SR); tt = np.arange(L) / SR
            f = 600 + 900 * (tt / 0.25)
            add(sfx, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 14) * 0.1, t)
    for t in whooshes:
        L = int(0.7 * SR); tt = np.arange(L) / SR
        nz = rng.standard_normal(L)
        cut = 300 + 5000 * np.sin(np.pi * tt / 0.7) ** 2
        w = lp(nz, cut) * np.sin(np.pi * tt / 0.7) ** 2
        add(sfx, w * 0.09, t - 0.35)
    for t in impacts:
        L = int(2.2 * SR); tt = np.arange(L) / SR
        fk = 42 + 80 * np.exp(-tt * 18)
        boom = np.sin(2 * np.pi * np.cumsum(fk) / SR) * np.exp(-tt * 3.5) * 0.45
        shim = sum(np.sin(2 * np.pi * note(m + 24) * tt) for m in CHORDS[0]) * np.exp(-tt * 1.6) * 0.03
        add(sfx, boom + shim, t)
    # riser antes da virada
    mix = (pad + bass) * duck + pluck * (0.7 + 0.3 * duck) + drums + sfx
    # fade de entrada/saída
    fi = int(0.4 * SR); mix[:fi] *= np.linspace(0, 1, fi)
    fo0 = int(end_fade * SR); mix[fo0:] *= np.linspace(1, 0, n - fo0) ** 1.5
    mix = np.tanh(mix * 1.3) / np.tanh(1.3)
    mix /= np.max(np.abs(mix)) / 0.89
    return mix


def save(path, x):
    st = np.stack([x, np.roll(x, 220) * 0.98], 1)  # leve abertura estéreo
    d = (st * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())


FULL_EVENTS = [('pop', .5), ('pop', 2.6), ('pop', 4.2), ('pop', 5.6),
               ('tap', 15.45), ('tap', 17.5), ('tap', 18.5), ('pop', 21.0), ('pop', 21.5), ('pop', 23.3), ('pop', 25.1),
               ('tap', 27.2), ('pop', 28.2), ('tap', 29.5), ('send', 29.55),
               ('pop', 31.5), ('pop', 33.0), ('pop', 33.5), ('pop', 34.0), ('pop', 39.0)]
FULL_WHOOSH = [7.0, 9.7, 31.1, 37.0]
FULL_IMPACT = [8.4, 42.7]


def make_warp(W):
    """tempo da animação original -> tempo do vídeo final (None se o trecho foi cortado)"""
    def f(t):
        start = 0.0
        for g in W['groups']:
            if g['A'] <= t < g['B']:
                p = g['pts']
                for (oa, na), (ob, nb) in zip(p, p[1:]):
                    if oa <= t <= ob: return start + na + (nb - na) * (t - oa) / ((ob - oa) or 1)
            start += g['dur'] - W['xf']
        return None
    return f


if __name__ == '__main__':
    import json
    W = json.load(open(sys.argv[1])); path = sys.argv[2]
    f = make_warp(W); total = W['total']
    ev = [(k, f(t)) for k, t in FULL_EVENTS if f(t) is not None]
    starts = []; s0 = 0.0
    for g in W['groups']: starts.append(s0); s0 += g['dur'] - W['xf']
    wh = [f(t) for t in FULL_WHOOSH if f(t) is not None] + starts[1:]
    im = [f(t) for t in FULL_IMPACT if f(t) is not None]
    x = build(total, f(10.0), ev, im, wh, total - 1.6)
    save(path, x)
    print('ok', path, round(total, 2))
