"""The music and the sounds of the cinematic film, made from nothing but numpy: python3 score.py out.wav. 72 beats a minute; times are in bars of 10/3 s, and fit the bars of shots.cjs."""
import sys, wave, numpy as np
R, BAR = 48000, 10 / 3
BARS = 30.25; N = int(BARS * BAR * R); rng = np.random.default_rng(5)
dry, wet = np.zeros((2, N)), np.zeros((2, N))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
smooth = lambda x: x * x * (3 - 2 * x)
def put(x, bar, gain=1, pan=0, send=0.5):
    i = int(bar * BAR * R); x = x[:max(0, N - i)]; a = (pan + 1) * np.pi / 4; g = gain * np.array([[np.cos(a)], [np.sin(a)]])
    dry[:, i:i + len(x)] += x * g; wet[:, i:i + len(x)] += x * g * send
def env(n, a, r):
    e = np.ones(n); a, r = min(int(a * R), n // 2), min(int(r * R), n // 2); e[:a] = smooth(np.linspace(0, 1, a)); e[n - r:] *= smooth(np.linspace(1, 0, r)); return e
def strings(m, bars, a=0.5, r=1.0, bright=6, swell=0): # three players a little apart, each with vibrato
    n = int((bars * BAR + r) * R); t = np.arange(n) / R; f = hz(m); out = np.zeros(n)
    for d in (-0.0022, 0.0004, 0.0025):
        ph = 2 * np.pi * f * (1 + d) * t + 0.10 * f / 220 * np.sin(2 * np.pi * (5.1 + d * 200) * t + rng.random() * 6) + rng.random() * 6
        for k in range(1, 15):
            if f * k > 9000: break
            out += np.sin(k * ph) / k * np.exp(-k / bright)
    return out / 3 * env(n, a, r) * (1 - swell + swell * np.linspace(0, 1, n) ** 1.5)
def choir(m, bars, a=0.8, r=1.6): # an "ah": the harmonics near its formants
    n = int((bars * BAR + r) * R); t = np.arange(n) / R; f = hz(m); out = np.zeros(n)
    for d in (-0.004, 0, 0.0035):
        ph = 2 * np.pi * f * (1 + d) * t + 0.25 * np.sin(2 * np.pi * (4.6 + d * 90) * t + rng.random() * 6)
        for k in range(1, 12):
            g = sum(w * np.exp(-((f * k - c) / b) ** 2) for c, b, w in ((700, 220, 1), (1150, 260, .5), (2700, 400, .12))) + 0.25 / k ** 2; out += g * np.sin(k * ph + d * 900)
    return out / 3 * env(n, a, r)
def piano(m, long=3.5):
    n = int(long * R); t = np.arange(n) / R; f = hz(m); out = np.zeros(n)
    for k in range(1, 9): out += np.sin(2 * np.pi * f * k * np.sqrt(1 + 0.0004 * k * k) * t) / k ** 1.5 * np.exp(-t * (0.8 + 0.5 * k) * (f / 260) ** 0.5)
    return out * env(n, 0.004, 0.3)
def pluck(m): # short bows: what drives the journey
    n = int(0.42 * R); t = np.arange(n) / R; f = hz(m); return sum(np.sin(2 * np.pi * f * k * t + k) / k * np.exp(-k / 6) for k in range(1, 10)) * np.exp(-t * 9) * env(n, 0.012, 0.05)
def drum(f=52, long=1.8, hit=0.25):
    n = int(long * R); t = np.arange(n) / R; x = np.sin(2 * np.pi * (f * t + 1.6 * (1 - np.exp(-t * 26)))) * np.exp(-t * 3.2); return x + hit * band(n, 80, 900) * np.exp(-t * 26)
def band(n, lo, hi): # noise between two pitches
    s = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / R); s *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); x = np.fft.irfft(s, n); return x / (x.std() * 3)
def noise(bar, bars, lo, hi, gain, a, r, gust=0, pan=0):
    n = int(bars * BAR * R); t = np.arange(n) / R; put(band(n, lo, hi) * env(n, a, r) * (1 - gust + gust * (0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * t + 1) * np.sin(2 * np.pi * 0.11 * t + 2))), bar, gain, pan, 0.25)
def swell(to, bars, gain): # a cymbal that grows into the beat
    n = int(bars * BAR * R); put(band(n, 2500, 12000) * np.linspace(0, 1, n) ** 3, to - bars, gain, 0, 0.6)
def crash(bar, gain):
    n = 4 * R; t = np.arange(n) / R; put(band(n, 1800, 13000) * np.exp(-t * 1.3) * env(n, 0.003, 0.5), bar, gain, 0.2, 0.7)

