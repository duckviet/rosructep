# python3 score.py out.wav: the music and sounds of film.html, made from nothing; the same beats as there.
import sys, wave
import numpy as np
SR, BEAT, BEATS = 44100, 60 / 128, 80
N = int(SR * (BEATS * BEAT)); mix = np.zeros((N + SR * 3, 2)); wet = np.zeros_like(mix); rng = np.random.default_rng(7)
def put(b, s, vol=1.0, pan=0.0, echo=0.0):
    i = int(b * BEAT * SR); s = s[:max(0, len(mix) - i)]; st = np.outer(s, [min(1, 1 - pan), min(1, 1 + pan)]) * vol; mix[i:i + len(s)] += st; wet[i:i + len(s)] += st * echo
def tt(sec): return np.arange(int(sec * SR)) / SR
def band(s, lo, hi):
    F = np.fft.rfft(s); f = np.fft.rfftfreq(len(s), 1 / SR); return np.fft.irfft(F * (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4)), len(s))
def soft(s, a=0.003, r=0.02): n, m = int(a * SR), int(r * SR); s = s.copy(); s[:n] *= np.linspace(0, 1, n); s[-m:] *= np.linspace(1, 0, m); return s
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def mallet(m, d=0.7): t = tt(d); f = hz(m); return soft((np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-28 * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-9 * t)) * np.exp(-6.5 * t))
def pluck(m, d=0.5): t = tt(d); f = hz(m); return soft(sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-(5 + 4 * k) * t) for k in range(1, 9)))
def bass(m, d=0.4): t = tt(d); f = hz(m); return soft((np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) + 0.15 * np.sin(6 * np.pi * f * t)) * np.exp(-3.5 * t), 0.006, 0.05)
def kick(): t = tt(0.3); return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-28 * t)))) * np.exp(-11 * t)
def clap(): t = tt(0.22); e = sum(np.exp(-90 * np.maximum(t - o, 0)) * (t >= o) for o in (0, 0.011, 0.022)) * 0.4 + np.exp(-24 * t) * 0.5; return band(rng.standard_normal(len(t)), 900, 5200) * e
def hat(d=0.05): t = tt(d + 0.03); return band(rng.standard_normal(len(t)), 7000, 16000) * np.exp(-t / d * 3.5)
def whoosh(d=0.5): t = tt(d); u = t / d; n = rng.standard_normal(len(t)); return soft((band(n, 200, 900) * (1 - u) + band(n, 1200, 6000) * u) * np.sin(np.pi * u ** 1.4) ** 2)
def blip(a, b, d=0.09): t = tt(d); f = a * (b / a) ** (t / d); return soft(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-3 * t / d), 0.002, 0.015)
def tick(): t = tt(0.03); return band(rng.standard_normal(len(t)), 1500, 8000) * np.exp(-220 * t) + 0.5 * np.sin(2 * np.pi * 1900 * t) * np.exp(-190 * t)
def arf(p=1.0): t = tt(0.15); f = p * (330 + 330 * np.sin(np.pi * np.minimum(t / 0.13, 1)) ** 1.5); ph = 2 * np.pi * np.cumsum(f) / SR; s = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 12)) + 0.5 * rng.standard_normal(len(t)); return soft(band(s, 500, 2400) * np.sin(np.pi * np.minimum(t / 0.15, 1)) ** 0.7, 0.004, 0.03)

