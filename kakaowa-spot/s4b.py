"""10.5-12 s: Makro im Gegenlicht, ein Tropfen läuft vom klaren Flaschenhals über die Milchlinie."""
from stage import *
from runner import *

N_FRAMES = 90


def setup():
    root, parts = bottle(drops=2300)
    root.rotation_euler = (0, 0, -math.pi / 2)
    area('softbox', (-26, -12, 22), (0, 0, 15), (18, 40), 26000, KEY)
    area('gegenlicht', (22, 26, 24), (0, 0, 15), (14, 34), 34000, WARM)
    area('kante', (-20, 26, 18), (0, 0, 15), (6, 30), 12000, (1, .78, .55))
    area('front', (22, -26, 14), (0, 0, 15), (6, 34), 6000, (1, .84, .68))
    # Lichthof direkt hinter dem Hals: die Tropfen brechen Hell und Dunkel
    backdrop(glow=(4, 17), y=38, strength=3.2, size=120, r=.26, col=(.085, .034, .014))
    rs = [Runner(-.10, 17.75, 15.05, r=.30, seed=4, dur=1.6, start=.12), Runner(.62, 17.2, 15.6, r=.17, seed=9, dur=1.7, start=.6)]
    ds = DropSet(parts['tropfen'], rs)
    cam = camera(lens=100, fstop=.050)
    for f in range(-1, N_FRAMES + 2):
        t = max(0, f / FPS)
        e = float(smooth(-.5, 1.9, t))
        z = rs[0].at(min(t + .10, 1.6))[0]
        zl = .70 * z + .30 * lerp(16.8, 15.2, e)          # Kamera folgt träge
        a = math.radians(lerp(-24, 16, e))
        d = lerp(23, 17, e)
        zn = rs[0].at(t)[0]
        A = float(rs[0].ang(zn)[0])
        R = float(r_out(zn)) + .1
        key_cam(cam, f, (math.sin(a) * d, -math.cos(a) * d, zl + lerp(1.6, -1.6, e)), (.10, 0, zl - .1),
                focus=(math.sin(A) * R, -math.cos(A) * R, zn), roll=math.radians(lerp(5, -3, e)))
    return lambda f: ds.update(max(0, f / FPS))
