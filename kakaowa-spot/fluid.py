"""Flüssigkeits-Geometrie: implizite Felder (numba) -> Marching Cubes, ballistische Partikel."""
import math
import numpy as np
from numba import njit, prange
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

G = 981.0  # cm/s²

_rng = np.random.default_rng(77)
_P = np.tile(_rng.permutation(256), 2).astype(np.int64)
_GR = _rng.normal(size=(256, 3))
_GR /= np.linalg.norm(_GR, axis=1)[:, None]


@njit(cache=True, fastmath=True)
def noise(x, y, z, P=_P, GR=_GR):
    """Gradientenrauschen, ca. -0.7..0.7"""
    xi, yi, zi = math.floor(x), math.floor(y), math.floor(z)
    fx, fy, fz = x - xi, y - yi, z - zi
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    w = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    X, Y, Z = int(xi) & 255, int(yi) & 255, int(zi) & 255
    s = 0.0
    for i in range(2):
        a = P[(X + i) & 255]
        for j in range(2):
            b = P[a + ((Y + j) & 255)]
            for k in range(2):
                g = P[b + ((Z + k) & 255)]
                d = GR[g, 0] * (fx - i) + GR[g, 1] * (fy - j) + GR[g, 2] * (fz - k)
                s += d * (u if i else 1 - u) * (v if j else 1 - v) * (w if k else 1 - w)
    return s


@njit(cache=True, parallel=True, fastmath=True)
def noise_arr(p, f, o=(0., 0., 0.)):
    r = np.empty(len(p))
    for i in prange(len(p)):
        r[i] = noise(p[i, 0] * f + o[0], p[i, 1] * f + o[1], p[i, 2] * f + o[2])
    return r


def fbm(p, f, oct=4, seed=0., gain=.5):
    p = np.asarray(p, float)
    s, a = 0, 1.0
    for k in range(oct):
        s = s + a * noise_arr(p, f * 2 ** k, (seed + 17.3 * k, seed * 1.7, 3.1 * k))
        a *= gain
    return s


@njit(cache=True, parallel=True, fastmath=True)
def splat(P, R, lo, h, nx, ny, nz, K):
    """Summe kompakter Kerne (1-q²)³ mit Einflussradius K*R. Parallel über z-Scheiben."""
    fld = np.zeros((nx, ny, nz), np.float32)
    nb = 32
    order = np.argsort(P[:, 0])
    Px = P[order]
    Rx = R[order]
    xs = Px[:, 0]
    rm = R.max() * K if len(R) else 0.0
    for i in prange(nx):
        x = lo[0] + i * h
        a = np.searchsorted(xs, x - rm)
        b = np.searchsorted(xs, x + rm)
        for n in range(a, b):
            r = Rx[n] * K
            dx = x - Px[n, 0]
            q = r * r - dx * dx
            if q <= 0:
                continue
            q = math.sqrt(q)
            j0 = max(0, int(math.ceil((Px[n, 1] - q - lo[1]) / h)))
            j1 = min(ny - 1, int((Px[n, 1] + q - lo[1]) / h))
            k0 = max(0, int(math.ceil((Px[n, 2] - q - lo[2]) / h)))
            k1 = min(nz - 1, int((Px[n, 2] + q - lo[2]) / h))
            ir = 1.0 / (r * r)
            for j in range(j0, j1 + 1):
                dy = lo[1] + j * h - Px[n, 1]
                for k in range(k0, k1 + 1):
                    dz = lo[2] + k * h - Px[n, 2]
                    d = 1 - (dx * dx + dy * dy + dz * dz) * ir
                    if d > 0:
                        fld[i, j, k] += d * d * d
    return fld


def surface(fld, lo, h, iso=.5, sig=.0):
    if sig:
        fld = gaussian_filter(fld, sig)
    v, f, _, _ = marching_cubes(fld, iso, allow_degenerate=False)
    return (v * h + np.asarray(lo)).astype(np.float32), f[:, ::-1].astype(np.int32)


def transfer(v, P, A, k=6, dmax=1.0):
    """Partikelwerte (Geschwindigkeit, Kakao) auf Netzpunkte übertragen."""
    d, i = cKDTree(P).query(v, k=k, workers=4)
    w = 1 / (d * d + 1e-4)
    w /= w.sum(1, keepdims=True)
    return (A[i] * w[..., None]).sum(1), d[:, 0]


