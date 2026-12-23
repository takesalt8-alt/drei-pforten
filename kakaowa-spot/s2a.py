"""2-4 s: Schokostücke fallen in kalte Milch, Splash-Krone in Zeitlupe."""
from common import *
from fluid import *
import chunks

N_FRAMES = 120
HIT = 30                      # Aufprall auf dem Beat
DOM = 10.4
LO, H_V = np.array([-DOM, -DOM, -2.6]), .064
NX = NY = int(2 * DOM / H_V)
NZ = int(11.4 / H_V)


def tau(f):
    """Bild -> physikalische Zeit (s). Schnell bis zum Aufprall, dann Zeitlupe."""
    s = (f - HIT) / FPS
    if s < 0:
        return s * .42
    return .295 * .055 * (1 - math.exp(-s / .055)) + .125 * s + .012 * s * s


CR = [Crown(seed=11, tilt=(.09, .06), ndrops=210),
      Crown(c=(2.9, -2.1), t0=.098, scale=.42, seed=5, n_f=12, vz=112, vr=50, ndrops=70)]


def pool(tau_, X, Y):
    """Milchoberfläche: Krater, Wulst, auslaufende Kapillarwellen."""
    h = np.zeros_like(X)
    for c in CR:
        t = tau_ - c.t0
        if t <= 0:
            continue
        r = np.hypot(X - c.c[0], Y - c.c[1])
        k = c.sc
        rb = c.base_r(min(1, t / c.life)) + 10 * max(0, t - c.life) * k
        dep = 2.3 * k * smooth01(t / (.05 * k ** .5)) * (1 - .8 * smooth01((t - .10) / .22))
        h -= dep * np.exp(-(r / (rb * .82)) ** 4)
        h += .34 * k * smooth01(t / .03) * np.exp(-((r - rb * 1.12) / (.55 * k)) ** 2) * math.exp(-t * 3)
        front = rb + 34 * t
        env = smooth01((front - r) / 1.6) * np.exp(-np.maximum(r - rb, 0) * .28)
        h += .13 * k * env * np.sin((r - front) * 4.4 / k ** .5) * smooth01((r - rb * .9) / .8)
    return h


