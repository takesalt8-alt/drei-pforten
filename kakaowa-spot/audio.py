"""Ton komplett synthetisiert: Beat (120 BPM) + Geräusche, bildgenau zur Schnittliste."""
import sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, sosfiltfilt

SR = 48000
DUR = 15.0
N = int(SR * DUR)
rng = np.random.default_rng(42)


def filt(x, lo=None, hi=None, o=2):
    if lo and hi: s = butter(o, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = butter(o, lo, 'high', fs=SR, output='sos')
    else: s = butter(o, hi, 'low', fs=SR, output='sos')
    return sosfilt(s, x, axis=0)


def T(d): return np.arange(int(d * SR)) / SR
def env(t, a, d): return np.clip(t / a, 0, 1) * np.exp(-np.maximum(t - a, 0) / d)
def noise(d): return rng.standard_normal(int(d * SR))
def sat(x, k=1.5): return np.tanh(x * k) / np.tanh(k)


class Mix:
    def __init__(s): s.b = np.zeros((N + SR * 3, 2))
    def add(s, x, t, g=1.0, pan=0.0):
        i = int(round(t * SR))
        if x.ndim == 1:
            x = np.c_[x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)] * 1.414
        k = max(0, -i); i = max(0, i)
        x = x[k:k + len(s.b) - i]
        s.b[i:i + len(x)] += x * g


def reverb(x, d=1.2, bright=5000, pre=.012, w=1.0):
    n = int(d * 1.6 * SR); t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-t / (d / 4.5))[:, None]
    ir = filt(filt(ir, hi=bright), lo=180)
    ir /= np.sqrt((ir ** 2).sum(0))
    y = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
    p = int(pre * SR)
    return np.r_[np.zeros((p, 2)), y[:-p]] * w


# ----------------------------------------------------------- Instrumente
def kick():
    t = T(.42)
    f = 46 + 120 * np.exp(-t / .022) + 260 * np.exp(-t / .0035)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(t, .0008, .13)
    return sat(x + .25 * filt(noise(.42), lo=2500) * np.exp(-t / .003), 2.2)


def clap():
    t = T(.35); x = np.zeros(len(t))
    for d in (0, .010, .021, .030):
        m = t >= d
        x[m] += np.exp(-(t[m] - d) / (.006 if d < .03 else .075))
    y = filt(noise(.35) * x, 900, 6500)
    return y * .55 + .35 * np.sin(2 * np.pi * 195 * t) * np.exp(-t / .035)


def hat(d=.035, op=False):
    t = T(.30 if op else .10)
    x = filt(noise(len(t) / SR), lo=7500, o=4)
    m = sum(np.sign(np.sin(2 * np.pi * f * t + f)) for f in (3271, 4513, 5417, 6103, 7919)) / 5
    return (x * .7 + filt(m, lo=7000) * .7) * np.exp(-t / (.09 if op else d))


def shaker():
    t = T(.11); return filt(noise(.11), 4500, 11000) * np.sin(np.pi * np.clip(t / .09, 0, 1)) ** 2


NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)


def saw(f, t, h=30):
    ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR
    return sum(np.sin(k * ph) / k for k in range(1, h) if k * np.max(f) < 16000) * .6


def bass(m, d):
    t = T(d + .05); f = NOTE(m) * (1 + .03 * np.exp(-t / .018))
    x = saw(f, t, 24)
    lo = filt(x, hi=240); hi = filt(x, hi=1100) * np.exp(-t / .10)
    y = .75 * np.sin(2 * np.pi * np.cumsum(f) / SR) + .55 * lo + .5 * hi
    return sat(y * np.clip(t / .004, 0, 1) * np.clip((d - t) / .03, 0, 1).clip(0, 1), 1.6)


def pluck(m, d=.28, br=.5):
    """Karplus-Strong, abgedämpft wie eine gestoppte Gitarre."""
    f = NOTE(m); p = int(SR / f); n = int(d * SR)
    e = filt(rng.uniform(-1, 1, p * 3), hi=5200)[p:2 * p]
    buf = np.array(e); out = np.empty(n)
    g = .985
    for i in range(0, n, p):
        k = min(p, n - i); out[i:i + k] = buf[:k]
        buf = g * (br * buf + (1 - br) * np.roll(buf, 1))
    t = np.arange(n) / SR
    return filt(out, lo=170) * np.exp(-t / .11) * np.clip((d - t) / .02, 0, 1)


def stab(ms, d=.22):
    t = T(d + .25); x = 0
    for m in ms:
        for c in (-7, 0, 6):
            x = x + saw(NOTE(m) * 2 ** (c / 1200), t, 22)
    x = x / (len(ms) * 3)
    y = filt(x, hi=3400) * np.exp(-t / .07) + filt(x, hi=1100) * np.exp(-t / .16)
    return y * np.clip(t / .006, 0, 1)