CH = [(48, (64, 67, 72)), (43, (62, 67, 71)), (45, (64, 69, 72)), (41, (65, 69, 72))]
HOOK = [[(0, 76), (.5, 79), (1.5, 76), (2.5, 74), (3, 72)], [(0, 74), (1, 71), (2, 74), (3, 79)], [(0, 81), (.5, 79), (1.5, 76), (2.5, 72), (3, 76)], [(0, 77), (.5, 76), (1.5, 72), (2.5, 74), (3, 74), (3.5, 71)]]
# 0-8: one hesitant voice
for b, m in [(1.1, 76), (1.55, 79), (2, 76), (2.45, 72), (4.3, 76), (4.75, 74), (5.2, 71), (6.4, 69)]: put(b, mallet(m, 1.1), 0.15, 0, 0.6)
put(0.6, blip(300, 700, 0.12), 0.25, 0, 0.3); put(4.1, blip(600, 260, 0.35), 0.16, 0, 0.4)
put(7, arf(), 0.42, -0.6, 0.35); put(7.5, arf(1.12), 0.5, -0.4, 0.35)
for bar in range(2, 20):
    b0 = bar * 4; root, ch = CH[bar % 4]; build, stops, last = bar < 4, 12 <= bar < 16, bar == 19
    if last: # the last bar only rings
        for i, m in enumerate((48, 60, 64, 67, 72, 76, 79, 84)): put(76 + i * 0.06, mallet(m, 2), 0.24, (i - 4) * 0.12, 0.7)
        put(76, kick(), 0.8); put(76, bass(36, 1), 0.5); continue
    for i in range(4):
        b = b0 + i; put(b, kick(), 0.8 if not (stops and i % 2) else 0)
        if i % 2: put(b, clap(), 0.42 if not build else 0.2, 0, 0.25)
        for h in (0, 0.5) if build else (0, 0.25, 0.5, 0.75): put(b + h, hat(0.09 if h == 0.5 else 0.035), 0.2 if h == 0.5 else 0.09, 0.25)
    for b, up in ((0, 0), (0.75, 0), (1.5, 12), (2, 0), (2.75, 0), (3.5, 7)): put(b0 + b, bass(root - 12 + up), 0.42)
    for b in ((0.5, 1.5, 2.5, 3.5) if not stops else (0.5, 1, 2.5, 3)):
        for j, m in enumerate(ch): put(b0 + b + j * 0.012, pluck(m, 0.3), 0.1, (j - 1) * 0.35, 0.25)
    if not build:
        for b, m in HOOK[bar % 4]: put(b0 + b, mallet(m - (12 if stops else 0)), 0.3, 0.12, 0.4)
        if bar >= 8 and not stops:
            for b, m in HOOK[bar % 4]: put(b0 + b, mallet(m + 12, 0.35), 0.08, -0.4, 0.5)
# sounds on the picture
for k in [14.2, 15.8] + [19.8 + 4 * i for i in range(8)] + [72]: put(k, tick(), 0.6, 0, 0.1)
for i in range(8): put(15.75 + 4 * i, whoosh(), 0.3, 0.3 * (-1) ** i, 0.2); put(16.45 + 4 * i, blip(420, 900), 0.2, 0.3 * (-1) ** (i + 1), 0.2)
for i in range(8): put(47.75 + 2 * i, whoosh(0.32), 0.24, 0.3 * (-1) ** i, 0.1); put(48.4 + 2 * i, blip(500, 1100, 0.07), 0.16, -0.3, 0.2)
for k in (48.35, 50.35, 52.2, 54.25, 54.6): put(k, tick(), 0.55, -0.4, 0.1)
for i in range(9): put(56.2 + i * 0.16, tick(), 0.18, -0.4)
put(63.8, whoosh(0.7), 0.4, 0, 0.3)
for i, m in enumerate((72, 74, 76, 79, 81, 84, 86, 88, 91)): put(65.6 + i * 0.16, mallet(m, 0.4), 0.13, (i - 4) * 0.15, 0.4)
put(70.05, blip(300, 1000, 0.13), 0.25, 0, 0.3); put(72.1, arf(), 0.3, -0.5, 0.3); put(72.6, arf(1.12), 0.3, -0.5, 0.3)
t = tt(1.1); L = len(mix) + len(t)
for ch in (0, 1): ir = band(rng.standard_normal(len(t)), 300, 6000) * np.exp(-5.5 * t); mix[:, ch] += 0.05 * np.fft.irfft(np.fft.rfft(wet[:, ch], L) * np.fft.rfft(ir, L), L)[:len(mix)]
mix = mix[:N]; mix[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))[:, None]; mix = np.tanh(mix * 0.6); mix *= 0.8 / np.abs(mix).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
