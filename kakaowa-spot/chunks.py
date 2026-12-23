"""Schokoladenstücke: Tafel mit Rillen, echte Bruchflächen, Splitter aus Voronoi-Zellen."""
from common import *
from fluid import noise_arr, fbm, marching_cubes, gaussian_filter

L, B, D = 11.0, 5.2, 1.15           # Tafelstück: Länge x, Breite y, Dicke z


def sd_bar(p):
    """Vorzeichenbehafteter Abstand einer Tafel aus trapezförmigen Rippchen (Raster 2.6 cm)."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    c = 2.6
    lx = np.abs((x + 100 * c) % c - c / 2)              # Abstand zur Rippchenmitte
    ly = np.abs((y + 100 * c + c / 2 * 0) % c - c / 2)
    e = .13                                             # Rundung
    base = np.maximum(np.maximum(np.abs(x) - L / 2, np.abs(y) - B / 2), np.maximum(-z, z - .50))
    top = np.maximum(lx + (z - .5) * .36 - (c / 2 - .15), ly + (z - .5) * .36 - (c / 2 - .15))
    q = np.stack([np.maximum(top + e, 0), np.maximum(z - D + e, 0)])
    pill = np.sqrt((q ** 2).sum(0)) - e + np.minimum(np.maximum(top + e, z - D + e), 0)
    # eingeprägte Innenfläche
    inn = np.maximum(lx, ly) - .80
    pill = np.maximum(pill, -np.maximum(np.maximum(inn, D - .07 - z), -1))
    k = .07
    h = np.clip(.5 + .5 * (pill - base) / k, 0, 1)
    return pill * (1 - h) + base * h - k * h * (1 - h)


def crack(p):
    """Bruchfläche x = n(y,z): grobe Stufen plus feine Körnung."""
    q = p.copy(); q[..., 0] = 0
    s = q.reshape(-1, 3)
    n = .52 * fbm(s, .55, 3, 1.) + .16 * fbm(s, 2.4, 4, 4., .6) + .035 * fbm(s, 11., 2, 7.)
    return n.reshape(p.shape[:-1])


def grid(lo, hi, h):
    a = [np.arange(l, u + h, h) for l, u in zip(lo, hi)]
    return np.stack(np.meshgrid(*a, indexing='ij'), -1)


def build_break(h=.034, n_sh=95, seed=6):
    """Zwei Hälften + Splitter. Alles wird aus demselben Körper geschnitten, passt also exakt zusammen."""
    p = os.path.join(CACHE, f'bruch_{h}_{n_sh}.npz')
    if os.path.exists(p):
        return list(np.load(p, allow_pickle=True)['r'])
    rng = np.random.default_rng(seed)
    lo = np.array([-L / 2 - .15, -B / 2 - .15, -.15]); hi = np.array([L / 2 + .15, B / 2 + .15, D + .15])
    P = grid(lo, hi, h)
    bar = sd_bar(P)
    bar = bar + .010 * fbm(P.reshape(-1, 3), .9, 2, 3.).reshape(bar.shape)
    cx = P[..., 0] - crack(P)
    wj = P.reshape(-1, 3)
    near = np.abs(cx) < 1.3
    seeds = np.c_[rng.normal(0, .30, n_sh), rng.uniform(-B / 2, B / 2, n_sh), rng.uniform(0, D, n_sh)]
    from scipy.spatial import cKDTree
    tr = cKDTree(seeds)
    q = P[near]
    jit = np.stack([fbm(q, 2.6, 3, 11. + i) for i in range(3)], -1) * .22
    qq = np.c_[cx[near], q[:, 1:]] + jit
    d, i = tr.query(qq, k=2, workers=4)
    # welche Zellen lösen sich? die nahe an der Bruchebene
    free = np.abs(seeds[:, 0]) < .27
    cell = np.full(bar.shape, -1, np.int32)
    cell[near] = np.where(free[i[:, 0]], i[:, 0], -1)
    res = []
    side = np.where(cx < 0, 0, 1)
    side[cell >= 0] = 9
    def emit(mask_sdf, off, kind, box):
        s = np.maximum(bar[box], mask_sdf)
        if s.min() >= 0 or min(s.shape) < 3:
            return
        s = gaussian_filter(np.pad(s, 1, constant_values=.1), .45)
        if s.min() >= 0:
            return
        v, f, _, _ = marching_cubes(s, 0, allow_degenerate=False)
        v = (v - 1 + [b.start for b in box]) * h + lo
        from scipy.ndimage import map_coordinates
        bd = map_coordinates(bar, ((v - lo) / h).T, order=1, mode='nearest')
        br = np.clip((-bd - .3 * h) / (1.2 * h), 0, 1)
        c = v.mean(0) if kind == 2 else np.array([(-1, 1)[kind] * L / 4, 0, D / 2])
        # Bruchflächen fein aufrauen
        res.append(dict(v=(v - c).astype(np.float32), f=f.astype(np.int32), c=c, br=br.astype(np.float32), kind=kind,
                        size=float(np.linalg.norm(v.max(0) - v.min(0)))))
    from scipy.ndimage import distance_transform_edt as edt
    full = tuple(slice(0, n) for n in bar.shape)
    for k in (0, 1):
        m = side == k
        emit((edt(~m) - edt(m)).astype(np.float32) * h, 0, k, full)
    for c in range(n_sh):
        if not free[c]:
            continue
        w = np.argwhere(cell == c)
        if len(w) < 12:
            continue
        a, b = np.maximum(w.min(0) - 2, 0), w.max(0) + 3
        box = tuple(slice(int(x), int(min(y, n))) for x, y, n in zip(a, b, bar.shape))
        m = cell[box] == c
        emit((edt(~m) - edt(m)).astype(np.float32) * h, 0, 2, box)
    np.savez(p, r=np.array(res, dtype=object))
    return res


def whole_bar(mat, h=.034):
    lo = np.array([-L / 2 - .15, -B / 2 - .15, -.15]); hi = np.array([L / 2 + .15, B / 2 + .15, D + .15])
    P = grid(lo, hi, h)
    bar = sd_bar(P) + .010 * fbm(P.reshape(-1, 3), .9, 2, 3.).reshape(P.shape[:-1])
    v, f, _, _ = marching_cubes(gaussian_filter(bar, .45), 0, allow_degenerate=False)
    return mesh_np('tafel', v * h + lo, f[:, ::-1], mat, attrs={'br': np.zeros(len(v))})


def mat_mixed():
    """Glatte Außenhaut, körnig-matte Bruchflächen über Attribut 'br'."""
    n = N('schoko_bruch')
    tc = n('TexCoord').outputs['Object']
    br = n('Attribute', attribute_name='br').outputs['Fac']
    fine = n('TexNoise', {'Vector': tc, 'Scale': 7, 'Detail': 10, 'Roughness': .72})
    cr = n('TexVoronoi', {'Vector': tc, 'Scale': 9}, feature='F1')
    smear = n('TexNoise', {'Vector': n('Mapping', {'Vector': tc, 'Scale': (.6, 7, 7), 'Rotation': (.2, .3, .5)}), 'Scale': 1.6, 'Detail': 5})
    hb = n.math('ADD', fine.outputs['Fac'], n.math('MULTIPLY', cr.outputs['Distance'], .35))
    b1 = n('Bump', {'Strength': n.math('MULTIPLY', br, .75), 'Distance': .06, 'Height': hb})
    b2 = n('Bump', {'Strength': .10, 'Distance': .02, 'Height': n.math('ADD', smear.outputs['Fac'], n.math('MULTIPLY', fine.outputs['Fac'], .5)), 'Normal': b1})
    c1 = n.ramp(fine.outputs['Fac'], [(.32, (.020, .0078, .0038)), (.68, (.066, .028, .0135))])
    mx = n('Mix', data_type='RGBA')
    n.set(mx, 0, br); n.set(mx, 6, (.031, .0125, .0062, 1)); n.set(mx, 7, c1)
    ro = n('MapRange', {'Value': smear.outputs['Fac'], 'From Min': .3, 'From Max': .7, 'To Min': .26, 'To Max': .40})
    r2 = n('Mix'); n.set(r2, 0, br); n.set(r2, 2, ro.outputs[0]); n.set(r2, 3, .55)
    p = n('BsdfPrincipled', {'Base Color': mx.outputs[2], 'Roughness': r2.outputs[0], 'IOR': 1.48, 'Normal': b2,
                             'Subsurface Weight': 0.0, 'Specular IOR Level': .5})
    return n.surf(p)


def rot(ax, ang):
    ax = np.asarray(ax, float) / np.linalg.norm(ax)
    return Matrix.Rotation(ang, 4, Vector(ax))


def falling(seed=3):
    """Ein Bruchstück und kleinere Brocken, die in die Milch fallen."""
    res = build_break()
    mat = mat_mixed()
    rng = np.random.default_rng(seed)
    sh = sorted([r for r in res if r['kind'] == 2], key=lambda r: -r['size'])
    big = rib()
    out = []
    def add(r, sc, t_hit, xy, spin):
        o = mesh_np('stueck', r['v'], r['f'][:, ::-1] if r.get('flip', True) else r['f'], mat, attrs={'br': r['br']})
        o.scale = (sc,) * 3
        o.rotation_mode = 'QUATERNION'
        o['d'] = (t_hit, *xy, *rng.normal(size=3), spin, rng.uniform(0, 6))
        out.append(o)
    add(big, .92, 0.0, (0, 0), 14)
    add(sh[0], 1.25, .098, (2.9, -2.1), 22)
    for k in range(1, 13):
        add(sh[k], rng.uniform(.6, 1.1), rng.uniform(.01, .2), rng.normal(0, 2.1, 2), rng.uniform(15, 50))
    return out


def rib(h=.034):
    """Einzelnes Rippchen mit zwei gebrochenen Kanten."""
    p = os.path.join(CACHE, 'rippchen.npz')
    if os.path.exists(p):
        return np.load(p, allow_pickle=True)['r'].item()
    lo = np.array([-.5, -.5, -.15]); hi = np.array([3.1, 3.1, D + .15])
    P = grid(lo, hi, h)
    bar = sd_bar(P)
    q = P.reshape(-1, 3)
    n = lambda s: (.22 * fbm(q, .8, 3, s) + .09 * fbm(q, 3., 4, s + 2, .6)).reshape(bar.shape)
    cut = np.maximum(np.maximum(-P[..., 0] + n(1.) + .05, P[..., 0] - 2.6 + n(5.)), np.maximum(-P[..., 1] + n(9.) + .05, P[..., 1] - 2.6 + n(13.)))
    s = np.maximum(bar, cut)
    v, f, _, _ = marching_cubes(gaussian_filter(s, .45), 0, allow_degenerate=False)
    v = v * h + lo
    from scipy.ndimage import map_coordinates
    bd = map_coordinates(bar, ((v - lo) / h).T, order=1)
    r = dict(v=(v - [1.3, 1.3, D / 2]).astype(np.float32), f=f.astype(np.int32), br=np.clip((-bd - .3 * h) / (1.2 * h), 0, 1).astype(np.float32), kind=3, size=3.)
    np.savez(p, r=np.array(r, dtype=object))
    return r


def place(obs, f, tau, v0=200.):
    """Freier Fall bis unter die Oberfläche; als Keyframes für echte Bewegungsunschärfe."""
    for o in obs:
        th, x, y, ax, ay, az, spin, ph = o['d']
        for g in (f - 1, f, f + 1):
            t = tau(g) - th
            z = -v0 * t - 490.5 * t * t if t < 0 else -.6 * v0 * t     # Milch bremst
            o.location = (x + ax * 3 * t, y + ay * 3 * t, z)
            o.rotation_quaternion = Matrix.Rotation(ph + spin * t, 4, Vector((ax, ay, az)).normalized()).to_quaternion()
            o.keyframe_insert('location', frame=g)
            o.keyframe_insert('rotation_quaternion', frame=g)
        o.hide_render = tau(f) - th > .045
