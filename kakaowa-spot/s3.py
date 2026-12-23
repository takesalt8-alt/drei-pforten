"""5-9 s: Schokomilch steigt als Doppelspirale auf, die Kamera umkreist sie, daraus wird die Flasche."""
from common import *
from fluid import *

N_FRAMES = 240
H_V = .085
LO = np.array([-6.0, -6.0, -5.6])
NX = NY = int(12.0 / H_V)
NZ = int(28.0 / H_V)
ZT = np.arange(NZ) * H_V + LO[2]
OM = -7.5                       # Drehung der Spirale (rad/s)


@njit(cache=True, parallel=True, fastmath=True)
def field(nx, ny, nz, lo, h, t, ang, zf, tail, rc, a, fill, wall, lock, pool, front, ringa, phase, rout):
    """Weiche Vereinigung aus zwei Strängen, Füllkörper, Glasring und Becken. Rückgabe ~ -Abstand."""
    f = np.empty((nx, ny, nz), np.float32)
    TP = 2 * math.pi
    for i in prange(nx):
        x = lo[0] + i * h
        for j in range(ny):
            y = lo[1] + j * h
            r = math.sqrt(x * x + y * y)
            ph = math.atan2(y, x)
            for k in range(nz):
                z = lo[2] + k * h
                acc = 0.0                    # Summe exp(d/s)
                s = .20
                # Stränge
                if zf - 3.5 < 1e9 and a[k] > .02:
                    for q in range(3):
                        sq = (1.0, .74, .40)[q] + (1 - (1.0, .74, .40)[q]) * lock[k]
                        c = ang[k] * (1.0, 1.0, 1.12)[q] + (0.0, 2.65, 4.4)[q]
                        d = ph - c
                        d -= TP * math.floor(d / TP + .5)
                        nzv = noise(math.cos(c) * .55 + 7.3 * q, math.sin(c) * .55 + z * .17 - t * 1.3, 3.1 * q + t * .5)
                        n2 = noise(z * .9 - t * 6.0 + 5 * q, d * 2.2 + 3 * q, t * .8)
                        rcz = rc[k] * (1 + ((0.0, -.16, .20)[q] + .42 * nzv) * (1 - lock[k]))
                        top = min(1.0, max(0.0, (zf - (.0, 3.1, 6.5)[q] + .8 * nzv - z) / 5.0))
                        bot = min(1.0, max(0.0, (z - tail) / 1.6))
                        az = a[k] * sq * (1 + .75 * nzv + .42 * n2) * math.sqrt(top) * math.sqrt(bot)
                        if az < .03:
                            continue
                        dr = r - rcz
                        dt = d * max(rcz, .3) * .92
                        flat = 1 + 1.4 * lock[k]
                        dd = az - math.sqrt(dr * dr + dt * dt / (flat * flat))
                        acc += math.exp(max(-40.0, dd / s))
                # Füllkörper in Flaschenform
                if fill[k] > .02:
                    n3 = noise(ph * 1.2 - t * 3 + 2 * z * .3, z * .55 - t * 1.4, r * .4)
                    dd = fill[k] * (1 + .10 * n3 * (1 - lock[k])) - r
                    acc += math.exp(max(-40.0, min(40., dd / s)))
                v = s * math.log(acc + 1e-9)
                # im fertigen Glas exakt an der Innenwand
                if lock[k] > 0:
                    lim = wall[k] - r
                    v = v * (1 - lock[k]) + min(v + .25 * lock[k], lim) * lock[k]
                # Ring, der das Glas "zieht"
                if ringa > .02:
                    u = ph / TP - phase
                    u -= math.floor(u)
                    ze = front - 2.2 * u
                    e = min(1.0, min(u, 1 - u) * 6)
                    kk = min(nz - 1, max(0, int((ze - lo[2]) / h)))
                    n4 = noise(math.cos(ph) * 2 + t * 3, math.sin(ph) * 2, t * 5)
                    ar = ringa * (.35 + .65 * e) * (1 + .7 * n4)
                    dr = (r - rout[kk])
                    dz = (z - ze) * .62
                    dd = ar - math.sqrt(dr * dr + dz * dz)
                    v = .12 * math.log(math.exp(max(-40., v / .12)) + math.exp(max(-40., dd / .12)))
                # Becken mit Strudelkegel
                hp = pool + 1.5 * math.exp(-(r - 2.6) ** 2 / 1.6) + .14 * math.sin(r * 3.2 - t * 14 + 2 * ph) * math.exp(-r * .12)
                w = min(1.0, max(0.0, (5.9 - r) / 1.2))
                hp = pool + (hp - pool) * w
                dd = hp - z
                v = .3 * math.log(math.exp(max(-40., min(60., v / .3))) + math.exp(max(-40., min(60., dd / .3))))
                f[i, j, k] = v
    return f