def pad(ms, d):
    t = T(d); L = R = 0
    for m in ms:
        L = L + saw(NOTE(m) * 2 ** (-6 / 1200), t, 12) + saw(NOTE(m) * 2 ** (3 / 1200), t, 12)
        R = R + saw(NOTE(m) * 2 ** (6 / 1200), t, 12) + saw(NOTE(m) * 2 ** (-2 / 1200), t, 12)
    x = np.c_[L, R] / len(ms) / 2
    return filt(x, hi=950) * (np.clip(t / .25, 0, 1) * np.clip((d - t) / .5, 0, 1))[:, None]


# ----------------------------------------------------------- Musik
B = .5
mus, drum, fx = Mix(), Mix(), Mix()
K, C_, H, HO, SH = kick(), clap(), hat(), hat(op=True), shaker()
STOP, DROP = 9.0, 9.5
kicks = []
# Vorspiel 0-0.5: nur Puls, voller Einsatz mit dem Knacken bei 0.5
for i in range(30):
    t = i * B
    if STOP - .01 <= t < DROP - .01 or t < .49 or t >= 14.4:
        continue
    kicks.append(t); drum.add(K, t, .95)
    if i % 2 == 0 and t > 1:
        drum.add(C_, t, .50)
    if i % 4 == 3:
        kicks.append(t + .375); drum.add(K, t + .375, .60)
for i in range(120):
    t = i * .125 + (.012 if i % 2 else 0)
    if STOP - .13 <= t < DROP - .01 or t < .49 or t > 13.99:
        continue
    g = (.20, .09, .15, .10)[i % 4] * rng.uniform(.85, 1.1)
    drum.add(H, t, g, .25)
    if i % 4 == 2: drum.add(HO, t, .13, .25)
    if t > 2: drum.add(SH, t, .10 * (1.3 if i % 2 else .8), -.35)
# Riff in e-Moll (dorisch): warm, federnd
roots = [40, 40, 43, 45, 40, 40, 38, 40]           # je 1 s (halber Takt)
rh = [(0, .30), (.375, .10), (.625, .20), (.875, .10)]
for s in range(15):
    r = roots[s % 8]
    for j, (o, d) in enumerate(rh):
        t = s + o
        if t < .49 or STOP - .001 <= t < DROP - .001 or t >= 14.4: continue
        if t > 8.7 and t < 9: continue
        mus.add(bass(r - 12 + (12 if j == 3 else 0), d), t, .52)
    if 9 <= s < 10:
        mus.add(bass(28, .32), 9.5, .62); 
gt = [(.25, (64, 67)), (.5, (62, 67)), (.75, (64, 71)), (1.25, (67, 71)), (1.375, (66, 69)), (1.75, (62, 66))]
for s in range(0, 15, 2):
    for o, ms in gt:
        t = s + o
        if t < 1 or STOP - .001 <= t < DROP - .001 or t > 13.9: continue
        for k, m in enumerate(ms):
            mus.add(pluck(m), t + .006 * k, .34, -.4 + .8 * (k > 0))
for t, ch, g in ((.5, (52, 59, 64, 67), .55), (2.0, (52, 59, 62, 67), .42), (4.0, (50, 57, 62, 66), .42), (5.0, (52, 59, 64, 71), .5),
                 (6.875, (55, 62, 66, 71), .32), (7.0, (57, 64, 67, 73), .42), (8.5, (50, 57, 62, 69), .5), (9.5, (40, 52, 59, 64, 67), .85),
                 (10.5, (52, 59, 62, 67), .42), (12.0, (52, 59, 64, 71), .55), (12.5, (55, 62, 67), .34), (13.0, (57, 64, 69), .34), (13.5, (59, 66, 71), .40)):
    mus.add(stab(ch), t, g)
mus.add(pad((52, 59, 64, 67), 4.2), 1.0, .16); mus.add(pad((52, 59, 62, 66, 71), 4.1), 4.9, .20)
mus.add(pad((52, 59, 64, 67), 2.6), 9.5, .18); mus.add(pad((52, 59, 64, 66, 71), 3.0), 12.0, .26)
# Schlussakkord 14.0 klingt aus
mus.add(stab((40, 52, 59, 64, 71), .5), 14.0, .8); mus.add(bass(28, .9), 14.0, .6); drum.add(C_, 14.0, .35)

# ----------------------------------------------------------- Geräusche
def crackle(d, n, decay, lo=1800, hi=9000):
    x = np.zeros(int(d * SR))
    for _ in range(n):
        i = int(min(rng.exponential(decay), d * .92) * SR); m = int(rng.uniform(.0008, .006) * SR)
        y = rng.standard_normal(m) * np.exp(-np.arange(m) / (m / 4)) * rng.lognormal(-1, .8)
        x[i:i + m] += y[:len(x) - i]
    return filt(x, lo, hi)