C = dict(Dm=(38, 57, 62, 65, 69), Bb=(34, 58, 62, 65, 70), F=(41, 57, 60, 65, 69), C=(36, 55, 60, 64, 67), Gm=(31, 58, 62, 67, 70), A=(33, 57, 61, 64, 69), D=(38, 57, 62, 66, 69), G=(43, 59, 62, 67, 71), Asus=(33, 57, 62, 64, 69), Bm=(35, 59, 62, 66, 71))
def bed(bar, bars, name, g, bright=5, a=0.6, top=False, swells=0):
    c = C[name]; put(strings(c[0], bars, a, bright=bright, swell=swells), bar, g * 1.25, 0.15, 0.45)
    for i, m in enumerate(c[1:]): put(strings(m, bars, a, bright=bright, swell=swells), bar, g * 0.55, -0.6 + 0.4 * i, 0.6)
    if top: put(strings(c[4] + 12, bars, a, bright=bright, swell=swells), bar, g * 0.45, -0.4, 0.7)
def voices(bar, bars, name, g):
    for i, m in enumerate(C[name][1:]): put(choir(m, bars), bar, g, 0.6 - 0.4 * i, 0.9)
def drive(bar, bars, name, g): # eighths over the chord
    c = C[name][1:]; order = [0, 2, 1, 3, 2, 1, 3, 2]
    for i in range(round(bars * 8)): put(pluck(c[order[i % 8]]), bar + i / 8, g * (1.25 if i % 4 == 0 else 0.85), 0.35 * (-1) ** i, 0.45)
def tune(bar, notes, g, play=piano, up=0): # [beat, note]
    for b, m in notes: put(play(m + up), bar + b / 4, g, -0.1, 0.7)

# alone: wind, and a few notes far apart
noise(0, 4.2, 200, 1100, 0.11, 2.5, 3, 0.75); put(strings(38, 2.75, 3, 2, 3), 0, 0.07, 0, 0.6)
tune(0.75, [(0, 69), (1.5, 65), (3, 64), (5, 62)], 0.17)
# followed: the tune answers itself
THEME = [(0, 62), (1, 65), (2, 69), (3.5, 67), (4, 65)]
tune(2.75, THEME, 0.2); bed(2.75, 0.75, 'Bb', 0.05, 3, 1.2); bed(3.5, 0.75, 'F', 0.06, 3, 0.6)
# the journey
for bar, bars, ch, g in ((4.25, 1.25, 'Dm', .06), (5.5, 1.25, 'Bb', .07), (6.75, 1.25, 'F', .08), (8, 1, 'C', .085), (9, 1, 'Gm', .09)): bed(bar, bars, ch, g, 4, 0.35); drive(bar, bars, ch, g * 1.15); put(drum(), bar, g * 3)
tune(4.25, [(0, 74), (2, 77), (5, 77), (7, 74), (10, 81), (12, 79), (15, 76), (17, 79), (19, 74)], 0.15)
noise(4.2, 1.35, 400, 2600, 0.035, 0.5, 0.6); noise(5.5, 1.3, 300, 1600, 0.04, 0.4, 0.5, 0.5)
# down: nearly nothing
put(strings(26, 1.5, 0.6, 1.2, 8), 10, 0.16, 0, 0.6); put(strings(33, 1.5, 0.8, 1.2, 3), 10, 0.08, 0.2, 0.6); tune(10, [(0.5, 81), (2, 88), (3.5, 86), (5, 81)], 0.075); put(drum(40, 2.5, 0.05), 10, 0.28)
# the storm
noise(11.35, 2.0, 250, 2200, 0.2, 0.8, 2.6, 0.5); bed(11.5, 1.5, 'Asus', 0.075, 6, 1, swells=0.6)
for i in range(24): put(drum(46, 0.9, 0.1), 11.5 + i / 16, 0.035 + 0.006 * i, -0.2, 0.6)
# it stays: voices under the northern lights
for bar, ch in ((13, 'Bb'), (14, 'F')): voices(bar, 1, ch, 0.05); bed(bar, 1, ch, 0.05, 3, 1)
tune(13, [(0, 74), (1, 77), (2, 81), (3.5, 79), (4, 77), (6, 72)], 0.14)
# the rise
for i, (bar, bars, ch) in enumerate(((15, 0.75, 'Gm'), (15.75, 1, 'C'), (16.75, 1, 'Dm'), (17.75, 1, 'Bb'), (18.75, 0.75, 'F'), (19.5, 0.5, 'C'))):
    g = 0.066 + 0.009 * i; bed(bar, bars, ch, g, 4.5 + i * 0.5, 0.3, i > 2); drive(bar, bars, ch, g * 1.1); put(drum(), bar, 0.2 + 0.04 * i)
    if i > 1:
        voices(bar, bars, ch, 0.02 + 0.006 * i)
        for b in range(round(bars * 4)): put(drum(60, 0.8, 0.5), bar + b / 4, 0.09 + 0.02 * i, 0.3 * (-1) ** b)
