"""4-5 s: Braune Schlieren drehen sich ins Weiß, der Strudel saugt sich zur Spirale zusammen."""
from common import *
from fluid import *

N_FRAMES = 60
W = 17.0
M = 1000


@njit(cache=True, parallel=True, fastmath=True)
def velocity(X, Y, t, out):
    n = X.shape[0]
    e = .02
    for i in prange(n):
        for j in range(n):
            x, y = X[i, j], Y[i, j]
            r = math.sqrt(x * x + y * y) + 1e-6
            # Wirbel mit weichem Kern + Einströmung + Curl-Noise
            w = 46.0 * r / (r * r + 5.0) / r * (.45 + .9 * t)
            vx, vy = -y * w - x * .55, x * w - y * .55
            for fr, am in ((.33, 5.0), (.8, 2.2), (1.9, .8)):
                q = 1.5 * t
                a = noise(x * fr, (y + e) * fr, q + fr) - noise(x * fr, (y - e) * fr, q + fr)
                b = noise((x + e) * fr, y * fr, q + fr) - noise((x - e) * fr, y * fr, q + fr)
                vx += am * a / (2 * e * fr); vy -= am * b / (2 * e * fr)
            out[i, j, 0] = vx; out[i, j, 1] = vy
    return out


def simulate():
    """Rückwärts-Abbildung mitführen: die Schlieren bleiben beliebig scharf, ohne zu verwaschen."""
    p = os.path.join(CACHE, 'schlieren.npy')
    if os.path.exists(p):
        return np.load(p, mmap_mode='r')
    g = np.linspace(-W / 2, W / 2, M)
    X, Y = np.meshgrid(g, g, indexing='ij')
    mx, my = X.copy(), Y.copy()
    dx = g[1] - g[0]
    res = np.empty((N_FRAMES + 1, M, M), np.float16)
    vel = np.empty((M, M, 2))
    pre, sub = 26, 2
    dt = 1 / FPS / sub
    for f in range(-pre, N_FRAMES + 1):
        for s in range(sub):
            t = max(0, (f * sub + s) * dt)
            velocity(X, Y, t, vel)
            hx, hy = X - .5 * dt * vel[..., 0], Y - .5 * dt * vel[..., 1]
            c = [(hx + W / 2) / dx, (hy + W / 2) / dx]
            v2 = [map_coordinates(vel[..., k], c, order=1, mode='nearest') for k in (0, 1)]
            c = [(X - dt * v2[0] + W / 2) / dx, (Y - dt * v2[1] + W / 2) / dx]
            mx = map_coordinates(mx, c, order=3, mode='nearest'); my = map_coordinates(my, c, order=3, mode='nearest')
        if f < 0:
            continue
        q = np.c_[mx.ravel(), my.ravel(), np.zeros(M * M)]
        wp = np.c_[fbm(q, .35, 3, 1.), fbm(q, .35, 3, 6.), np.zeros(M * M)] * 1.6
        d = fbm(q + wp, .42, 5, 3., .55).reshape(M, M)
        rr = np.hypot(mx, my)
        dye = np.clip((d + .13) * 3.0, 0, 1) * np.exp(-(rr / 6.2) ** 6)
        dye = np.maximum(dye, np.exp(-(rr / 1.5) ** 4))
        res[f] = gaussian_filter(dye, 1.0 + .012 * f)
    np.save(p, res)
    return res


