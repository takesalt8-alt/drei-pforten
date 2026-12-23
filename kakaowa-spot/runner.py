"""Ein einzelner Kondenstropfen, der ruckweise am Glas herunterläuft und eine klare Spur zieht."""
from common import *
from fluid import noise


class Runner:
    def __init__(s, a0, z0, z1, r=.19, seed=1, dur=1.5, start=0.0):
        s.a0, s.r, s.seed = a0, r, seed
        # Haftreibung: mal kriecht er, mal rutscht er los
        t = np.linspace(0, dur, 600)
        v = np.array([.10 + 1.9 * max(0, noise(x * 3.2 + seed * 3.7, seed * 1.3, .5) + .12) ** 1.3 for x in t])
        v *= smooth(start, start + .15, t) + .02
        zz = np.r_[0, np.cumsum(v[:-1] * np.diff(t))]
        s.t, s.z = t, z0 - zz / zz[-1] * (z0 - z1)
        s.v = np.gradient(s.z, t)
        s.z0 = z0

    def at(s, t):
        return float(np.interp(t, s.t, s.z)), float(np.interp(t, s.t, s.v))

    def ang(s, z):
        return s.a0 + np.array([noise(q * .9, s.seed * 2.1, .3) * .20 + noise(q * 2.6, s.seed, 4.3) * .05 for q in np.atleast_1d(z)])

    def mesh(s, t):
        """Tropfenkörper mit nachgezogenem Schwanz, als Höhenfeld auf der Glasfläche."""
        z, v = s.at(t)
        L = s.r * (1.5 + min(2.2, -v * .22))
        nz, nx = 90, 26
        trail = min(s.z0 - z + s.r * .6, 7.0)
        q = np.r_[np.linspace(-1, 0, 26) * s.r * 1.12, np.linspace(0, 1, nz - 25)[1:] ** 1.7 * max(trail, L)]
        w = np.where(q < 0, s.r * np.sqrt(np.clip(1 - (q / (s.r * 1.12)) ** 2, 0, 1)),
                     s.r * (.30 + .70 * np.exp(-(q / L) ** 2)))
        fadeend = np.clip((q[-1] - q) / .12, 0, 1) ** .5
        w = w * fadeend * np.array([1 + .35 * noise(3 * (z + x), s.seed, 1.) * min(1, max(0, x / L)) for x in q])
        hh = np.where(q < 0, s.r * .62 * np.sqrt(np.clip(1 - (q / (s.r * 1.12)) ** 2, 0, 1)),
                      s.r * (.045 + .575 * np.exp(-(q / (L * .8)) ** 2))) * fadeend
        zz = z + q
        a = s.ang(zz)
        u = np.linspace(-1, 1, nx)
        U, Q = np.meshgrid(u, np.arange(len(q)))
        H = hh[Q] * np.sqrt(np.clip(1 - U ** 2, 0, 1)) - .004
        R = r_out(zz)[Q]
        A = a[Q] + U * w[Q] / R
        P = np.stack([(R + H) * np.cos(A), (R + H) * np.sin(A), zz[Q]], -1).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(len(q) - 1), np.arange(nx - 1), indexing='ij')
        k = (i * nx + j).ravel()
        return P, np.stack([k, k + 1, k + nx + 1, k + nx], -1)

    def swept(s, t, P):
        """Welche Punkte (Flaschenkoordinaten) hat der Tropfen schon überrollt?"""
        z, _ = s.at(t)
        a = np.arctan2(P[:, 1], P[:, 0])
        d = np.abs(a - s.ang(P[:, 2])) * r_out(P[:, 2])
        return (d < s.r * 1.25) & (P[:, 2] > z - s.r * .8) & (P[:, 2] < s.z0 + s.r)


class DropSet:
    """Feste Kondenstropfen; überrollte verschwinden im laufenden Tropfen."""
    def __init__(s, ob, runners, nv=22 * 8 + 1):
        s.ob, s.rs, s.nv = ob, runners, nv
        n = len(ob.data.vertices)
        s.v = np.empty(n * 3, np.float32); ob.data.vertices.foreach_get('co', s.v)
        s.v = s.v.reshape(-1, nv, 3)
        s.c = s.v.mean(1)
        s.obs = [mesh_np('laeufer', [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0)], [(0, 1, 3, 2)], ob.data.materials[0]) for _ in runners]
        for o in s.obs:
            o.parent = ob.parent

    def update(s, t):
        v = s.v.copy()
        for r, o in zip(s.rs, s.obs):
            m = r.swept(t, s.c)
            v[m] = s.c[m][:, None] * [.93, .93, 1]       # ins Glas zurückgezogen, unsichtbar klein
            P, F = r.mesh(t)
            swap_mesh(o, P, F, s.ob.data.materials[0])
        s.ob.data.vertices.foreach_set('co', v.ravel())
        s.ob.data.update()