def setup():
    mm = mat_milk(cocoa_attr=True)
    liquid = mesh_np('milch', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], mm)
    dr = mesh_np('tropfen', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], mm)
    # umgebende Milch bis zum Horizont
    a = np.linspace(0, 2 * np.pi, 257)[:-1]
    sq = np.minimum(1 / np.abs(np.cos(a) + 1e-9), 1 / np.abs(np.sin(a) + 1e-9)) * (DOM - .7)
    rg = [np.c_[np.cos(a) * sq, np.sin(a) * sq, np.full(256, -.012)], np.c_[np.cos(a) * 160, np.sin(a) * 160, np.full(256, -.012)]]
    j = np.arange(256)
    mesh_np('rand', np.concatenate(rg), np.stack([j, j + 256, (j + 1) % 256 + 256, (j + 1) % 256], -1), mm,
            attrs={'cocoa': np.zeros(512)})
    cs = chunks.falling()
    area('softbox', (-30, -8, 26), (0, 0, 2), (26, 30), 23000, KEY)
    area('gegenlicht', (20, 34, 18), (0, 0, 2), (22, 14), 30000, WARM)
    area('kante', (-26, 30, 10), (0, 0, 2), (6, 20), 7000, (1, .8, .6))
    backdrop(glow=(4, -6), y=90, strength=1.6)
    cam = camera(lens=100, fstop=.075)
    for f in range(-1, N_FRAMES + 2):
        s = (f - HIT) / FPS
        if s < 0:                                # Kamera stürzt mit den Stücken nach unten
            q = smooth(-.5, .06, s)
            z, tz = lerp(24, 13, q), lerp(21, 3.6, q)
            ang, dist = lerp(-34, -14, q), lerp(30, 52, q)
        else:
            q = 1 - math.exp(-s / .75)
            q0 = smooth(-.5, .06, min(s, .06))
            z, tz = lerp(13, 19, q), lerp(3.6, 3.2, q)
            ang, dist = lerp(-14, 32, q), lerp(52, 43, q)
        shake = .10 * math.exp(-max(s, 0) / .09) * (s >= 0)
        an = math.radians(ang)
        key_cam(cam, f, (math.sin(an) * dist + shake * math.sin(f * 2.1), -math.cos(an) * dist, z + shake * math.cos(f * 2.7)),
                (0, 0, tz), focus=(0, -1.6 * smooth(-.1, .1, s), tz))
    gx = LO[0] + np.arange(NX) * H_V
    X, Y = np.meshgrid(gx, gx, indexing='ij')
    zc = LO[2] + np.arange(NZ) * H_V
    pn = np.c_[X.ravel(), Y.ravel(), np.zeros(X.size)]

    def upd(f):
        t = tau(f)
        dt = max((tau(f + .5) - tau(f - .5)) * FPS, 1e-4)      # Zeitlupenfaktor für Bewegungsunschärfe
        chunks.place(cs, f, tau)
        ps = [c.particles(t) for c in CR]
        P, R, V, C = (np.concatenate([p[i] for p in ps]) for i in range(4))
        h = pool(t, X, Y)
        r = np.hypot(X, Y)
        e = np.maximum(np.abs(X), np.abs(Y))
        h = h * (1 - smooth(DOM - 1.8, DOM - .7, e)) - .018 * smooth(DOM - .65, DOM - .1, e)
        fld = 1 / (1 + np.exp(np.clip((zc[None, None] - h[..., None]) / .11, -30, 30))).astype(np.float32)
        if len(P):
            fld += splat(P, R, LO, H_V, NX, NY, NZ, 2.0) * (.55 * (1 - smooth(DOM - .9, DOM - .3, e))[..., None]).astype(np.float32)
        fld = fld[:, :, :]
        v, fc = surface(fld, LO, H_V, .5, .85)
        co = np.zeros(len(v)); vel = np.zeros((len(v), 3))
        if len(P):
            av, d = transfer(v, P, np.c_[V, C])
            w = np.exp(-(d / .35) ** 2)
            vel = av[:, :3] * w[:, None]
            co = av[:, 3] * w * (.30 + .70 * smooth01((t - .01) / .07))
        # braune Schlieren an der Oberfläche rund um den Krater
        rv = np.hypot(v[:, 0], v[:, 1])
        an = np.arctan2(v[:, 1], v[:, 0])
        g = smooth01(t / .16)
        q = np.c_[np.cos(an + .5 * rv * .3) * rv * .5, np.sin(an + .5 * rv * .3) * rv * .5, np.full(len(v), t * 1.5)]
        warp = np.c_[fbm(q, .9, 3, 2.), fbm(q, .9, 3, 8.), np.zeros(len(v))] * 1.5
        st = np.clip((fbm(q + warp, 1.1, 4, 4.) + .12) * 3.2, 0, 1) * np.exp(-(rv / (2.6 + 4.2 * g)) ** 4) * g
        inside = np.exp(-(rv / 2.2) ** 2) * g
        co = np.clip(np.maximum(co, st * .55 + inside * .4), 0, 1)
        swap_mesh(liquid, v, fc, mm, vel=vel * dt, attrs={'cocoa': co})
        ds = [c.droplets(t) for c in CR]
        P, R, V, C = (np.concatenate([p[i] for p in ds]) for i in range(4))
        if len(P):
            v, fc, vv = drops(P, R, V, t, sub=2)
            swap_mesh(dr, v, fc, mm, vel=vv * dt, attrs={'cocoa': np.repeat(C, len(v) // len(C))})
        dr.hide_render = not len(P)
    return upd