# --------------------------------------------------------- Einzeltropfen
def _ico(sub=2):
    t = (1 + 5 ** .5) / 2
    v = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
         (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
         (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(x, float) / np.linalg.norm(x) for x in v]
    for _ in range(sub):
        c, nf = {}, []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in c:
                m = v[a] + v[b]
                v.append(m / np.linalg.norm(m)); c[k] = len(v) - 1
            return c[k]
        for a, b, d in f:
            x, y, z = mid(a, b), mid(b, d), mid(d, a)
            nf += [(a, x, z), (b, y, x), (d, z, y), (x, y, z)]
        f = nf
    return np.array(v), np.array(f)


_ICO = {s: _ico(s) for s in (0, 1, 2, 3)}


def drops(P, R, V, tau, seed=1, sub=2):
    """Frei fliegende Tropfen: gedehnt entlang der Bewegung, mit abklingender Formschwingung."""
    n = len(P)
    if n == 0:
        return np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3))
    bv, bf = _ICO[sub]
    rng = np.random.default_rng(seed)
    ph, ax = rng.uniform(0, 6.28, n), rng.normal(size=(n, 3))
    s = np.linalg.norm(V, axis=1, keepdims=True)
    d = V / (s + 1e-6) + ax * .35
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    om = 2.6 / np.maximum(R, .03) ** 1.5       # Kapillarschwingung: kleine Tropfen schneller
    amp = (.22 * np.exp(-3.0 * tau) + .04) * np.sin(om * tau + ph)
    al = 1 + amp
    dot = bv @ d.T                               # (m,n)
    lump = 1 + .035 * np.sin(3.1 * (bv @ (ax.T)) + ph)
    e = bv[:, None, :] * lump[..., None]
    e = e * (al ** -.5)[None, :, None] + (dot * lump * (al - al ** -.5))[..., None] * d[None]
    v = P[None] + e * R[None, :, None]
    v = v.transpose(1, 0, 2).reshape(-1, 3)
    f = (bf[None] + (np.arange(n) * len(bv))[:, None, None]).reshape(-1, 3)
    return v, f, np.repeat(V, len(bv), 0)


