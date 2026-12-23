"""Etikett: cremefarbenes Papier, dunkelbrauner Schriftzug."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONTS = os.environ.get('KAKAOWA_FONTS', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts'))
CREAM = (238, 222, 190)
BROWN = (52, 24, 12)


def font(name, size, wght=None, opsz=None, soft=None):
    f = ImageFont.truetype(os.path.join(FONTS, name), size)
    try:
        ax = f.get_variation_axes()
    except OSError:
        return f
    vals = []
    for a in ax:
        nm = a['name'].decode() if isinstance(a['name'], bytes) else str(a['name'])
        k = nm.lower()
        v = a['default']
        if 'weight' in k and wght: v = wght
        if 'optical' in k and opsz: v = opsz
        if 'soft' in k and soft is not None: v = soft
        if 'wonk' in k: v = 0
        vals.append(v)
    f.set_variation_by_axes(vals)
    return f


def spaced(d, cx, y, text, f, fill, track=0):
    w = [d.textlength(c, font=f) for c in text]
    tot = sum(w) + track * (len(text) - 1)
    x = cx - tot / 2
    for c, cw in zip(text, w):
        d.text((x, y), c, font=f, fill=fill, anchor='ls')
        x += cw + track
    return tot


def fit_font(d, text, width, name, track=0, **k):
    s = 100
    f = font(name, s, **k)
    w = sum(d.textlength(c, font=f) for c in text)
    s = int(s * width / (w + track * (len(text) - 1) * 100 / max(1, s)))
    return font(name, s, **k)


def make(path, W=2760):
    # Abwicklung: 156 Grad auf r=3.65 -> 9.94 cm breit, 7.2 cm hoch
    H = int(W * 7.2 / 9.94)
    im = Image.new('RGB', (W, H), CREAM)
    d = ImageDraw.Draw(im)
    cx = W // 2
    m = 74
    d.rectangle([m, m, W - m, H - m], outline=BROWN, width=9)
    d.rectangle([m + 24, m + 24, W - m - 24, H - m - 24], outline=BROWN, width=3)
    big = fit_font(d, 'KAKAOWA', W * .66, 'fraunces.ttf', wght=900, opsz=144, soft=100)
    spaced(d, cx, H * .575, 'KAKAOWA', big, BROWN, 4)
    sm = font('jost.ttf', 84, wght=500)
    spaced(d, cx, H * .30, 'EISGEKÜHLT', sm, BROWN, 26)
    spaced(d, cx, H * .735, 'SCHOKOLADENMILCH', sm, BROWN, 22)
    d.line([cx - 250, H * .355, cx + 250, H * .355], fill=BROWN, width=5)
    # Papierfaser + Druckunregelmäßigkeit
    a = np.asarray(im, np.float32)
    rng = np.random.default_rng(1)
    big_n = np.asarray(Image.fromarray((rng.random((60, 80)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
    fine = np.asarray(Image.fromarray((rng.random((H // 3, W // 3)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255
    a = a * (1 + .035 * (big_n[..., None] - .5) + .05 * (fine[..., None] - .5))
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)).save(path)


if __name__ == '__main__':
    import sys
    make(sys.argv[1])
