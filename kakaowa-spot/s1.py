"""0-2 s: Makro, die Tafel bricht. Splitter und Kakaostaub fliegen in Zeitlupe zur Kamera."""
from common import *
from fluid import *
import chunks

N_FRAMES = 120
HIT = 30
GT = 9.0                                 # Schwerkraft in der gedehnten Zeit


def T(f):
    """Gedehnte Zeit: Schlag, dann Zeitlupe, dann reißt es los."""
    s = max(0., (f - HIT) / FPS)
    return .17 * (1 - math.exp(-s / .06)) + .31 * s + 1.0 * max(0, s - 1.0) ** 2


def setup():
    res = chunks.build_break()
    mat = chunks.mat_mixed()
    rng = np.random.default_rng(21)
    tilt = Matrix.Rotation(math.radians(52), 4, 'Y') @ Matrix.Rotation(math.radians(90 - 22), 4, 'X')
    obs = []
    for r in res:
        o = mesh_np('stueck', r['v'], r['f'][:, ::-1], mat, attrs={'br': r['br']})
        o.rotation_mode = 'QUATERNION'
        c = np.array(r['c'])
        if r['kind'] == 2:
            d = np.array([c[0] * 5 + rng.normal(0, 1.5), (c[1]) * 1.5 + rng.normal(0, 1.6), 0])
            v = d + np.array([0, 0, 1]) * (4 + 26 * rng.random() ** 1.7) * (.6 + .6 / (r['size'] + .3))
            w = rng.normal(size=3) * rng.uniform(2, 9) / (r['size'] + .35)
        else:
            s = -1 if r['kind'] == 0 else 1
            v = np.array([s * 3.6, 0, 1.2]); w = np.array([.25 * s, s * 1.35, .22 * s])
        obs.append((o, c, v, w, r['kind']))
    whole = chunks.whole_bar(mat)
    whole.matrix_world = tilt
    dust_m = N('kakaostaub')
    dust_m = dust_m.surf(dust_m('BsdfPrincipled', {'Base Color': (.21, .100, .050, 1), 'Roughness': .8, 'Specular IOR Level': .25}))
    n = 42000
    dc = np.c_[rng.normal(0, .22, n), rng.uniform(-chunks.B / 2, chunks.B / 2, n), rng.uniform(0, chunks.D, n)]
    dirs = rng.normal(size=(n, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    # Staub kommt in Schwaden, nicht gleichmäßig
    cl = .5 + 1.6 * np.clip(fbm(np.c_[dc[:, :2] * 1.0, dirs[:, 0]] + dirs * .6, 1.3, 3, 4.) + .25, 0, 1)
    dv = dirs * np.array([9, 6, 7]) * rng.random(n)[:, None] ** .8 + np.array([0, 0, 1]) * (24 * rng.random(n) ** 2.2)[:, None]
    dv *= cl[:, None]
    dk = rng.uniform(.8, 4.0, n)
    ds = np.clip(rng.lognormal(np.log(.0105), .6, n), .004, .07)
    dust = mesh_np('staub', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], dust_m)
    R3 = np.array(tilt.to_3x3())
    area('softbox', (-22, -12, 20), (0, 0, 0), (26, 30), 24000, KEY)
    area('gegenlicht', (14, 24, 16), (0, 0, 0), (14, 20), 30000, WARM)
    area('kante', (-20, 20, -4), (0, 0, 0), (5, 22), 9000, (1, .75, .5))
    area('unten', (10, -14, -18), (0, 0, 0), (18, 12), 5200, (1, .8, .62))
    backdrop(glow=(2, 3), y=60, strength=1.4, size=170)
    cam = camera(lens=100, fstop=.045)
    for f in range(-1, N_FRAMES + 2):
        s = f / FPS
        if f < HIT:
            q = float(smooth(-.25, .5, s))
            loc = (lerp(-11, -2.5, q), lerp(-15, -25, q), lerp(-5.5, 1.5, q)); tg = (lerp(-1.6, 0, q), 0, lerp(-1.9, .1, q))
        else:
            q = 1 - math.exp(-(s - .5) / .7)
            loc = (lerp(-2.5, 6.0, q), lerp(-25, -31, q), lerp(1.5, 4.2, q)); tg = (0, 0, lerp(.1, .3, q))
        k = .11 * math.exp(-max(0, s - .5) / .07) * (f >= HIT)
        fo = (0, -1.0 - 3.2 * float(smooth(.9, 1.9, s)), 0)
        key_cam(cam, f, (loc[0] + k * math.sin(f * 2.3), loc[1], loc[2] + k * math.cos(f * 3.1)), tg, focus=fo,
                roll=math.radians(lerp(-7, 5, float(smooth(0, 2, s)))))
        # Vorspannung vor dem Bruch, danach freier Flug
        b = math.radians(1.5) * float(smooth(.18, .5, s)) ** 2
        tt = T(f)
        for o, c, v, w, kind in obs:
            if f <= HIT:
                m = Matrix.Translation(Vector(c))
                if kind < 2:
                    m = Matrix.Rotation((-1 if kind == 0 else 1) * b, 4, 'Y') @ m
                m = tilt @ m
            else:
                dr = 1 / (1 + .12 * tt)
                p = tilt @ Vector(c + v * tt * dr) + Vector((0, 0, -.5 * GT * tt * tt))
                an = np.linalg.norm(w) * tt
                m = Matrix.Translation(p) @ tilt @ Matrix.Rotation(an, 4, Vector(w).normalized())
            lo, ro, _ = m.decompose()
            if f > -1 and o.rotation_quaternion.dot(ro) < 0:
                ro.negate()
            o.location, o.rotation_quaternion = lo, ro
            o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)

    def upd(f):
        tt = T(f)
        dust.hide_render = f <= HIT
        whole.hide_render = f > HIT - 2                 # Haarrisse erst zwei Bilder vor dem Schlag
        for o, *_ in obs:
            o.hide_render = f <= HIT - 2
        if f <= HIT:
            return
        e = np.exp(-dk * tt)
        P = (dc + dv * ((1 - e) / dk)[:, None]) @ R3.T
        P[:, 2] -= .5 * GT * tt * tt * .25
        turb = np.stack([fbm(P, .35, 2, 3. * i + tt) for i in range(3)], -1)
        P += turb * (1.5 * tt)
        rate = (T(f + .5) - T(f - .5)) * FPS
        V = (dv * e[:, None]) @ R3.T * rate
        bv, bf = np.array([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1), (.3, -1.2, .6)], float) * .6, np.array([(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (1, 4, 3), (1, 3, 2)])
        ax = np.random.default_rng(3).normal(size=(n, 3, 3))
        ax = np.linalg.qr(ax)[0]
        v = P[:, None] + np.einsum('kj,nij->nki', bv, ax) * ds[:, None, None]
        fc = (bf[None] + np.arange(n)[:, None, None] * 5).reshape(-1, 3)
        swap_mesh(dust, v.reshape(-1, 3), fc, dust_m, vel=np.repeat(V, 5, 0), smooth_shade=False)
    return upd