noise(16.7, 1.1, 900, 8000, 0.06, 0.3, 0.6); put(drum(34, 3.5, 0.9), 16.72, 0.45, -0.3, 0.9)
swell(16.75, 0.6, 0.06); swell(20, 1.25, 0.17)
# dragon, then the whale: the whole band, in the major
for i, (bar, bars, ch) in enumerate(((20, 1, 'Dm'), (21, 0.5, 'Bb'), (21.5, 0.5, 'C'), (22, 0.5, 'G'), (22.5, 0.5, 'A'), (23, 1, 'D'))):
    bed(bar, bars, ch, 0.125, 8, 0.12, True); voices(bar, bars, ch, 0.07)
    if bar < 22 or bar >= 23: drive(bar, bars, ch, 0.12)
    put(drum(), bar, 0.55)
    for b in range(round(bars * 4)): put(drum(62, 0.9, 0.5), bar + b / 4, 0.24, 0.3 * (-1) ** b); put(drum(80, 0.4, 0.6), bar + b / 4 + 0.125, 0.09, -0.4)
crash(20, 0.2); swell(23, 0.9, 0.2); crash(23, 0.26); put(drum(36, 3, 0.5), 23, 0.6, 0, 0.8)
lead = lambda m: strings(m, 0.3, 0.06, 0.5, 9)
for bar, bars, m in ((20, .5, 74), (20.5, .25, 77), (20.75, .25, 81), (21, .375, 82), (21.375, .125, 81), (21.5, .5, 79), (22, .5, 79), (22.5, .25, 81), (22.75, .25, 85), (23, 1, 86)): put(strings(m, bars, 0.08, 0.5, 9), bar, 0.16, -0.25, 0.7); put(strings(m - 12, bars, 0.08, 0.5, 7), bar, 0.13, 0.25, 0.6)
noise(22.75, 0.5, 200, 5000, 0.07, 0.2, 1.2); noise(23.5, 0.8, 200, 5000, 0.13, 0.15, 2.2); noise(22, 2, 150, 900, 0.05, 1, 1.5, 0.4)
n = int(3.2 * R); t = np.arange(n) / R; f = 120 + 90 * np.sin(np.pi * t / 3.2) ** 2; put(sum(np.sin(k * 2 * np.pi * np.cumsum(f) / R) / k ** 2 for k in (1, 2, 3)) * env(n, 0.5, 1.4), 22.15, 0.07, 0.3, 1.4) # its call
# home, and sleep
bed(24, 1.25, 'G', 0.05, 3, 0.8); bed(25.25, 1, 'D', 0.045, 3, 1); bed(26.25, 1, 'Asus', 0.04, 3, 1)
tune(24, [(0, 71), (1, 74), (2, 78), (3.5, 76), (5, 74), (6, 69), (7, 66), (8, 69), (9, 64)], 0.18)
n = int(2.6 * BAR * R); t = np.arange(n) / R; put(np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 21 * t) > 0) * np.clip(np.sin(2 * np.pi * 0.9 * t) * 3, 0, 1) * env(n, 2, 2.5), 25, 0.006, -0.6, 0.3) # crickets
# the title: the tune again, whole
swell(27.25, 0.5, 0.05); put(drum(38, 3, 0.1), 27.25, 0.4, 0, 0.8); bed(27.25, 1.6, 'D', 0.075, 4, 0.5, True); voices(27.25, 1.5, 'D', 0.035)
tune(27.25, [(0, 62), (1, 66), (2, 69), (3.5, 76), (4, 74), (7, 81), (8, 86)], 0.19)

# a hall
n = int(3.4 * R); t = np.arange(n) / R; L = N + n
for ch in (0, 1):
    ir = band(n, 180, 5200) * np.exp(-t * 2.1) * np.minimum(1, t / 0.018); ir /= np.sqrt((ir ** 2).sum()); dry[ch] += 0.55 * np.fft.irfft(np.fft.rfft(wet[ch], L) * np.fft.rfft(ir, L), L)[:N]
mix = dry * np.minimum(1, (N - np.arange(N)) / (2.2 * R)); mix = np.tanh(mix / np.abs(mix).max() * 1.7); mix *= 0.8 / np.abs(mix).max()
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((mix.T * 32767).astype('<i2').tobytes())
b = int(BAR * R); print(' '.join(f'{i}:{20 * np.log10(mix[:, i * b:(i + 1) * b].std() + 1e-9):.0f}' for i in range(30)))