def setup():
    mm = mat_milk(cocoa_attr=True)
    dye = simulate()
    g = np.linspace(-W / 2, W / 2, M)
    X, Y = np.meshgrid(g, g, indexing='ij')
    i, j = np.meshgrid(np.arange(M - 1), np.arange(M - 1), indexing='ij')
    q = (i * M + j).ravel()
    F = np.stack([q, q + M, q + M + 1, q + 1], -1)
    ob = mesh_np('milch', np.c_[X.ravel(), Y.ravel(), 0 * X.ravel()], F, mm)
    a = np.linspace(0, 2 * np.pi, 257)[:-1]; k = np.arange(256)
    sq = np.minimum(1 / np.abs(np.cos(a) + 1e-9), 1 / np.abs(np.sin(a) + 1e-9)) * (W / 2 - .6)
    mesh_np('rand', np.concatenate([np.c_[np.cos(a) * sq, np.sin(a) * sq, np.full(256, -.012)], np.c_[np.cos(a) * 160, np.sin(a) * 160, np.full(256, -.012)]]),
            np.stack([k, k + 256, (k + 1) % 256 + 256, (k + 1) % 256], -1), mm, attrs={'cocoa': np.zeros(512)})
    edge = np.maximum(np.abs(X), np.abs(Y))
    flat, dip = 1 - smooth(W / 2 - 2.2, W / 2 - .7, edge), .018 * smooth(W / 2 - .55, W / 2, edge)
    r, ph = np.hypot(X, Y), np.arctan2(Y, X)
    # schmelzende Splitter, die mitgerissen werden
    import chunks
    sh = sorted([s for s in chunks.build_break() if s['kind'] == 2], key=lambda s: -s['size'])[3:14]
    rng = np.random.default_rng(2)
    mc = chunks.mat_mixed()
    bits = []
    for s in sh:
        o = mesh_np('splitter', s['v'], s['f'][:, ::-1], mc, attrs={'br': s['br']})
        o.scale = (rng.uniform(.45, .8),) * 3
        bits.append((o, rng.uniform(1.9, 5.4), rng.uniform(0, 6.28), rng.uniform(0, 6.28)))
    area('softbox', (-26, 10, 26), (0, 0, 0), (26, 30), 15000, KEY)
    area('gegenlicht', (16, 34, 16), (0, 0, 0), (26, 12), 24000, WARM)
    area('kante', (-26, 26, 9), (0, 0, 0), (6, 20), 6000, (1, .8, .6))
    backdrop(glow=(0, -4), y=90, strength=1.2)
    cam = camera(lens=100, fstop=.06)
    for f in range(-1, N_FRAMES + 2):
        t = f / N_FRAMES
        e = float(smooth(-.35, 1.15, t))
        az_, el, d = math.radians(lerp(70, -58, e)), math.radians(lerp(66, 34, e ** 1.2)), lerp(37, 25, e)
        key_cam(cam, f, (math.sin(az_) * math.cos(el) * d, -math.cos(az_) * math.cos(el) * d, math.sin(el) * d),
                (0, 0, .5 * e), focus=(0, -.8, .2), roll=math.radians(lerp(-16, 9, e)))

    def height(t, D, spin):
        """Trichter mit Wulst; zum Ende hebt sich die Mitte zur Spirale."""
        a = float(smooth(-.2, .8, t))
        h = -1.05 * a * np.exp(-(r / 1.9) ** 2) + .30 * a * np.exp(-((r - 3.0) / 1.3) ** 2)
        arm = .5 + .5 * np.cos(3 * (ph - spin + 1.35 * np.log(r + .6)))
        h += .34 * a * arm ** 2 * np.exp(-((r - 2.6) / 1.9) ** 2)
        h += .035 * np.sin(6.5 * r - 26 * t) * np.exp(-r * .25)
        h += .055 * np.asarray(gaussian_filter(D, 4))
        h += 2.3 * float(smooth(.55, 1.12, t)) ** 1.5 * np.exp(-(r / .95) ** 2) * (1 + .35 * np.cos(2 * (ph - spin * 1.3) - 2 * r))
        return h * flat - dip

    def upd(f):
        t = f / FPS
        D = np.asarray(dye[min(f, N_FRAMES)], np.float32)
        spin = 5.5 * t + 3.5 * t * t
        z = height(t, D, spin)
        w = (5.5 + 7 * t) * 5 / (5 + r * r)
        vel = np.c_[(-Y * w).ravel(), (X * w).ravel(), np.zeros(M * M)]
        mixd = float(smooth(.25, 1.1, t)) * np.exp(-(r / 6.5) ** 4)            # vermischt sich zu Schokomilch
        co = np.clip(D * .85, 0, 1) * (1 - .55 * mixd) + .40 * .55 * mixd + .10 * mixd
        swap_mesh(ob, np.c_[X.ravel(), Y.ravel(), z.ravel()], F, mm, vel=vel, attrs={'cocoa': co.ravel()})
        for o, rr, a0, p0 in bits:
            for g_ in (f - 1, f, f + 1):
                tt = g_ / FPS
                rt = rr * math.exp(-.55 * tt)
                a = a0 + (5.5 * tt + 3.5 * tt * tt) * 5 / (5 + rr * rr) * 1.5
                ii, jj = [int(np.clip((c + W / 2) / W * M, 0, M - 1)) for c in (math.cos(a) * rt, math.sin(a) * rt)]
                o.location = (math.cos(a) * rt, math.sin(a) * rt, float(z[ii, jj]) + .02 - .10 * tt)
                o.rotation_euler = (p0 + .5 * tt, .4 * math.sin(p0 + 3 * tt), a + p0)
                o.keyframe_insert('location', frame=g_); o.keyframe_insert('rotation_euler', frame=g_)
    return upd
