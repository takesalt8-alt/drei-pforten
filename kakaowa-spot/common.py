"""Gemeinsame Bausteine: Szene, Materialien, Flasche, Licht. Einheit: 1 = 1 cm."""
import bpy, os, sys, math
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.environ.get("KAKAOWA_CACHE", os.path.join(HERE, "cache"))
os.makedirs(CACHE, exist_ok=True)
FPS = 60
SSS = os.environ.get('KAKAOWA_SSS', 'BURLEY')


# ---------------------------------------------------------------- Mathe
def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


# ---------------------------------------------------------------- Szene
def new_scene(scale=1.0, spp=48, blur=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.resolution_percentage = int(round(100 * scale))
    sc.render.fps = FPS
    c = sc.cycles
    c.device = 'CPU'
    c.samples = spp
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.03
    c.adaptive_min_samples = 12
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.denoising_prefilter = 'FAST'
    c.max_bounces = 12
    c.diffuse_bounces = 2
    c.glossy_bounces = 4
    c.transmission_bounces = 10
    c.transparent_max_bounces = 16
    c.caustics_refractive = False
    c.caustics_reflective = False
    c.blur_glossy = 0.6
    c.sample_clamp_indirect = 6
    c.sample_clamp_direct = 0
    c.sampling_pattern = 'BLUE_NOISE'
    c.use_animated_seed = True
    sc.render.use_persistent_data = True
    sc.render.use_motion_blur = blur
    sc.render.motion_blur_shutter = 0.5
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '16'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.006, 0.0035, 1)
    return sc


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh_np(name, v, f, mat=None, vel=None, smooth_shade=True, uv=None, attrs=None):
    """Mesh aus numpy (Dreiecke oder Quads); vel = Geschwindigkeit in Einheiten/s."""
    v = np.asarray(v, np.float32)
    f = np.asarray(f, np.int32)
    me = bpy.data.meshes.new(name)
    n = f.shape[1]
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', v.ravel())
    me.loops.add(f.size)
    me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set('loop_start', np.arange(0, f.size, n, dtype=np.int32))
    if uv is not None:
        l = me.uv_layers.new(name='UVMap')
        l.data.foreach_set('uv', np.asarray(uv, np.float32)[f.ravel()].ravel())
    me.update(calc_edges=True)
    me.shade_smooth() if smooth_shade else me.shade_flat()
    if vel is not None:
        a = me.attributes.new('velocity', 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', np.asarray(vel, np.float32).ravel())
    for k, val in (attrs or {}).items():
        a = me.attributes.new(k, 'FLOAT', 'POINT')
        a.data.foreach_set('value', np.asarray(val, np.float32).ravel())
    if mat:
        me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def swap_mesh(ob, v, f, mat, **kw):
    """Ersetzt die Geometrie eines Objekts (für Flüssigkeiten pro Bild)."""
    tmp = mesh_np('tmp', v, f, mat, **kw)
    old, me = ob.data, tmp.data
    bpy.data.objects.remove(tmp)
    ob.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)