def params(t):
    """Alle zeitabhängigen Steuergrößen."""
    z = ZT
    zf = -5 + 25.5 * float(1 - (1 - np.clip(t / 1.55, 0, 1)) ** 2.3) - 1.2 * float(smooth(1.9, 2.8, t))
    zf += .5 * math.sin(6 * t) * math.exp(-max(0, t - 1.5) * 2) * (t > 1.5)
    front = lerp(-3, 25.5, float(smooth(1.75, 3.15, t)) ** .92)
    lock = smooth(1.0, 2.6, front - z)                      # unterhalb der Front ist Glas
    m = smooth(1.35 + z * .035, 2.15 + z * .045, np.full_like(z, t))   # Stränge verschmelzen von unten nach oben
    m = np.maximum(m, lock)
    ri = np.where((z > .55) & (z < 20), r_in(np.clip(z, .55, 20)) + .018, 0)
    free = 3.0 + .5 * np.sin(z * .35 + t * 2.0) - .055 * z + .9 * np.exp(-((z + 4) / 2) ** 2)
    free = free * (1 - .25 * smooth(1.2, 1.8, t))
    aa = .82 - .012 * z
    rc = lerp(free, np.maximum(ri - 1.1, .3), m)
    a = lerp(aa, np.minimum(1.5, np.maximum(ri * .55, .1)), m)
    level = lerp(20.5, H_LIQ, float(smooth(2.3, 3.2, t))) + .35 * math.sin(11 * t) * math.exp(-max(0, t - 2.9) * 3.5) * (t > 2.3)
    fill = ri * m * np.clip((level - z) / .25, 0, 1) ** .5 * smooth(.2, 1, m)
    a = np.where(z > level, a * (1 - m * float(smooth(2.3, 2.7, t))), a)
    wall = np.where(z < .55, -1.0, np.where(z > level, -.6 * (z - level) + np.where(z < level + .3, ri, -1), ri))
    off = float(smooth(1.55, 2.05, t))                      # Abriss unterhalb des Bodens
    a = np.where(z < .7, a * (1 - off * np.exp(-((z - .0) / 1.8) ** 2) * 1.0) * (1 - float(smooth(1.95, 2.2, t))), a)
    pool = -4.0 - 14 * float(smooth(1.9, 2.9, t))
    tail = -6 + 0 * t
    ringa = .50 * float(smooth(1.75, 1.95, t) * (1 - smooth(2.72, 2.97, t)))
    ang = .52 * z + OM * t - .9 * np.sin(t * 1.5)
    return dict(ang=ang, zf=zf, tail=tail, rc=rc, a=a, fill=fill, wall=wall, lock=lock, pool=pool, front=front,
                ringa=ringa, phase=(1.35 * t) % 1.0, rout=r_out(np.clip(z, 0, 20)))


def az(t):
    """Kameraazimut: über zwei Umläufe, schnellster Punkt in der Mitte, weich ausrollend."""
    q = np.clip(t / 3.75, 0, 1)
    e = .28 * q + .72 * float(smooth(0, 1, q)) if q < 1 else 1
    e = e + .0
    return math.radians(-790 * (1 - e) + 6 * smooth(3.2, 4, t))


