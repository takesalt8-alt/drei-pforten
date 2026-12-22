// Der Fahrgast: nasser Mantel, zu lange Arme, ein Arm hält sich an einer Schlaufe fest, die es nicht gibt.
import * as T from '../vendor/three.module.min.js';
import { patch } from './light.js';
import { rng, clamp, smooth, lerp } from './util.js';
let M = null;
export function initFigure(tx) {
  const mk = (t, c, r, m = 0) => patch(new T.MeshStandardMaterial({ ...(t ? tx[t] : {}), color: c, roughness: r, metalness: m, vertexColors: true, side: t === 'cloth' ? 2 : 0 }), { grime: 0 });
  M = { coat: mk('cloth', 0x101314, .85), pants: mk('cloth', 0x17181a, .6), skin: mk('skin', 0xd9ddd2, .75), hair: mk(null, 0x070707, .28), black: new T.MeshBasicMaterial({ color: 0x020101 }), tooth: mk(null, 0xa39a78, .35), eye: new T.MeshBasicMaterial({ color: 0xcfe4da }) };
}
const white = g => { const n = g.attributes.position.count; g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };
const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(white(g), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const grp = (p, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
function loft(rings, seg, fold, seed) { // rings: [y, rx, rz, versatz z]
  const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6], p = [], u = [], ix = [];
  rings.forEach(([y, a, b, oz = 0], i) => { const k = i / (rings.length - 1); for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, f = 1 + fold * k * (Math.sin(t * 7 + ph[0] + k * 1.5) * .6 + Math.sin(t * 13 + ph[1]) * .3 + Math.sin(t * 3 + ph[2]) * .5); const hem = i === rings.length - 1 ? (Math.sin(t * 9 + ph[1]) + Math.sin(t * 17 + ph[0])) * .035 * (fold > 0 ? 1 : 0) : 0; p.push(Math.sin(t) * a * f, y + hem, Math.cos(t) * b * f + oz); u.push(j / seg * 3, y * 1.6); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const limb = (r0, r1, l, s = 9) => { const g = new T.CylinderGeometry(r0, r1, l, s, 3); g.translate(0, -l / 2, 0); return g; };
function headGeo() { // Kugel, zu einem eingefallenen Schädel verformt; zweite Form: Maul offen
  const g = new T.SphereGeometry(1, 64, 52), p = g.attributes.position, n = p.count, open = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new T.Vector3(); const gs = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); const x = v.x, y = v.y, z = v.z, f = smooth(.0, .5, z); let X = x * .098, Y = y * .152, Z = z * .118;
    const jaw = smooth(.1, -.9, y); X *= 1 - jaw * .38; Z *= 1 - jaw * .12; if (y > .2) { X *= 1 + .06 * (y - .2); Z *= 1.02; }
    const ax = Math.abs(x); const eye = gs(ax, y, .4, .1, .2, .17) * f, brow = gs(ax, y, .36, .32, .32, .09) * f, chk = gs(ax, y, .56, -.2, .2, .14) * f, hol = gs(ax, y, .5, -.5, .22, .22) * f, nose = gs(x, y, 0, -.12, .1, .17) * f, nb = gs(x, y, 0, .06, .09, .2) * f, nos = gs(ax, y, .075, -.25, .05, .05) * f, mo = gs(x, y, 0, -.52, .3, .07) * f, lip = gs(x, y, 0, -.46, .3, .06) * f + gs(x, y, 0, -.6, .26, .06) * f, chin = gs(x, y, 0, -.86, .24, .14) * f;
    Z += -eye * .034 + brow * .012 + chk * .012 - hol * .017 + nose * .024 + nb * .008 - mo * .014 + lip * .004 + chin * .008; X += Math.sign(x) * (chk * .007 - hol * .012);
    const dark = 1 - clamp(eye * 1.25) * .93 - clamp(mo * 1.1) * .8 - nos * .8 - hol * .22, bl = clamp(eye + mo * .5); col[i * 3] = clamp(dark) + bl * .015; col[i * 3 + 1] = clamp(dark - lip * .1); col[i * 3 + 2] = clamp(dark - lip * .06);
    p.setXYZ(i, X, Y, Z);
    const low = smooth(-.46, -.6, y), od = low * .085 * (.4 + .6 * f), hollow = gs(x, y, 0, -.56, .3, .12) * f; open[i * 3] = -X * low * .16; open[i * 3 + 1] = -od + hollow * .03; open[i * 3 + 2] = -hollow * .085 - low * .012 + eye * -.006;
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.morphAttributes.position = [new T.BufferAttribute(open, 3)]; g.morphTargetsRelative = true; g.computeVertexNormals(); return g;
}
export function makeFigure({ seed = 1, sit = false, coat, hair = 1 } = {}) {
  const r = rng(seed * 91 + 7), root = new T.Group(), F = { root, sit }, cm = coat ? M.coat.clone() : M.coat; if (coat) { patch(cm, { grime: 0 }); cm.color.set(coat); }
  F.hip = grp(root, 0, 1.12, 0); F.legs = [];
  for (const s of [-1, 1]) { const a = grp(F.hip, s * .1, 0, 0); add(a, limb(.085, .06, .56), M.pants); const b = grp(a, 0, -.54, 0); add(b, limb(.06, .04, .52), M.pants); const ft = new T.SphereGeometry(.05, 10, 8); ft.scale(.85, .6, 2.1); add(b, ft, M.skin, 0, -.53, .06); F.legs.push([a, b]); }
  F.skirt = grp(F.hip, 0, .06, 0); add(F.skirt, sit ? loft([[.02, .2, .15], [-.1, .23, .2, .03], [-.18, .24, .2, .05]], 40, .05, seed) : loft([[.02, .19, .135], [-.15, .215, .16], [-.38, .245, .185], [-.6, .27, .21], [-.8, .29, .235]], 56, .13, seed), cm);
  F.spine = grp(F.hip, 0, .05, 0);
  add(F.spine, loft([[.93, .055, .055, -.01], [.89, .12, .085, -.015], [.84, .215, .115, -.02], [.76, .245, .135, -.02], [.6, .225, .15], [.35, .195, .14], [.12, .185, .13], [0, .192, .137]], 48, .035, seed + 3), cm);
  { const col = loft([[1.0, .1, .1, -.02], [.95, .092, .085, -.012], [.89, .11, .08, -.01]], 28, .04, seed + 5); add(F.spine, col, cm); }
  F.neck = grp(F.spine, 0, .9, 0); add(F.neck, limb(.04, .05, .24, 12), M.skin, 0, .2, 0);
  F.head = grp(F.neck, 0, .3, .02); const hm = new T.Mesh(headGeo(), M.skin); hm.castShadow = hm.receiveShadow = true; F.head.add(hm); F.face = hm; hm.morphTargetInfluences = [0];
  { const mouth = add(F.head, new T.SphereGeometry(.04, 14, 10), M.black, 0, -.105, .03); mouth.scale.set(.8, .1, .6); F.mouth = mouth; F.teeth = grp(F.head, 0, -.075, .076); for (let i = 0; i < 9; i++) { const q = (i - 4) / 4.5, h = .009 + r() * .006, t = add(F.teeth, new T.CylinderGeometry(.0042, .0032, h, 6), M.tooth, q * .031, -h / 2, -q * q * .02); t.rotation.z = (r() - .5) * .35; if (r() < .12) t.visible = false; } F.teeth.visible = false; }
  F.eyes = []; for (const s of [-1, 1]) { const e = add(F.head, new T.SphereGeometry(.0038, 8, 6), M.eye, s * .038, .016, .0755); e.castShadow = false; F.eyes.push(e); }
  if (hair) { const cap = new T.SphereGeometry(1, 28, 16, 0, 6.3, 0, 1.5); cap.scale(.102, .157, .122); cap.translate(0, .004, -.008); const cp = cap.attributes.position; for (let i = 0; i < cp.count; i++) { const z = cp.getZ(i), y = cp.getY(i); if (z > .05 && y < .1) cp.setZ(i, z * .72); } cap.computeVertexNormals(); add(F.head, cap, M.hair); for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2 + r() * .1, fr = Math.cos(a) > .35, l = fr ? .05 + r() * .13 : .13 + r() * .16; if (fr && r() < .35) continue; const g = new T.CylinderGeometry(.006 + r() * .006, .0015, l, 4, 1); g.translate(0, -l / 2, 0); const s = add(F.head, g, M.hair, Math.sin(a) * .094, .062 + r() * .04, Math.cos(a) * .108 - .004); s.rotation.set(-Math.cos(a) * .1, 0, Math.sin(a) * .1 + (r() - .5) * .16); } }
  F.arms = []; for (const s of [-1, 1]) {
    const a = grp(F.spine, s * .235, .8, -.02); add(a, limb(.068, .058, .46, 12), cm); const sh = new T.SphereGeometry(.072, 12, 10); add(a, sh, cm); const b = grp(a, 0, -.44, 0); const slv = limb(.058, .064, .4, 14); add(b, slv, cm); add(b, limb(.026, .021, .52, 8), M.skin); const h = grp(b, 0, -.53, 0); const pm = new T.SphereGeometry(.04, 10, 8); pm.scale(.5, 1.25, 1); add(h, pm, M.skin, 0, -.03, 0); const fs = [];
    for (let i = 0; i < 5; i++) { const th = i === 4, k = grp(h, 0, th ? -.01 : -.07, th ? .036 : (i - 1.5) * .019); const l1 = th ? .05 : .075 - Math.abs(i - 1.4) * .006; add(k, limb(.0085, .007, l1, 6), M.skin); const q = grp(k, 0, -l1, 0); add(q, limb(.007, .0025, l1 * 1.05, 6), M.skin); if (th) k.rotation.x = -.7; fs.push([k, q]); }
    F.arms.push({ a, b, h, fs, s });
  }
  F.pose = { strap: 0, reach: 0, phase: r() * 6, walk: 0, mouth: 0, twist: 0 }; if (sit) pose(F, 0); return F;
}
// gemischte Haltung: gehen, Schlaufe halten, greifen
export function pose(F, t) {
  const P = F.pose, w = P.walk, ph = P.phase, R = P.reach, S = P.strap * (1 - R);
  if (F.sit) { F.hip.position.set(0, .56, 0); for (const [a, b] of F.legs) { a.rotation.x = -1.5; b.rotation.x = 1.5; } F.spine.rotation.x = .08; F.neck.rotation.x = P.look ? -.05 : .55; F.arms.forEach(q => { q.a.rotation.set(-.35, 0, q.s * .06); q.b.rotation.set(-.75, 0, -q.s * .15); }); F.head.rotation.z = P.twist; F.face.morphTargetInfluences[0] = P.mouth; F.eyes.forEach(e => e.visible = !!P.look); return; }
  F.hip.position.y = 1.12 - Math.abs(Math.sin(ph)) * .035 * w - R * .05; F.hip.rotation.z = Math.sin(ph) * .05 * w; F.hip.rotation.y = Math.sin(ph) * .1 * w;
  F.legs.forEach(([a, b], i) => { const k = ph + i * Math.PI; a.rotation.x = Math.sin(k) * .5 * w; b.rotation.x = Math.max(0, Math.sin(k - 1.1)) * .8 * w; }); F.skirt.rotation.x = Math.sin(ph * 2) * .03 * w - R * .08 * w; F.skirt.rotation.z = Math.sin(ph) * .04 * w;
  F.spine.rotation.set(.1 + R * .3 + Math.sin(t * .9) * .012, Math.sin(ph) * -.1 * w, Math.sin(t * .5) * .02 + S * .07); F.neck.rotation.set(.12 - R * .32, 0, Math.sin(t * .37) * .05 + P.twist * .5); F.head.rotation.set(-.12 + Math.sin(t * .7) * .02, Math.sin(t * .23) * .08 * (1 - R), .16 * (1 - R) + P.twist * .5);
  F.arms.forEach((q, i) => { const sw = Math.sin(ph + (i ? 0 : Math.PI)) * .28 * w * (1 - R), up = i ? S : 0; q.a.rotation.set(lerp(lerp(sw, -2.95, up), -1.42 + Math.sin(t * 9 + i) * .05, R), 0, lerp(q.s * .07, q.s * .1, up) - q.s * R * .12); q.b.rotation.set(lerp(lerp(-.16, -.12, up), -.18 + Math.sin(t * 7 + i * 2) * .06, R), 0, 0); q.h.rotation.x = lerp(0, -.35, R); q.fs.forEach(([a, b], j) => { const c = j === 4 ? .1 : lerp(.25, 1.25, up) * (1 - R) + R * .22; const s = q.s; a.rotation.z = -s * c * .9 * (j === 4 ? .3 : 1); b.rotation.z = -s * (c * .9 + R * .35 + .05); if (j < 4) a.rotation.x = (j - 1.5) * (.05 + R * .16); }); });
  F.face.morphTargetInfluences[0] = P.mouth; F.mouth.scale.set(.8 + P.mouth * .1, .1 + P.mouth * 1.15, .6 + P.mouth * .5); F.mouth.position.set(0, -.082 - P.mouth * .045, .03 + P.mouth * .008); F.teeth.visible = P.mouth > .25;
}