# ---------------------------------------------------------------- Shader
class N:
    """Kleiner Helfer für Shader-Nodes."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name)
        s.m.use_nodes = True
        s.t = s.m.node_tree
        s.t.nodes.clear()
        s.out = s.t.nodes.new('ShaderNodeOutputMaterial')

    def __call__(s, typ, inp=None, **props):
        n = s.t.nodes.new('ShaderNode' + typ)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inp or {}).items():
            s.set(n, k, v)
        return n

    def set(s, n, k, v):
        i = n.inputs[k]
        if isinstance(v, bpy.types.Node):
            v = v.outputs[0]
        if isinstance(v, bpy.types.NodeSocket):
            s.t.links.new(v, i)
        else:
            i.default_value = v

    def math(s, op, a, b=0.0, c=0.0):
        n = s('Math', operation=op)
        for i, v in enumerate((a, b, c)):
            s.set(n, i, v)
        return n

    def ramp(s, fac, stops, interp='LINEAR'):
        n = s('ValToRGB', {0: fac})
        r = n.color_ramp
        r.interpolation = interp
        while len(r.elements) < len(stops):
            r.elements.new(0.5)
        for e, (p, c) in zip(r.elements, stops):
            e.position = p
            e.color = c if len(c) == 4 else tuple(c) + (1,)
        return n

    def surf(s, n):
        s.t.links.new(n.outputs[0], s.out.inputs[0])
        return s.m


MILK = (0.90, 0.875, 0.825, 1)
CHOCMILK = (0.225, 0.112, 0.060, 1)
CHOC = (0.030, 0.0115, 0.0055, 1)


def mat_milk(cocoa_attr=False, name='milch'):
    """Dickflüssige Milch: Streuung im Volumen (Random Walk), weicher Glanz."""
    n = N(name)
    col = MILK
    if cocoa_attr:
        a = n('Attribute', attribute_name='cocoa')
        col = n.ramp(a.outputs['Fac'], [(0, MILK), (.16, (.66, .49, .36)), (.45, CHOCMILK), (1, (.085, .032, .014))])
    p = n('BsdfPrincipled', {'Base Color': col, 'Roughness': .16, 'IOR': 1.36,
                             'Subsurface Weight': 1.0, 'Subsurface Radius': (1.0, .72, .46), 'Subsurface Scale': .42,
                             'Coat Weight': .25, 'Coat Roughness': .06, 'Coat IOR': 1.33})
    p.subsurface_method = SSS
    return n.surf(p)


def mat_chocmilk(name='schokomilch', streak=0.0, scale=.35):
    n = N(name)
    col = CHOCMILK
    if streak:
        tc = n('TexCoord')
        w = n('TexNoise', {'Vector': tc.outputs['Object'], 'Scale': .55, 'Detail': 4, 'Distortion': 2.2})
        col = n.ramp(w.outputs['Fac'], [(.3, (.22, .092, .040)), (.5, CHOCMILK), (.72, (.52, .30, .17))])
    p = n('BsdfPrincipled', {'Base Color': col, 'Roughness': .15, 'IOR': 1.36,
                             'Subsurface Weight': 1.0, 'Subsurface Radius': (1.0, .5, .26), 'Subsurface Scale': scale,
                             'Coat Weight': .25, 'Coat Roughness': .05, 'Coat IOR': 1.33})
    p.subsurface_method = SSS
    return n.surf(p)


def shadowless(n, bsdf, tint=(.93, .93, .93, 1)):
    """Glas/Wasser lässt Schattenstrahlen durch -> rauscharmes Licht hinter Glas."""
    lp = n('LightPath')
    tr = n('BsdfTransparent', {'Color': tint})
    fac = n.math('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray'])
    return n('MixShader', {0: fac, 1: bsdf, 2: tr})


def mat_water(name='wasser'):
    n = N(name)
    g = n('BsdfGlass', {'Color': (1, 1, 1, 1), 'Roughness': 0.0, 'IOR': 1.333})
    return n.surf(shadowless(n, g, (.96, .96, .96, 1)))


def mat_choc(name='schokolade', broken=False):
    """Dunkle Schokolade: matter Seidenglanz außen, körnig an der Bruchkante."""
    n = N(name)
    tc = n('TexCoord').outputs['Object']
    fine = n('TexNoise', {'Vector': tc, 'Scale': 9 if not broken else 14, 'Detail': 8, 'Roughness': .65})
    big = n('TexNoise', {'Vector': tc, 'Scale': 1.3, 'Detail': 4})
    if broken:
        col = n.ramp(fine.outputs['Fac'], [(.3, (.022, .0085, .004)), (.7, (.062, .026, .0125))])
        bump = n('Bump', {'Strength': .55, 'Distance': .05, 'Height': fine.outputs['Fac']})
        p = n('BsdfPrincipled', {'Base Color': col, 'Roughness': .52, 'IOR': 1.5, 'Normal': bump,
                                 'Specular IOR Level': .42})
    else:
        scr = n('TexNoise', {'Vector': n('Mapping', {'Vector': tc, 'Scale': (3, 40, 40), 'Rotation': (0, 0, .35)}),
                             'Scale': 1.0, 'Detail': 3})
        rough = n('MapRange', {'Value': big.outputs['Fac'], 'From Min': .3, 'From Max': .7, 'To Min': .27, 'To Max': .42})
        h = n.math('ADD', fine.outputs['Fac'], n.math('MULTIPLY', scr.outputs['Fac'], .35))
        bump = n('Bump', {'Strength': .10, 'Distance': .03, 'Height': h})
        p = n('BsdfPrincipled', {'Base Color': CHOC, 'Roughness': rough, 'IOR': 1.47, 'Normal': bump})
    return n.surf(p)


# ---------------------------------------------------------------- Flasche
H_LIQ = 15.9          # Füllhöhe
# Außenprofil (r, z): Milchflasche mit weichem Schulterschwung
_PROF = [(2.95, 0.0), (3.35, .10), (3.58, .42), (3.65, 1.0), (3.65, 3.0), (3.65, 6.0), (3.65, 9.0), (3.64, 11.0),
         (3.52, 12.1), (3.18, 13.2), (2.68, 14.3), (2.20, 15.4), (1.86, 16.6), (1.70, 17.6), (1.66, 18.3),
         (1.70, 18.7), (1.92, 18.9), (1.98, 19.15), (1.96, 19.75), (1.84, 19.95), (1.62, 20.0)]


def _spline(pts, n):
    from scipy.interpolate import PchipInterpolator
    p = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    t = np.linspace(0, s[-1], n)
    return np.c_[PchipInterpolator(s, p[:, 0])(t), PchipInterpolator(s, p[:, 1])(t)]


PROF = _spline(_PROF, 220)


def r_out(z):
    """Außenradius der Flasche in Höhe z."""
    m = PROF[:, 1]
    return np.interp(z, np.maximum.accumulate(m), PROF[:, 0])


def r_in(z):
    wall = .26 + .10 * smooth(14, 17, z)
    r = r_out(z) - wall
    zz = np.asarray(z, float)
    floor = .55
    q = np.clip((zz - floor) / .7, 0, 1)
    return r * np.sqrt(np.clip(1 - (1 - q) ** 2.4, 0, 1)) ** .9


def lathe(prof, seg=192, uv=False):
    prof = np.asarray(prof, float)
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    v = np.stack([np.outer(prof[:, 0], np.cos(a)), np.outer(prof[:, 0], np.sin(a)),
                  np.repeat(prof[:, 1:2], seg, 1)], -1).reshape(-1, 3)
    i = np.arange(len(prof) - 1)[:, None] * seg
    j = np.arange(seg)
    k = (j + 1) % seg
    f = np.stack([i + j, i + k, i + k + seg, i + j + seg], -1).reshape(-1, 4)
    return v, f


def glass_profile():
    zi = np.linspace(20.0, .56, 160)
    ri = r_in(zi)
    inner = np.c_[ri, zi]
    bot = np.array([(.001, .56)])
    under = np.array([(.001, .34), (1.4, .30), (2.4, .12), (2.75, .02)])   # hochgezogener Boden
    return np.r_[under, PROF, inner, bot]


def liquid_profile(h=H_LIQ, grow=.018, n=140):
    z = np.linspace(.545, h, n)
    r = r_in(z) + grow
    r[0] = .001
    men = np.array([(r[-1] - .10, h - .10), (r[-1] - .32, h - .145), (.001, h - .15)])  # Meniskus
    return np.r_[np.c_[r, z], men]


def glass_tex(size=4096, seed=3):
    """Kondenswasser als Höhenkarte (zylindrisch abgewickelt) + Beschlag-Maske."""
    p1, p2 = os.path.join(CACHE, 'kond_h.png'), os.path.join(CACHE, 'kond_m.png')
    if os.path.exists(p1) and os.path.exists(p2):
        return p1, p2
    import cv2
    rng = np.random.default_rng(seed)
    W, H = size, int(size * 20 / (2 * math.pi * 3.65))
    px = W / (2 * math.pi * 3.65)                       # Pixel pro cm
    h = np.zeros((H, W), np.float32)
    dens = cv2.resize(rng.random((9, 9)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
    for r_cm, cnt in ((.013, 16000), (.022, 15000), (.036, 9000), (.055, 4200)):
        n = cnt
        x, y = rng.random(n) * W, rng.random(n) * H
        rr = r_cm * px * rng.lognormal(0, .28, n)
        for xi, yi, ri in zip(x, y, rr):
            if dens[int(yi), int(xi)] < rng.random() * .75:
                continue
            R = int(ri * 1.5) + 2
            x0, x1, y0, y1 = int(xi) - R, int(xi) + R + 1, int(yi) - R, int(yi) + R + 1
            if x0 < 0 or y0 < 0 or x1 > W or y1 > H:
                continue
            gy, gx = np.mgrid[y0:y1, x0:x1]
            a = np.arctan2(gy - yi, gx - xi)
            d = np.hypot(gx - xi, (gy - yi) * rng.uniform(.82, 1.0)) / (ri * (1 + .10 * np.sin(2 * a + xi) + .06 * np.sin(3 * a + yi)))
            b = np.sqrt(np.clip(1 - d * d, 0, 1)) * ri
            t = h[y0:y1, x0:x1]
            np.maximum(t, b, out=t)
    cv2.imwrite(p1, np.clip(h / (0.075 * px) * 65535, 0, 65535).astype(np.uint16))
    m = np.clip(dens, 0, 1)
    m[h > 0] = 0
    cv2.imwrite(p2, (m * 255).astype(np.uint8))
    return p1, p2


def mat_glass(name='glas', kond=True, reveal=False):
    n = N(name)
    inp = {'Color': (.985, .995, .985, 1), 'Roughness': 0.0, 'IOR': 1.5}
    if kond:
        geo = n('TexCoord').outputs['Object']
        s = n('SeparateXYZ', {0: geo})
        ang = n.math('ADD', n.math('DIVIDE', n.math('ARCTAN2', s.outputs[1], s.outputs[0]), 2 * math.pi), .5)
        v = n.math('DIVIDE', s.outputs[2], 20.0)
        uv = n('CombineXYZ', {0: ang, 1: v})
        ph, pm = glass_tex()
        ih, im = bpy.data.images.load(ph), bpy.data.images.load(pm)
        for i in (ih, im):
            i.colorspace_settings.name = 'Non-Color'
        th = n('TexImage', {0: uv}, image=ih, interpolation='Cubic')
        tm = n('TexImage', {0: uv}, image=im)
        # nur außen (Radius > innen) und nicht unter Kappe
        r = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', s.outputs[0], s.outputs[0]), n.math('MULTIPLY', s.outputs[1], s.outputs[1])))
        nz = n('NewGeometry')
        bump = n('Bump', {'Strength': 1.0, 'Distance': .040, 'Height': th.outputs[0]})
        inp['Normal'] = bump
        inp['Roughness'] = n.math('MULTIPLY', tm.outputs[0], .16)
    g = n('BsdfGlass', inp)
    sh = shadowless(n, g, (.90, .91, .89, 1))
    if reveal:
        sh = add_reveal(n, sh)
    return n.surf(sh)


def add_reveal(n, shader, soft=.02):
    """Blendet alles oberhalb einer schraubenförmigen Front aus (Objekt-Property 'front')."""
    s = n('SeparateXYZ', {0: n('TexCoord').outputs['Object']})
    ang = n.math('DIVIDE', n.math('ARCTAN2', s.outputs[1], s.outputs[0]), 2 * math.pi)
    fr = n('Attribute', attribute_type='OBJECT', attribute_name='front').outputs['Fac']
    tilt = n('Attribute', attribute_type='OBJECT', attribute_name='phase').outputs['Fac']
    wob = n('TexNoise', {'Vector': n('TexCoord').outputs['Object'], 'Scale': .8, 'Detail': 2})
    a = n.math('FRACT', n.math('SUBTRACT', ang, tilt))
    edge = n.math('ADD', n.math('SUBTRACT', fr, n.math('MULTIPLY', a, 2.2)), n.math('MULTIPLY', wob.outputs['Fac'], .8))
    vis = n.math('LESS_THAN', s.outputs[2], edge)
    return n('MixShader', {0: vis, 1: n('BsdfTransparent'), 2: shader})


def label_png():
    p = os.path.join(CACHE, 'etikett.png')
    if not os.path.exists(p):
        import label
        label.make(p)
    return p


LAB_Z = (3.0, 10.2)
LAB_HALF = math.radians(78)


def mat_label(reveal=False):
    n = N('etikett')
    im = bpy.data.images.load(label_png())
    uv = n('UVMap')
    tx = n('TexImage', {0: uv}, image=im, interpolation='Cubic')
    fib = n('TexNoise', {'Vector': n('TexCoord').outputs['Object'], 'Scale': 22, 'Detail': 6, 'Roughness': .7})
    bump = n('Bump', {'Strength': .16, 'Distance': .02, 'Height': fib.outputs['Fac']})
    p = n('BsdfPrincipled', {'Base Color': tx.outputs[0], 'Roughness': .56, 'IOR': 1.45, 'Normal': bump,
                             'Specular IOR Level': .35, 'Sheen Weight': .05})
    return n.surf(add_reveal(n, p) if reveal else p)


def mat_cap():
    n = N('kappe')
    fib = n('TexNoise', {'Vector': n('TexCoord').outputs['Object'], 'Scale': 30, 'Detail': 3})
    bump = n('Bump', {'Strength': .05, 'Distance': .02, 'Height': fib.outputs['Fac']})
    p = n('BsdfPrincipled', {'Base Color': (.045, .018, .009, 1), 'Metallic': .55, 'Roughness': .34, 'Normal': bump,
                             'Coat Weight': .35, 'Coat Roughness': .18})
    return n.surf(p)


def drops_mesh(count=900, seed=5, rmin=.055, rmax=.20, avoid=None):
    """Größere Kondenstropfen als echte Geometrie: unregelmäßige, leicht hängende Kappen."""
    rng = np.random.default_rng(seed)
    nu, nv = 22, 8
    V, F, off = [], [], 0
    placed = []
    tries = 0
    while len(placed) < count and tries < count * 30:
        tries += 1
        z = rng.uniform(.6, 17.8)
        a = rng.uniform(-math.pi, math.pi)
        r = float(np.clip(rng.lognormal(math.log(rmin * 1.45), .38), rmin, rmax))
        on_label = LAB_Z[0] - .1 < z < LAB_Z[1] + .1 and abs(a) < LAB_HALF + .04
        if on_label and rng.random() > .10:
            continue
        R = float(r_out(z))
        p = np.array([a * R, z])
        if any((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < (r + q[2]) ** 2 * 1.05 for q in placed):
            continue
        placed.append((p[0], p[1], r))
        e = .05
        slope = (float(r_out(z + e)) - float(r_out(z - e))) / (2 * e)
        nrm = np.array([math.cos(a), math.sin(a), -slope])
        nrm /= np.linalg.norm(nrm)
        t1 = np.array([-math.sin(a), math.cos(a), 0])
        t2 = np.cross(nrm, t1)
        t2 *= np.sign(t2[2] + 1e-9)
        c = np.array([R * math.cos(a), R * math.sin(a), z]) + nrm * (.022 if on_label else .004)
        th = np.linspace(0, 2 * np.pi, nu, endpoint=False)
        ph = rng.uniform(0, 6.28, 3)
        out = 1 + .10 * np.sin(2 * th + ph[0]) + .06 * np.sin(3 * th + ph[1])
        rings = []
        for k in range(nv):
            q = k / (nv - 1) * math.pi / 2 * .97
            rad = r * math.cos(q) * out
            hgt = r * .62 * math.sin(q)
            sag = -.22 * r * math.sin(q) - r * .12 * max(0, r / rmax)
            y = np.sin(th) * rad
            y = np.where(y > 0, y * (1 + .25 * r / rmax), y) + sag
            rings.append(c + np.outer(np.cos(th) * rad, t1) + np.outer(y, t2) + nrm * (hgt - .004))
        rings.append((rings[-1].mean(0) + nrm * r * .004)[None])
        v = np.concatenate(rings)
        f = []
        for k in range(nv - 1):
            for j in range(nu):
                a0, b0 = k * nu + j, k * nu + (j + 1) % nu
                f += [(a0, b0, b0 + nu), (a0, b0 + nu, a0 + nu)]
        top = nv * nu
        f += [((nv - 1) * nu + j, (nv - 1) * nu + (j + 1) % nu, top) for j in range(nu)]
        V.append(v)
        F.append(np.array(f) + off)
        off += len(v)
    return np.concatenate(V), np.concatenate(F)


def bottle(reveal=False, drops=1100, cap=True, liquid=True, kond=True):
    """Baut die komplette Flasche; gibt Parent-Empty und Teile zurück."""
    root = link(bpy.data.objects.new('flasche', None))
    parts = {}
    v, f = lathe(glass_profile())
    parts['glas'] = mesh_np('glas', v, f, mat_glass(kond=kond, reveal=reveal))
    if liquid:
        v, f = lathe(liquid_profile())
        parts['milch'] = mesh_np('milch', v, f, mat_chocmilk('milch_flasche'))
    # Etikett: gewölbtes Papier mit leichter Dicke
    nu, nv = 160, 24
    a = np.linspace(-LAB_HALF, LAB_HALF, nu)
    z = np.linspace(*LAB_Z, nv)
    A, Z = np.meshgrid(a, z)
    e = np.minimum(1, np.minimum(np.abs(A - a[0]), np.abs(A - a[-1])) / .02)
    R = r_out(Z) + .004 + .014 * e
    v = np.stack([R * np.cos(A), R * np.sin(A), Z], -1).reshape(-1, 3)
    uv = np.stack([(A - a[0]) / (a[-1] - a[0]), (Z - z[0]) / (z[-1] - z[0])], -1).reshape(-1, 2)
    i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing='ij')
    q = (i * nu + j).ravel()
    parts['etikett'] = mesh_np('etikett', v, np.stack([q, q + 1, q + nu + 1, q + nu], -1), mat_label(reveal), uv=uv)
    if cap:
        pr = [(.001, 20.42), (1.75, 20.42), (1.98, 20.36), (2.08, 20.2), (2.10, 19.9), (2.10, 18.98), (2.16, 18.9), (2.16, 18.75), (2.05, 18.72)]
        v, f = lathe(_spline(pr, 90), 240)
        ang = np.arctan2(v[:, 1], v[:, 0])
        rib = smooth(19.0, 19.1, v[:, 2]) * (1 - smooth(20.0, 20.25, v[:, 2])) * (np.hypot(v[:, 0], v[:, 1]) > 2.0)
        k = 1 + .010 * np.sin(ang * 60) * rib
        v[:, 0] *= k
        v[:, 1] *= k
        parts['kappe'] = mesh_np('kappe', v, f[:, ::-1], mat_cap())
    if drops:
        v, f = drops_mesh(drops)
        parts['tropfen'] = mesh_np('tropfen', v, f, mat_water('kondenstropfen'))
    for o in parts.values():
        o.parent = root
    return root, parts


# ---------------------------------------------------------------- Licht & Kamera
def area(name, loc, target, size, power, color=(1, 1, 1), spread=math.pi, cam_visible=False):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y = size
    l.energy = power
    l.color = color
    l.spread = spread
    o = link(bpy.data.objects.new(name, l))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = cam_visible
    return o


WARM = (1.0, .62, .34)
KEY = (1.0, .955, .90)


def backdrop(glow=(0, 0), y=60, strength=1.0, size=220, col=(.060, .0225, .0095), r=.55):
    """Dunkler schokobrauner Hintergrund mit weichem Lichthof (kostet kein Licht-Sampling)."""
    n = N('hintergrund')
    tc = n('TexCoord').outputs['Object']
    s = n('SeparateXYZ', {0: tc})
    dx = n.math('MULTIPLY', n.math('SUBTRACT', s.outputs[0], glow[0]), 1.25)
    dz = n.math('SUBTRACT', s.outputs[1], glow[1])
    d = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', dx, dx), n.math('MULTIPLY', dz, dz)))
    g = n.math('EXPONENT', n.math('MULTIPLY', n.math('POWER', n.math('DIVIDE', d, size * r * .25), 2.0), -1.0))
    f = n.math('ADD', n.math('MULTIPLY', g, strength), .045)
    em = n('Emission', {'Color': tuple(col) + (1,), 'Strength': f})
    lp = n('LightPath')
    mat = n.surf(em)
    mat.cycles.emission_sampling = 'NONE'
    h = size / 2
    o = mesh_np('hintergrund', [(-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0)], [(0, 1, 2, 3)], mat)
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, y, 0)
    return o


def camera(lens=85, fstop=2.8, blades=0):
    c = bpy.data.cameras.new('cam')
    c.sensor_fit = 'VERTICAL'
    c.sensor_height = 36
    c.lens = lens
    c.dof.use_dof = True
    # 1 Einheit = 1 cm: Blende so skaliert, dass sie wie in echt wirkt
    c.dof.aperture_fstop = fstop
    c.clip_start, c.clip_end = .1, 1000
    o = link(bpy.data.objects.new('cam', c))
    bpy.context.scene.camera = o
    return o


def aim(cam, loc, target, focus=None, roll=0.0):
    loc, target = Vector(loc), Vector(target)
    q = (target - loc).to_track_quat('-Z', 'Y')
    cam.matrix_world = Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')
    if focus is None:
        focus = (target - loc).length
    elif not isinstance(focus, (int, float)):
        d = (target - loc).normalized()
        focus = (Vector(focus) - loc).dot(d)
    cam.data.dof.focus_distance = float(focus)


def key_cam(cam, frame, *a, **k):
    aim(cam, *a, **k)
    cam.rotation_mode = 'QUATERNION'
    loc, rot, _ = cam.matrix_world.decompose()
    prev = getattr(key_cam, 'prev', None)
    if prev is not None and prev.dot(rot) < 0:
        rot.negate()
    key_cam.prev = rot.copy()
    cam.location, cam.rotation_quaternion = loc, rot
    cam.keyframe_insert('location', frame=frame)
    cam.keyframe_insert('rotation_quaternion', frame=frame)
    cam.data.dof.keyframe_insert('focus_distance', frame=frame)


def render(path, frame=None):
    sc = bpy.context.scene
    if frame is not None:
        sc.frame_set(frame)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
