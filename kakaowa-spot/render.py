import argparse, importlib, time, os, sys
from common import *
ap = argparse.ArgumentParser()
ap.add_argument('shot'); ap.add_argument('--frames', default='0'); ap.add_argument('--scale', type=float, default=.35)
ap.add_argument('--spp', type=int, default=48); ap.add_argument('--out', default='out'); ap.add_argument('--noblur', action='store_true')
ap.add_argument('--threads', type=int, default=0)
a = ap.parse_args()
sc = new_scene(a.scale, a.spp, not a.noblur)
if a.threads:
    sc.render.threads_mode = 'FIXED'; sc.render.threads = a.threads
m = importlib.import_module(a.shot)
upd = m.setup()
if ':' in a.frames:
    p = [int(x) for x in a.frames.split(':')]
    fr = range(p[0], p[1], p[2] if len(p) > 2 else 1)
else:
    fr = [int(x) for x in a.frames.split(',')]
os.makedirs(a.out, exist_ok=True)
for f in fr:
    p = os.path.abspath(f'{a.out}/{a.shot}_{f:04d}.png')
    if os.path.exists(p) and os.environ.get('RESUME'):
        continue
    t = time.time(); upd(f); t1 = time.time(); render(p, f)
    print(f'## {a.shot} {f} geo {t1-t:.1f}s render {time.time()-t1:.1f}s', flush=True)