def snap():
    t = T(1.2)
    x = 1.7 * filt(noise(1.2), 1400, 8000) * np.exp(-t / .006) + 1.1 * filt(noise(1.2), 300, 1500) * np.exp(-t / .016)
    x += 1.0 * np.sin(2 * np.pi * (165 + 160 * np.exp(-t / .01)) * t) * np.exp(-t / .030)
    x[int(.011 * SR):] += .8 * filt(noise(1.2), 2000, 10000)[int(.011 * SR):] * np.exp(-t[:-int(.011 * SR)] / .004)
    return x + 1.5 * crackle(1.2, 120, .16)


def bubble(f0, d, rise=1.6):
    """Minnaert-Blase: gedämpfter Sinus mit steigender Tonhöhe, der Kern jedes Gluckerns."""
    t = T(d * 5)
    f = f0 * (1 + rise * np.clip(t / (d * 5), 0, 1))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(t / .002, 0, 1) * np.exp(-t / d)


def splash(size=1.0, d=1.6):
    x = np.zeros(int(d * SR)); t = T(d)
    x += .9 * bubble(95 / size, .085, .9)[:len(x)].copy() if len(bubble(95 / size, .085, .9)) >= len(x) else np.pad(.9 * bubble(95 / size, .085, .9), (0, len(x) - len(bubble(95 / size, .085, .9))))
    x += .55 * filt(noise(d), 350, 2600) * env(t, .018, .13 * size) + .25 * filt(noise(d), 2500, 9000) * env(t, .03, .20 * size)
    for _ in range(int(70 * size)):
        s = rng.gamma(2, .17) * size
        if s > d - .15: continue
        y = bubble(rng.lognormal(np.log(900), .55), rng.uniform(.006, .022), rng.uniform(.1, .7)) * rng.uniform(.03, .22)
        i = int(s * SR); x[i:i + len(y)] += y[:len(x) - i]
    return x


def gluck(d, r0=5.5, r1=13, f0=180, f1=430):
    x = np.zeros(int(d * SR)); t = 0
    while t < d - .2:
        q = t / d; f = f0 + (f1 - f0) * q
        y = bubble(f * rng.uniform(.85, 1.18), rng.uniform(.020, .042), rng.uniform(.5, 1.2)) * rng.uniform(.6, 1)
        i = int(t * SR); x[i:i + len(y)] += y[:len(x) - i]
        for _ in range(3):
            z = bubble(f * rng.uniform(2.2, 5), .010, .6) * rng.uniform(.05, .2); j = i + int(rng.uniform(0, .08) * SR)
            x[j:j + len(z)] += z[:max(0, len(x) - j)]
        t += 1 / (r0 + (r1 - r0) * q) * rng.uniform(.75, 1.25)
    w = filt(noise(d), 300, 1500) * .06
    return x + w


def whoosh(d, peak=.7, f0=250, f1=2600, rot_=0.0):
    n = int(d * SR); t = np.arange(n) / n
    e = np.where(t < peak, (t / peak) ** 2.2, ((1 - t) / (1 - peak)) ** 1.6)
    base = noise(d); out = np.zeros(n)
    K_ = 8; cs = f0 * (f1 / f0) ** (np.arange(K_) / (K_ - 1)); pos = e * (K_ - 1)
    for k, c in enumerate(cs):
        out += filt(base, c * .72, c * 1.38) * np.clip(1 - np.abs(pos - k) / 1.6, 0, 1)
    out *= e
    p = np.sin(2 * np.pi * rot_ * t * d) * .85 if rot_ else (t * 2 - 1) * .6
    return np.c_[out * np.cos((p + 1) * np.pi / 4), out * np.sin((p + 1) * np.pi / 4)] * 1.8


def glass_stone():
    t = T(1.8)
    x = 1.25 * np.sin(2 * np.pi * (72 + 55 * np.exp(-t / .012)) * t) * np.exp(-t / .075)
    x += .9 * filt(noise(1.8), 250, 2200) * np.exp(-t / .010) + .5 * filt(noise(1.8), 3000, 9000) * np.exp(-t / .003)
    # Glasmoden: gefüllte Flasche, stark gedämpft
    for f, g, d in ((742, .42, .060), (1187, .34, .085), (1934, .34, .13), (2871, .24, .16), (4316, .15, .12), (6240, .07, .07)):
        x += g * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / d)
    return sat(x, 1.1)


def spatter(d, n, dec):
    x = np.zeros(int(d * SR))
    for _ in range(n):
        s = .05 + rng.exponential(dec)
        if s > d - .06: continue
        m = int(.012 * SR); y = filt(rng.standard_normal(m), 1800, 8000) * np.exp(-np.arange(m) / (m / 5)) * rng.lognormal(-1.4, .7)
        b = bubble(rng.uniform(1500, 3800), .005, .4) * rng.uniform(.02, .12)
        i = int(s * SR); x[i:i + m] += y[:len(x) - i]; x[i:i + len(b)] += b[:len(x) - i]
    return x