def fling():
    """Tropfen, die durch die Fliehkraft tangential abreißen."""
    r = np.random.default_rng(12)
    n = 150
    t0 = np.sort(r.uniform(.15, 2.9, n))
    P, V = [], []
    for x in t0:
        p = params(x)
        zz = r.uniform(max(-3, p['zf'] - 14), max(-2, p['zf'] - .5)) if x < 1.8 else np.clip(p['front'] + r.normal(-1, .6), -1, 20)
        k = int(np.clip((zz - LO[2]) / H_V, 0, NZ - 1))
        c = p['ang'][k] + r.integers(0, 2) * np.pi if x < 1.8 else r.uniform(0, 6.28)
        R = (p['rc'][k] + p['a'][k] * .7) if x < 1.8 else p['rout'][k] + .4
        P.append((R * np.cos(c), R * np.sin(c), zz))
        s = r.uniform(5, 13)
        V.append((-np.sin(c) * -s + np.cos(c) * s * .55, np.cos(c) * -s + np.sin(c) * s * .55, r.uniform(2, 15)))
    return t0, np.array(P), np.array(V), np.clip(r.lognormal(np.log(.10), .5, n), .03, .30)


def setup():
    mm = mat_milk(cocoa_attr=True, name='schokomilch_strudel')
    for nd in mm.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED':
            nd.inputs['Subsurface Radius'].default_value = (1.0, .5, .26)
            nd.inputs['Subsurface Scale'].default_value = .35
    liquid = mesh_np('milch', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], mm)
    dr = mesh_np('spritzer', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], mm)
    a = np.linspace(0, 2 * np.pi, 257)[:-1]
    j = np.arange(256)
    sq = np.minimum(1 / np.abs(np.cos(a) + 1e-9), 1 / np.abs(np.sin(a) + 1e-9)) * 5.93
    far = mesh_np('rand', np.concatenate([np.c_[np.cos(a) * sq, np.sin(a) * sq, np.zeros(256)], np.c_[np.cos(a) * 150, np.sin(a) * 150, np.zeros(256)]]),
                  np.stack([j, j + 256, (j + 1) % 256 + 256, (j + 1) % 256], -1), mm, attrs={'cocoa': np.full(512, .47)})
    root, parts = bottle(reveal=True, drops=1300, liquid=False)
    root.rotation_euler = (0, 0, -math.pi / 2)
    cap = parts['kappe']
    # Tropfen am Glas: gleiche Enthüllung wie das Glas
    n = N('kond_reveal')
    parts['tropfen'].data.materials[0] = n.surf(add_reveal(n, shadowless(n, n('BsdfGlass', {'IOR': 1.333}), (.96, .96, .96, 1))))
    rev = [parts['glas'], parts['etikett'], parts['tropfen']]
    area('softbox', (-32, -14, 24), (0, 0, 8), (28, 44), 34000, KEY)
    area('gegenlicht', (26, 30, 24), (0, 0, 9), (16, 40), 42000, WARM)
    area('kante', (-24, 30, 14), (0, 0, 9), (7, 36), 15000, (1, .78, .55))
    area('gegen2', (30, -26, 10), (0, 0, 9), (8, 34), 12000, (1, .74, .5))
    bd = backdrop(glow=(0, 4), y=0, strength=1.1, size=260)
    cam = camera(lens=70, fstop=.075)
    for f in range(-1, N_FRAMES + 2):
        t = max(0, f / FPS)
        th = az(t)
        d = lerp(33, 57, float(smooth(.1, 2.7, t))) - 2.5 * float(smooth(3.0, 4, t))
        z = lerp(-1.0, 13.0, float(smooth(0, 1.9, t))) - 5.0 * float(smooth(2.1, 3.7, t))
        tz = lerp(-1.5, 9.8, float(smooth(0, 1.6, t))) + .5 * float(smooth(2.6, 3.6, t))
        key_cam(cam, f, (math.sin(th) * d, -math.cos(th) * d, z), (0, 0, tz), focus=(0, 0, tz), roll=math.radians(7) * math.sin(t * 1.7) * (1 - float(smooth(2.6, 3.6, t))))
        cam.data.dof.focus_distance -= 2.6
        cam.data.dof.keyframe_insert('focus_distance', frame=f)
        bd.location = (-math.sin(th) * 95, math.cos(th) * 95, 8)
        bd.rotation_euler = (math.pi / 2, 0, th)
        bd.keyframe_insert('location', frame=f); bd.keyframe_insert('rotation_euler', frame=f)
        # Kappe schraubt sich auf den Beat (8.5 s) fest; danach zieht die Flasche nach unten weg
        q = float(smooth(3.0, 3.5, t)) ** 1.6
        cap.location = (0, 0, 13 * (1 - q)); cap.rotation_euler = (0, 0, -9 * (1 - q))
        cap.keyframe_insert('location', frame=f); cap.keyframe_insert('rotation_euler', frame=f)
        drop = -6.5 * max(0, (t - 3.72) / .28) ** 2.4 + .55 * float(smooth(3.4, 3.72, t))
        kick = -.10 * math.exp(-max(0, t - 3.5) * 14) * math.sin(max(0, t - 3.5) * 40)
        root.location = (0, 0, drop + kick)
        root.keyframe_insert('location', frame=f)
        liquid.location = (0, 0, (drop + kick) if t > 3.2 else 0)
        liquid.keyframe_insert('location', frame=f)
    cap.hide_render = True
    t0, dP, dV, dR = fling()

    def upd(f):
        t = max(f / FPS, 1e-3)
        p = params(t)
        cap.hide_render = t < 2.95
        for o in rev:
            o['front'] = p['front'] - (1.6 if o is not parts['glas'] else 0)
            o['phase'] = p['phase'] - .25
            o.hide_render = p['front'] < -.5
            o.data.update()
        far.location.z = p['pool']
        fld = field(NX, NY, NZ, LO, H_V, t, **{**p, 'front': min(p['front'], 19.9)})   # Ring bleibt am Flaschenrand und läuft aus
        fld[:, :, -1] = -1
        v, fc = surface(fld, LO, H_V, 0, .7)
        r = np.hypot(v[:, 0], v[:, 1])
        ph = np.arctan2(v[:, 1], v[:, 0])
        k = np.clip(((v[:, 2] - LO[2]) / H_V).astype(int), 0, NZ - 1)
        ang = np.interp(v[:, 2], ZT, p['ang'])            # stufenlos, sonst Rillen je Gitterschicht
        lock = np.interp(v[:, 2], ZT, p['lock'])
        co_ph = ph - ang
        q = np.c_[np.cos(co_ph) * r * .35, np.sin(co_ph) * r * .35, v[:, 2] * .22 - t * 1.1]
        wp = np.c_[fbm(q, .9, 2, 1.), fbm(q, .9, 2, 5.), fbm(q, .9, 2, 9.)]
        s = fbm(q + 1.3 * wp, 1.3, 4, 2.)
        calm = lock * float(smooth(2.2, 3.0, t))
        co = np.clip(.47 + s * .85 * (1 - calm), .20, .95)
        w = OM * (1 - .9 * lock) * np.clip(1.4 - r / 8, 0, 1)
        vel = np.c_[-v[:, 1] * w, v[:, 0] * w, 10 * (1 - float(smooth(.9, 1.6, t))) * np.ones(len(v))]
        vel[v[:, 2] < p['pool'] + .5] *= .3
        swap_mesh(liquid, v, fc, mm, vel=vel, attrs={'cocoa': co})
        g = t - t0
        ok = (g > 0) & (g < 1.1)
        G2 = 60.0                               # Zeitlupe: scheinbare Schwerkraft
        P = dP[ok] + dV[ok] * g[ok, None] - np.array([0, 0, .5 * G2])[None] * g[ok, None] ** 2
        V = dV[ok] - np.array([0, 0, G2])[None] * g[ok, None]
        R = dR[ok] * np.clip(g[ok] / .08, .2, 1)
        keep = P[:, 2] > p['pool'] + .2
        dr.hide_render = not keep.any()
        if keep.any():
            v, fc, vv = drops(P[keep], R[keep], V[keep], t * .12, sub=2)
            swap_mesh(dr, v, fc, mm, vel=vv, attrs={'cocoa': np.full(len(v), .47)})
    return upd
