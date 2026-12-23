"""Endfertigung: Hochrechnen auf 1080x1920, Lichthof, Vignette, Filmkorn, Slogan, Ton -> MP4."""
import argparse, os, subprocess, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw
from label import font, spaced

SHOTS = [('s1', 120), ('s2a', 120), ('s2b', 60), ('s3', 240), ('s4a', 90), ('s4b', 90), ('s5', 180)]
TL = [(s, f) for s, n in SHOTS for f in range(n)]
W, H = 1080, 1920
S5 = 720


def words():
    f = font('fraunces.ttf', 88, wght=800, opsz=144, soft=100)
    d = ImageDraw.Draw(Image.new('L', (8, 8)))
    ws = ['Kalt.', 'Cremig.', 'Weg.']; gap = 26
    w = [d.textlength(x, font=f) for x in ws]
    x = (W - sum(w) - gap * 2) / 2
    out = []
    for t, wi in zip(ws, w):
        im = Image.new('L', (W, H), 0)
        ImageDraw.Draw(im).text((x, 338), t, font=f, fill=255, anchor='ls')
        out.append(np.asarray(im, np.float32) / 255); x += wi + gap
    return out


WORDS = None
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
VIG = 1 - .30 * np.clip((((xx - W / 2) / (W * .78)) ** 2 + ((yy - H / 2) / (H * .66)) ** 2), 0, 1.3) ** 1.5
VIG = VIG[..., None]


def finish(img, n, slogan=True):
    """img: float RGB 0..1 in Renderauflösung; n: Bildnummer im Spot."""
    global WORDS
    if img.shape[0] != H:
        img = cv2.resize(img, (W, H), interpolation=cv2.INTER_LANCZOS4)
        b = cv2.GaussianBlur(img, (0, 0), 1.3)
        img = np.clip(img + .42 * (img - b), 0, 1)
    # Lichthof: helle Stellen streuen warm ins Bild
    s = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    l = np.clip(s - .62, 0, 1)
    g = cv2.GaussianBlur(l, (0, 0), 5) * .5 + cv2.GaussianBlur(l, (0, 0), 20) * .6
    g = cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR) * np.array([1.0, .74, .52], np.float32)
    img = 1 - (1 - img) * (1 - np.clip(g * .55, 0, 1))
    img = img * VIG
    img = img + .05 * np.sin((np.clip(img, 0, 1) - .5) * 2 * np.pi) * .5          # sanfte S-Kurve
    if slogan and n >= S5:
        if WORDS is None:
            WORDS = words()
        for k, m in enumerate(WORDS):
            t = (n - S5 - 30 * (k + 1)) / 60
            if t < 0: continue
            a = 1 - np.exp(-t / .10)
            dy = 26 * np.exp(-t / .11)
            M = np.float32([[1, 0, 0], [0, 1, dy]])
            q = cv2.warpAffine(m, M, (W, H), flags=cv2.INTER_LINEAR)
            bl = 7 * np.exp(-t / .07)
            if bl > .3: q = cv2.GaussianBlur(q, (0, 0), bl)
            sh = cv2.GaussianBlur(q, (0, 0), 14)[..., None]
            img = img * (1 - .35 * a * sh)
            q = q[..., None] * a
            img = img * (1 - q) + np.array([.945, .885, .775], np.float32) * q
    # Filmkorn: in den Mitten am stärksten, in jedem Bild neu
    r = np.random.default_rng(n)
    k = cv2.GaussianBlur(r.standard_normal((H, W), np.float32), (0, 0), .75) * 1.9
    c = cv2.resize(r.standard_normal((H // 2, W // 2, 3), np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
    lum = img.mean(2, keepdims=True)
    amp = .0055 + .017 * np.sqrt(np.clip(lum, 0, 1)) * (1 - .65 * np.clip(lum, 0, 1))
    img = img + amp * (k[..., None] * .8 + c * .30)
    return np.clip(img, 0, 1)


def load(d, shot, f):
    p = f'{d}/{shot}_{f:04d}.png'
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise FileNotFoundError(p)
    return cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2RGB).astype(np.float32) / (65535 if im.dtype == np.uint16 else 255)


def _job(a):
    d, n = a
    cv2.setNumThreads(1)
    return (finish(load(d, *TL[n]), n) * 255 + .5).astype(np.uint8).tobytes()


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('frames'); ap.add_argument('audio'); ap.add_argument('out'); ap.add_argument('--crf', default='17')
    a = ap.parse_args()
    from multiprocessing import Pool
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '60', '-i', '-',
                           '-i', a.audio, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', a.crf,
                           '-profile:v', 'high', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                           '-af', 'volume=-1.6dB', '-c:a', 'aac', '-b:a', '256k', '-t', '15', '-movflags', '+faststart', a.out], stdin=subprocess.PIPE)
    with Pool(4) as p:
        for b in p.imap(_job, [(a.frames, n) for n in range(len(TL))], chunksize=4):
            ff.stdin.write(b)
    ff.stdin.close(); sys.exit(ff.wait())