fx.add(filt(crackle(.5, 26, .25), lo=2500) * np.linspace(.1, .6, int(.5 * SR)), .02, .5, .1)    # Spannung im Material
fx.add(whoosh(.5, .93, 150, 1500), .0, .35)
fx.add(snap(), .5, .85); fx.add(crackle(1.4, 90, .55, 2500, 10000), .6, .5, -.3)
fx.add(whoosh(.62, .92, 220, 3200), 1.42, .60)
fx.add(splash(1.15, 1.7), 2.5, .95); fx.add(splash(.55, 1.0), 3.28, .55, .3)
for s in (2.62, 2.8, 3.05): fx.add(splash(.3, .6), s, .16, rng.uniform(-.6, .6))
fx.add(whoosh(1.0, .85, 180, 1500, 1.6), 4.0, .50); fx.add(gluck(1.05, 5, 10, 120, 230), 3.95, .40)
fx.add(whoosh(2.6, .55, 200, 2400, 1.15), 4.95, .62); fx.add(gluck(1.75, 7, 16, 190, 520), 6.75, .80)
fx.add(whoosh(.45, .9, 500, 4000), 8.05, .30)
t = T(.25); fx.add((filt(noise(.25), 1200, 6000) * np.exp(-t / .006) + .5 * np.sin(2 * np.pi * 520 * t) * np.exp(-t / .018)) * .8, 8.5, .55)   # Kappe
fx.add(whoosh(.30, .9, 300, 3500), 8.72, .55)
fx.add(bubble(1350, .020, .5), 9.17, .30, -.1)                       # Tropfen in der Stille
fx.add(whoosh(.24, .95, 200, 2600), 9.26, .50)
fx.add(glass_stone(), 9.5, 1.15); fx.add(splash(.9, 1.3), 9.505, .45); fx.add(spatter(1.6, 170, .33), 9.52, .85)
sub = T(1.1); fx.add(np.sin(2 * np.pi * (34 + 30 * np.exp(-sub / .08)) * sub) * np.exp(-sub / .28), 9.5, .75)
fx.add(filt(noise(.9), 2500, 7000) * np.sin(np.pi * np.clip(T(.9) / .9, 0, 1)) ** 2 * .10, 10.75, .35, -.2)
for s, f in ((11.02, 900), (11.32, 1250), (11.7, 1050)): fx.add(bubble(f, .014, .4), s, .10, .15)
fx.add(whoosh(.5, .9, 200, 1800), 11.55, .28)

# ----------------------------------------------------------- Mischung
duck = np.ones(len(mus.b)); tt = np.arange(len(mus.b)) / SR
for k in kicks:
    d = tt - k; m = (d >= 0) & (d < .3); duck[m] = np.minimum(duck[m], 1 - .55 * np.exp(-d[m] / .085))
for k, d0, a in ((.5, .22, .35), (2.5, .35, .35), (9.5, .30, .30)):          # Platz für die großen Geräusche
    d = tt - k; m = (d >= 0) & (d < 1.5); duck[m] *= 1 - a * np.exp(-d[m] / d0)
M = mus.b * duck[:, None]
M = M + reverb(M, .9, 4200, w=.16)
gate = np.ones(len(tt)); g = (tt > STOP - .02) & (tt < DROP); gate[g] = np.clip((STOP + .035 - tt[g]) / .05, 0, 1)
M *= gate[:, None]; D = (drum.b + reverb(drum.b, .5, 6000, w=.10)) * gate[:, None]
F = fx.b + reverb(fx.b, 1.0, 5200, w=.20)
mix = M * 1.20 + D * .72 + F * 1.0
mix = filt(mix, lo=28)
mix = mix[:N]
f = np.ones(N); k = int(.55 * SR); f[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 1.5; f[:96] = np.linspace(0, 1, 96)
mix *= f[:, None]
mix = np.tanh(mix / np.abs(mix).max() * 1.9)
mix = mix / np.abs(mix).max() * .89
sf.write(sys.argv[1], mix.astype(np.float32), SR, subtype='PCM_24')
if len(sys.argv) > 2:
    for n, x in (('musik', M), ('drums', D), ('fx', F)):
        sf.write(f'{sys.argv[2]}/{n}.wav', (x[:N] / 2).astype(np.float32), SR)
for a in range(0, 30):
    s = mix[int(a * .5 * SR):int((a + 1) * .5 * SR)]
    print(f'{a*.5:4.1f}s rms {20*np.log10(np.sqrt((s**2).mean())+1e-9):6.1f} dB', end='   ' if a % 5 < 4 else '\n')