# --------------------------------------------------------- Splash-Krone
class Crown:
    """Krone nach Aufprall: Flüssigkeitsfilm startet laufend vom wachsenden Kraterrand und fliegt
    danach rein ballistisch. Finger entstehen durch Instabilität am Rand, Tropfen schnüren sich ab."""

    def __init__(s, c=(0, 0), t0=0., scale=1., seed=0, n_f=22, vz=106., vr=52., life=.085, r0=.8, r1=2.9,
                 tilt=(0., 0.), dens=1.0, thick=1.0, cocoa=1.0, ndrops=130, fingers=.17):
        s.c, s.t0, s.sc = np.array(c, float), t0, scale
        r = np.random.default_rng(seed)
        s.life, s.r0, s.r1 = life * scale ** .5, r0 * scale, r1 * scale
        nth, nt = int(1000 * scale ** .8 * dens), int(200 * scale ** .5 * dens)
        th = np.linspace(0, 2 * np.pi, nth, endpoint=False)
        u = (np.linspace(0, 1, nt) ** 1.25)
        T, U = np.meshgrid(th, u)
        T = T + r.uniform(-.5, .5, T.shape) * 2 * np.pi / nth
        T, U = T.ravel(), np.clip(U + r.uniform(-.7, .7, U.shape) * np.gradient(u)[:, None] * (U > 0), 0, 1).ravel()
        # unregelmäßig verteilte Finger
        fa = np.sort((np.arange(n_f) + r.uniform(-.33, .33, n_f)) * 2 * np.pi / n_f)
        fs = r.uniform(.35, 1.25, n_f)
        s.fa, s.fs = fa, fs
        d = (T[:, None] - fa[None] + np.pi) % (2 * np.pi) - np.pi
        w = 2 * np.pi / n_f
        j = np.abs(d).argmin(1)
        dj = d[np.arange(len(T)), j]
        s.pull = dj                                  # Winkelabstand zum nächsten Finger
        s.j = j
        fing = np.exp(-(dj / (.20 * w)) ** 2) * fs[j]
        ln = sum(r.normal() / k * np.cos(k * T + r.uniform(0, 6.28)) for k in range(1, 7)) * .075
        lt = tilt[0] * np.cos(T) + tilt[1] * np.sin(T)
        rim = np.exp(-U / .10)
        fade = (1 - U) ** .62
        vs = scale ** .5
        s.vz = vz * vs * fade * (1 + ln + lt) * (1 + fingers * fing * np.exp(-U / .05) - .03 * rim)
        s.vr = vr * vs * (1 - .55 * U) * (1 + .5 * ln + .4 * lt) * (1 + .22 * fing * rim)
        s.T, s.U, s.rim, s.fing, s.w = T, U, rim, fing, w
        s.th = thick * scale ** .7
        q = np.c_[np.cos(T) * 1.7, np.sin(T) * 1.7, U * 2.2]
        n1 = fbm(q, 1.0, 4, seed + 3.3)
        n2 = fbm(np.c_[np.cos(T) * 4, np.sin(T) * 4, U * .8], 1.0, 3, seed + 9.1)
        s.co = np.clip((n1 * .8 + n2 * .9 + .02) * 2.6, 0, 1) * cocoa * (.35 + .65 * (1 - U))
        s.nrad = 1 + .28 * fbm(q, 2.3, 2, seed + 5.)
        # Tropfen: von den Fingerspitzen und vom frühen Aufprallspritzer
        m = ndrops
        k = r.integers(0, n_f, m)
        a = fa[k] + r.normal(0, .10, m)
        late = r.random(m) < .6
        sp = np.where(late, r.uniform(1.04, 1.36, m), r.uniform(1.15, 1.9, m))
        s.dT = a
        s.dv = np.c_[vr * vs * np.where(late, r.uniform(1.0, 1.5, m), r.uniform(1.4, 3.2, m)),
                     vz * vs * sp * np.where(late, 1.0, r.uniform(.45, 1.0, m))]
        s.dr = np.clip(r.lognormal(np.log(.075), .52, m), .02, .24) * scale ** .6
        s.db = np.where(late, r.uniform(.045, .13, m), r.uniform(.002, .02, m)) * scale ** .5   # sichtbar ab
        s.dc = np.clip(r.normal(.12, .22, m), 0, .8) * cocoa

    def base_r(s, u):
        return s.r0 + (s.r1 - s.r0) * np.sqrt(u)

    def particles(s, tau):
        """Film-Partikel zur Zeit tau (s nach t=0): Position, Radius, Geschwindigkeit, Kakao."""
        t = tau - s.t0
        age = t - s.U * s.life
        ok = age > 0
        if not ok.any():
            z = np.zeros((0, 3))
            return z, np.zeros(0), z, np.zeros(0)
        T, U, a = s.T[ok], s.U[ok], age[ok]
        # Oberflächenspannung zieht den Rand in die Finger zusammen
        g = smooth01(a / (.085 * s.sc ** .5))
        Tq = T - s.pull[ok] * g * (.10 + .78 * np.exp(-U / .045))
        drag = 1 / (1 + 1.3 * a)
        rr = s.base_r(U) + s.vr[ok] * a * drag
        z = s.vz[ok] * a - .5 * G * a * a
        vr, vz = s.vr[ok] * drag ** 2, s.vz[ok] - G * a
        # Wellen im Film
        cu = 1 + .030 * np.sin(9 * T + 40 * a) * (1 - s.rim[ok])
        P = np.c_[s.c[0] + np.cos(Tq) * rr * cu, s.c[1] + np.sin(Tq) * rr * cu, z]
        V = np.c_[np.cos(Tq) * vr, np.sin(Tq) * vr, vz]
        # dünner Film, Wulst am Rand zwischen den Fingern, schlanke Finger mit Perle an der Spitze
        tip = np.exp(-(U / .006) ** 2) * s.fing[ok]
        edge = np.exp(-(U / .035) ** 2)
        R = s.th * (.060 + .034 * edge * (1 - .75 * np.clip(s.fing[ok], 0, 1)) * smooth01(a / .03)
                    + .085 * tip * smooth01(a / .05) + .11 * U ** 2) * s.nrad[ok]
        keep = z > -.6
        return P[keep], R[keep], V[keep], s.co[ok][keep]

    def droplets(s, tau):
        t = tau - s.t0
        a = t - .002
        ok = (t > s.db)
        rr = s.r0 + s.dv[:, 0] * a / (1 + .8 * max(a, 0))
        z = s.dv[:, 1] * a - .5 * G * a * a
        ok &= z > .0
        P = np.c_[s.c[0] + np.cos(s.dT) * rr, s.c[1] + np.sin(s.dT) * rr, z][ok]
        vr = s.dv[:, 0] / (1 + .8 * max(a, 0)) ** 2
        V = np.c_[np.cos(s.dT) * vr, np.sin(s.dT) * vr, s.dv[:, 1] - G * a][ok]
        gr = np.clip((t - s.db[ok]) / .006, .3, 1)
        return P, s.dr[ok] * gr, V, s.dc[ok]


def smooth01(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)
