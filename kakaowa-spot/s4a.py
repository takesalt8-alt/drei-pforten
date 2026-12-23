"""9-10.5 s: Stille, dann Landung auf nassem Stein; Wasser spritzt hoch, kurzer Zeitlupenmoment."""
from stage import *
from fluid import *

N_FRAMES = 90
HIT = 30
DOM, H_V = 14.0, .075
LO = np.array([-DOM, -DOM, -.45])
NX, NZ = int(2 * DOM / H_V), int(9.6 / H_V)
CR = [Crown(seed=31, r0=3.5, r1=5.4, vz=80, vr=96, life=.028, n_f=27, ndrops=620, thick=.90, fingers=.30, tilt=(.16, -.12), dens=1.5),
      Crown(seed=32, r0=3.6, r1=6.0, vz=50, vr=150, life=.022, n_f=37, ndrops=620, thick=.75, fingers=.35, tilt=(-.1, .2), dens=1.5)]


def tau(f):
    s = (f - HIT) / FPS
    if s < 0:
        return s
    return .030 * (1 - math.exp(-s / .035)) + .085 * s + .10 * max(0, s - .7) ** 2


def setup():
    root, parts = bottle(drops=1300)
    milk = parts['milch']
    n = len(milk.data.vertices)
    v0 = np.empty(n * 3, np.float32); milk.data.vertices.foreach_get('co', v0); v0 = v0.reshape(-1, 3)
    stone(beads=420)
    lights()
    backdrop(glow=(0, 10), y=70, strength=1.0)
    wm = mat_water('spritzwasser')
    film = mesh_np('film', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], wm)
    dr = mesh_np('tropfen_frei', [(0, 0, 0), (1, 0, 0), (0, 1, 0)], [(0, 1, 2)], wm)
    # Vorbote: einzelner Tropfen fällt in der Stille
    pre = mesh_np('vorbote', *drops(np.zeros((1, 3)), np.array([.16]), np.array([[0, 0, -100.]]), .1, sub=3)[:2], wm)
    cam = camera(lens=70, fstop=.10)
    for f in range(-1, N_FRAMES + 2):
        s = (f - HIT) / FPS
        t = tau(f)
        # Flasche: freier Fall, kurzer schwerer Hüpfer, Nachwackeln
        if s < 0:
            z = 185 * -s - 490 * s * s * .35 + (max(0, -s - .28) * 60)
            tl = -.10 * float(smooth(0, .3, -s)); yw = -.9 * -s
        else:
            q = t / .055
            z = .42 * max(0, 4 * q * (1 - q)) if q < 1 else 0
            tl = .030 * math.exp(-t * 16) * math.sin(t * 75); yw = 0
        root.location = (0, 0, z)
        root.rotation_euler = (tl * .5, tl, -math.pi / 2 + yw)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('rotation_euler', frame=f)
        tp = f / FPS
        pre.location = (1.2, -8.5, 9 - 34 * tp - 120 * tp * tp)
        pre.hide_render = pre.location.z < 0
        pre.keyframe_insert('location', frame=f); pre.keyframe_insert('hide_render', frame=f)
        # Kamera: schleicht über den nassen Stein, reißt beim Einschlag auf
        if s < 0:
            q = float(smooth(-.62, .1, s))
            an, d, cz, tz = lerp(-26, -12, q), lerp(47, 43, q), lerp(3.4, 2.6, q), lerp(2.6, 5.4, q ** 2)
        else:
            q = 1 - math.exp(-s / .42)
            q1 = float(smooth(-.62, .1, min(s, .1)))
            an, d, cz, tz = lerp(-12, 11, q), lerp(43, 54, q), lerp(2.6, 5.2, q), lerp(5.4, 8.2, q)
        k = .34 * math.exp(-max(0, s) / .085) * (s >= 0)
        a = math.radians(an)
        key_cam(cam, f, (math.sin(a) * d + k * math.sin(f * 2.4), -math.cos(a) * d, cz + k * math.cos(f * 2.9)), (0, 0, tz),
                focus=(0, -3.6 - 2.5 * (s < 0) * float(smooth(-.02, -.3, s)) if s < 0 else -3.6, 4), roll=k * .035 * math.sin(f * 1.7))
    gx = LO[0] + np.arange(NX) * H_V

    def upd(f):
        t = tau(f)
        dt = max((tau(f + .5) - tau(f - .5)) * FPS, 1e-4)
        # Schwappen im Flaschenhals
        v = v0.copy()
        w = np.exp(-((v[:, 2] - H_LIQ) / .8) ** 2) * (v[:, 2] > 14)
        s = max(0, (f - HIT) / FPS)
        am = .30 * math.exp(-s * 1.6) * math.sin(s * 9) if s else 0
        v[:, 2] += w * am * v[:, 0] / 1.7
        rr = r_in(np.clip(v[:, 2], .56, 20)) + .018
        rad = np.hypot(v[:, 0], v[:, 1])
        side = (w > 0) & (rad > .75 * rr)
        k = np.where(side, rr / np.maximum(rad, 1e-6) * np.minimum(1, rad / rr + .1).clip(0, 1), 1)
        v[:, 0] *= np.minimum(k, 1.2); v[:, 1] *= np.minimum(k, 1.2)
        milk.data.vertices.foreach_set('co', v.ravel()); milk.data.update()
        show = t > 0
        film.hide_render = dr.hide_render = not show
        if not show:
            return
        ps = [c.particles(t) for c in CR]
        P, R, V, C = (np.concatenate([p[i] for p in ps]) for i in range(4))
        # Film reißt auf: dünne Stellen verschwinden mit der Zeit
        an = np.arctan2(P[:, 1], P[:, 0])
        rq = np.hypot(P[:, 0], P[:, 1])
        hole = fbm(np.c_[np.cos(an) * 3.4, np.sin(an) * 3.4, P[:, 2] * .55 - rq * .25], 1.25, 4, 2.)
        life = float(smooth(.004, .060, t))
        R = R * np.clip(1.12 - life * (.62 + 2.6 * hole), 0, 1.35)
        ok = (R > .035) & (np.abs(P[:, 0]) < DOM - .5) & (np.abs(P[:, 1]) < DOM - .5) & (P[:, 2] > -.05)
        P, R, V = P[ok], R[ok], V[ok]
        film.hide_render = len(P) < 50
        if len(P) >= 50:
            fld = splat(P, R, LO, H_V, NX, NX, NZ, 2.0) * .6
            fld[:, :, 0] = 0; fld[0] = fld[-1] = 0; fld[:, 0] = fld[:, -1] = 0
            film.hide_render = bool(fld.max() < .6)
            if fld.max() >= .6:
                vv, fc = surface(fld, LO, H_V, .5, .9)
                av, _ = transfer(vv, P, V, k=4)
                swap_mesh(film, vv, fc, wm, vel=av * dt)
        ds = [c.droplets(t) for c in CR]
        P, R, V, C = (np.concatenate([p[i] for p in ds]) for i in range(4))
        ok = np.hypot(P[:, 0], P[:, 1]) > np.where(P[:, 2] < 20, r_out(np.clip(P[:, 2], 0, 20)) + .15, 0)
        P, R, V = P[ok], R[ok] * .85, V[ok]
        dr.hide_render = not len(P)
        if len(P):
            vv, fc, ve = drops(P, R, V, t, sub=2)
            swap_mesh(dr, vv, fc, wm, vel=ve * dt)
    return upd
