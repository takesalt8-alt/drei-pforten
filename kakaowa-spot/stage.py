"""Nasser dunkler Stein + Studiolicht für Landung und Heldenaufnahme."""
from common import *


def mat_stone():
    n = N('stein')
    tc = n('TexCoord').outputs['Object']
    big = n('TexNoise', {'Vector': tc, 'Scale': .10, 'Detail': 3, 'Roughness': .5})
    mid = n('TexNoise', {'Vector': tc, 'Scale': .55, 'Detail': 9, 'Roughness': .62, 'Distortion': .3})
    fine = n('TexNoise', {'Vector': tc, 'Scale': 5.0, 'Detail': 8, 'Roughness': .7})
    h = n.math('ADD', n.math('MULTIPLY', big.outputs['Fac'], 1.0), n.math('MULTIPLY', mid.outputs['Fac'], .55))
    h = n.math('ADD', h, n.math('MULTIPLY', fine.outputs['Fac'], .10))
    level = .815
    wet = n('MapRange', {'Value': h, 'From Min': level - .012, 'From Max': level + .03, 'To Min': 1.0, 'To Max': 0.0})
    hw = n.math('MAXIMUM', h, level)
    col = n.ramp(mid.outputs['Fac'], [(.25, (.006, .0052, .005)), (.6, (.020, .017, .0155)), (.8, (.048, .041, .036))])
    vein = n.ramp(n('TexNoise', {'Vector': tc, 'Scale': .22, 'Detail': 7, 'Distortion': 1.6}).outputs['Fac'],
                  [(.485, (0, 0, 0)), (.5, (.055, .046, .040)), (.515, (0, 0, 0))])
    add = n('Mix', data_type='RGBA', blend_type='ADD')
    n.set(add, 0, .55); n.set(add, 6, col); n.set(add, 7, vein)
    rough = n('MapRange', {'Value': wet.outputs[0], 'From Min': 0, 'From Max': 1, 'To Min': .36, 'To Max': .015})
    bump = n('Bump', {'Strength': .85, 'Distance': .42, 'Height': hw})
    p = n('BsdfPrincipled', {'Base Color': add.outputs[2], 'Roughness': rough.outputs[0], 'IOR': 1.45, 'Normal': bump,
                             'Coat Weight': .6, 'Coat Roughness': .08, 'Coat IOR': 1.33})
    return n.surf(p)


def bead_field(name, n, rmax_area, seed, keep_out=4.2, mat=None):
    """Liegende Wasserperlen auf dem Stein (abgeflachte, unregelmäßige Kuppen)."""
    rng = np.random.default_rng(seed)
    V, F, off = [], [], 0
    nu, nv = 18, 7
    for _ in range(n):
        d = keep_out + rmax_area * rng.random() ** .8
        a = rng.uniform(0, 2 * math.pi)
        r = min(.75, rng.lognormal(math.log(.13), .62))
        th = np.linspace(0, 2 * math.pi, nu, endpoint=False)
        ph = rng.uniform(0, 6.28, 4)
        o = 1 + .16 * np.sin(2 * th + ph[0]) + .11 * np.sin(3 * th + ph[1]) + .06 * np.sin(5 * th + ph[2])
        c = np.array([d * math.cos(a), d * math.sin(a), 0])
        flat = .50 / (1 + 2.2 * r)
        rg = []
        for k in range(nv):
            q = k / (nv - 1) * math.pi / 2 * .96
            rg.append(c + np.c_[np.cos(th) * o * r * math.cos(q) ** .8, np.sin(th) * o * r * math.cos(q) ** .8,
                                np.full(nu, r * flat * math.sin(q) - .012)])
        rg.append(rg[-1].mean(0)[None] + [0, 0, r * .004])
        v = np.concatenate(rg)
        f = []
        for k in range(nv - 1):
            for j in range(nu):
                p, q2 = k * nu + j, k * nu + (j + 1) % nu
                f += [(p, q2, q2 + nu), (p, q2 + nu, p + nu)]
        f += [((nv - 1) * nu + j, (nv - 1) * nu + (j + 1) % nu, nv * nu) for j in range(nu)]
        V.append(v); F.append(np.array(f) + off); off += len(v)
    return mesh_np(name, np.concatenate(V), np.concatenate(F), mat or mat_water('perlen'))


def stone(beads=420, seed=8):
    # runde Platte mit gebrochener Kante
    R, seg = 26, 256
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    rng = np.random.default_rng(4)
    w = sum(rng.normal() / k ** 1.1 * np.sin(k * a + rng.uniform(0, 6.28)) for k in range(2, 40))
    rr = R + w * .55
    rings = []
    for q, z in ((0.0001, 0), (.5, 0), (.985, 0), (.996, -.10), (1.0, -.4), (.998, -2.2), (.985, -2.6)):
        rings.append(np.c_[np.cos(a) * rr * q, np.sin(a) * rr * q * .92, np.full(seg, z)])
    v = np.concatenate(rings)
    f = []
    for k in range(len(rings) - 1):
        j = np.arange(seg)
        f.append(np.stack([k * seg + j, k * seg + (j + 1) % seg, (k + 1) * seg + (j + 1) % seg, (k + 1) * seg + j], -1)[:, ::-1])
    o = mesh_np('stein', v, np.concatenate(f), mat_stone())
    if beads:
        bead_field('perlen', beads, 15, seed)
    return o


def lights(k=1.0):
    """Großes Softlight von links, warmes Gegenlicht rechts hinten, schmaler Aufheller."""
    a = area('softbox', (-34, -16, 24), (0, 0, 9), (26, 44), 34000 * k, KEY)
    b = area('gegenlicht', (26, 30, 26), (0, 0, 10), (12, 40), 42000 * k, WARM)
    c = area('kante', (-24, 30, 16), (0, 0, 10), (5, 36), 13000 * k, (1, .78, .55))
    d = area('front', (20, -46, 8), (0, 0, 9), (16, 30), 3800 * k, (1, .84, .68))
    return a, b, c, d
