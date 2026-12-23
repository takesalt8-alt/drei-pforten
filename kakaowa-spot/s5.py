"""12-15 s: Heldenaufnahme. Ruhige Fahrt, Lichtkante wandert über das Glas, zwei Tropfen laufen."""
from stage import *
from runner import *

N_FRAMES = 180


def setup():
    root, parts = bottle(drops=1700)
    root.rotation_euler = (0, 0, -math.pi / 2)
    stone()
    key, rim, edge, front = lights()
    backdrop(glow=(0, 14), y=70, strength=1.15)
    ds = DropSet(parts['tropfen'], [Runner(.42, 14.6, 10.5, r=.16, seed=6, dur=3.1, start=.2), Runner(-.55, 13.2, 10.6, r=.13, seed=13, dur=3.1, start=1.2)])
    cam = camera(lens=85, fstop=.15)
    for f in range(-1, N_FRAMES + 2):
        t = min(f / N_FRAMES, 1.0)
        e = 1 - (1 - t) ** 2.4
        a = math.radians(lerp(-17, 4, e))
        d = lerp(82, 71, e)
        key_cam(cam, f, (math.sin(a) * d, -math.cos(a) * d, lerp(5.0, 10.5, e)), (0, 0, lerp(11.2, 12.4, e)), focus=(0, -3.65, 8))
        # Licht atmet: Softbox und Gegenlicht wandern langsam
        q = float(smooth(-.2, 1.1, t))
        for o, p in ((key, (lerp(-37, -30, q), lerp(-8, -20, q), 24)), (rim, (lerp(20, 28, q), lerp(34, 27, q), 26))):
            o.location = p
            o.rotation_euler = (Vector((0, 0, 9)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
            o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    return lambda f: ds.update(max(0, f / FPS))
