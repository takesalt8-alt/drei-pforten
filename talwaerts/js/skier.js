// Der Skifahrer: wenige Gelenke, Arme und Beine werden je Bild aus Hüfte, Händen und Füßen berechnet.
import * as T from '../vendor/three.module.min.js';
import { clamp, damp, lerp, smooth } from './util.js';
export const SUITS = [
  { id: 0, name: 'Plakatrot', need: 0, c: ['#d8342b', '#1c2c5c', '#fff3dc', '#f2b51d'] },
  { id: 1, name: 'Gletscher', need: 3, c: ['#2b8fd0', '#f4f6f8', '#1c2c5c', '#ff7a3c'] },
  { id: 2, name: 'Fichte', need: 6, c: ['#1f7a5c', '#2a2f3c', '#f2b51d', '#f4e9d2'] },
  { id: 3, name: 'Honigtopf', need: 9, c: ['#f2b51d', '#20242e', '#20242e', '#d8342b'] },
  { id: 4, name: 'Polarnacht', need: 12, c: ['#4b3a96', '#171c3a', '#74e0d2', '#74e0d2'] },
  { id: 5, name: 'Goldrausch', need: 15, c: ['#e3b23c', '#fff3dc', '#e3b23c', '#d8342b'] }
];
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Y = V(0, 1, 0), t1 = V(), t2 = V(), t3 = V();
const mat = c => new T.MeshLambertMaterial({ color: c });

function skiGeo() { // gebogene Spitze
  const P = [], I = [], n = 14, W = .055; for (let i = 0; i <= n; i++) { const t = i / n, z = .85 - t * 1.85, up = t > .84 ? (t - .84) ** 2 * 7 : t < .04 ? .02 : 0, w = W * (t > .93 ? lerp(1, .25, (t - .93) / .07) : 1 + .25 * (2 * t - 1) ** 2); for (const [x, y] of [[-w, 0], [w, 0], [w, .028], [-w, .028]]) P.push(x, y + up, z); if (i < n) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); } }
  const m = n * 4; I.push(0, 1, 2, 0, 2, 3, m, m + 2, m + 1, m, m + 3, m + 2); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
export class Skier {
  constructor(scene, ghost) {
    this.root = new T.Group(); this.in = new T.Group(); this.root.add(this.in); this.in.position.y = .95; this.b = new T.Group(); this.b.position.y = -.95; this.in.add(this.b); scene.add(this.root); this.root.rotation.order = 'YXZ'; this.in.rotation.order = 'YXZ'; this.ghost = ghost;
    const gm = ghost && new T.MeshLambertMaterial({ color: '#bfe4ff', emissive: '#3f8fd8', emissiveIntensity: .5, transparent: true, opacity: .34, depthWrite: false });
    this.m = {}; for (const k of ['jacket', 'pants', 'acc', 'ski', 'boot', 'skin', 'gog', 'pole']) this.m[k] = gm || mat({ boot: '#2a2f3c', skin: '#f1c39e', gog: '#ffb52e', pole: '#c8d0dc' }[k] || '#fff');
    const M = this.m, add = (g, m, p = this.b) => { const o = new T.Mesh(g, m); o.castShadow = !ghost; p.add(o); return o; }, limb = (a, b, m) => { const g = new T.CylinderGeometry(b, a, 1, 9, 1); g.translate(0, .5, 0); const o = add(g, m); o.j = add(new T.SphereGeometry(a, 9, 7), m); o.k = add(new T.SphereGeometry(b, 9, 7), m); return o; };
    const lathe = pts => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 14);
    this.torso = add(lathe([[0, -.1], [.15, -.09], [.19, 0], [.185, .14], [.215, .34], [.215, .46], [.15, .56], [.07, .6], [0, .6]]), M.jacket); this.torso.scale.z = .74;
    this.band = add(lathe([[.196, .22], [.222, .3], [.222, .37], [.2, .37]]), M.acc, this.torso); this.pelvis = add(new T.SphereGeometry(.19, 12, 9), M.pants); this.pelvis.scale.set(1, .85, .82);
    this.head = new T.Group(); this.b.add(this.head); add(new T.SphereGeometry(.155, 14, 10), M.skin, this.head); const hl = add(new T.SphereGeometry(.185, 16, 10, 0, 7, 0, 1.75), M.acc, this.head); hl.position.y = .025; hl.rotation.x = .22;
    const gg = add(new T.SphereGeometry(.172, 14, 6, Math.PI + .45, Math.PI - .9, 1.22, .55), M.gog, this.head); gg.position.y = .01; add(new T.TorusGeometry(.176, .018, 5, 20), M.boot, this.head).rotation.x = Math.PI / 2; const st = add(new T.BoxGeometry(.05, .03, .36), M.jacket, this.head); st.position.set(0, .198, .03); st.rotation.x = .2;
    this.pack = add(new T.SphereGeometry(1, 12, 9), M.acc, this.torso); this.pack.scale.set(.14, .19, .12); this.pack.position.set(0, .32, .2);
    this.L = [-1, 1].map(q => ({ q, up: limb(.105, .08, M.pants), lo: limb(.082, .075, M.pants), a: limb(.075, .06, M.jacket), f: limb(.06, .05, M.jacket), hand: add(new T.SphereGeometry(.07, 8, 6), M.boot), boot: add(new T.BoxGeometry(.105, .22, .25), M.boot), ski: add(skiGeo(), M.ski), pole: limb(.013, .013, M.pole), foot: V(), knee: V(), hd: V(), el: V() }));
    this.L.forEach(l => { const d = add(new T.CylinderGeometry(.055, .055, .012, 8), M.acc, l.pole); d.position.y = .93; });
    this.s = { x: .2, lean: 0, cr: 0, tk: 0, ab: 0, fl: 0, cy: 0 }; this.t = Math.random() * 9;
    if (!ghost) this.scarfInit(scene);
  }
  suit(i) { const [a, b, c, d] = SUITS[i].c, m = this.m; m.jacket.color.set(a); m.pants.color.set(b); m.acc.color.set(c); m.ski.color.set(d); for (const k in m) m[k].emissive.copy(m[k].color).multiplyScalar(.16); this.sm.color.set(d == a ? c : d); }
  scarfInit(scene) { const n = this.sn = 9; this.sp = Array.from({ length: n }, () => V()); this.sv = this.sp.map(() => V()); const g = this.sg = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); this.sm = new T.MeshLambertMaterial({ side: T.DoubleSide }); this.sc = new T.Mesh(g, this.sm); this.sc.frustumCulled = false; this.sc.castShadow = true; scene.add(this.sc); }
  scarf(dt) {
    dt = Math.min(dt, .033); const a = this.head.getWorldPosition(t1); a.y -= .15; a.z += .09; const p = this.sp, seg = .105; if (p[0].distanceTo(a) > 3) p.forEach((q, i) => { q.copy(a); q.z += i * seg; this.sv[i].set(0, 0, 0); });
    const pv = this.pa || (this.pa = a.clone()), v = t3.copy(a).sub(pv).divideScalar(Math.max(dt, .001)); pv.copy(a); p[0].copy(a); const sp = v.length();
    for (let i = 1; i < p.length; i++) { const q = p[i], w = this.sv[i]; w.y -= 9 * dt; w.multiplyScalar(Math.exp(-(2 + sp * .16) * dt)); const f = sp * .9; w.x += Math.sin(this.t * 13 - i * .95) * f * dt * 1.4; w.y += (Math.cos(this.t * 10 - i * 1.1) * f + sp * .28) * dt; q.addScaledVector(w, dt); t2.copy(q).sub(p[i - 1]); const l = t2.length() || 1; t2.multiplyScalar(seg / l).add(p[i - 1]); w.add(t2.clone().sub(q).divideScalar(Math.max(dt, .004)).multiplyScalar(.2)).clampLength(0, 30); q.copy(t2); }
    const A = this.sg.attributes.position; for (let i = 0; i < p.length; i++) { const w = .05 + .012 * i, d = t2.copy(p[Math.min(i + 1, p.length - 1)]).sub(p[Math.max(i - 1, 0)]); d.set(-d.y * .4 + .2, Math.hypot(d.x, d.z), 0).normalize(); A.setXYZ(i * 2, p[i].x + d.x * w, p[i].y + d.y * w, p[i].z); A.setXYZ(i * 2 + 1, p[i].x - d.x * w, p[i].y - d.y * w, p[i].z); } A.needsUpdate = true; this.sg.computeVertexNormals();
  }
  seg(o, a, b) { o.position.copy(a); t1.copy(b).sub(a); const l = t1.length(); o.quaternion.setFromUnitVectors(Y, t1.multiplyScalar(1 / (l || 1))); o.scale.y = l; if (o.j) { o.j.position.copy(a); o.k.position.copy(b); } }
  ik(out, a, c, l1, l2, pole) { t1.copy(c).sub(a); let d = t1.length(); const m = (l1 + l2) * .999; if (d > m) { c.copy(a).addScaledVector(t1, m / d); d = m; } t1.normalize(); const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); return out.copy(a).addScaledVector(t1, q).addScaledVector(t2, h); }
  // p: Zustand aus Player oder aus der Geisteraufnahme
  update(dt, p) {
    this.t += dt; const S = this.s, T0 = this.t, r = this.root, v = p.v ?? p.speed ?? 0, D = (k, w, q = 11) => S[k] = damp(S[k], w, q, dt), down = p.down;
    r.position.set(p.x, p.y, -p.s); r.rotation.set(p.pitch, -(p.yaw + p.spin + (p.yawOff || 0)), -p.roll * .8);
    const fl = p.flip; this.in.rotation.set(fl, 0, 0); this.in.position.y = .95;
    if (down) { const k = p.downT, w = Math.max(0, 1 - k / 1.25); this.in.rotation.set(-k * 9 * (1 - k * .3), k * 4, Math.sin(k * 5) * .8 + (1 - w) * 1.3); this.in.position.y = lerp(.9, .35, smooth(.3, 1.1, k)); }
    const spin = p.air && Math.abs(p.spinV || 0) > 2.5, flip = Math.abs(p.flipLeft || 0) > .1;
    const lean = D('lean', p.lean * (p.air ? .2 : 1), 14), tk = D('tk', p.tuck), br = D('ab', p.brake), air = D('fl', p.air ? 1 : 0, 9), cr = D('cr', clamp(.22 + p.crouch * .55 + (p.squash || 0) * .8 + tk * .5 + br * .15 + (p.grab ? .75 : 0) + (flip ? .8 : 0)), 16), gr = this.gr = damp(this.gr || 0, p.grab ? 1 : 0, 14, dt), sp = this.sp0 = damp(this.sp0 || 0, spin ? 1 : 0, 10, dt), idle = 1 - smooth(1, 5, v);
    const bob = Math.sin(T0 * 2.1) * .012 * idle + (air < .5 ? Math.sin(T0 * 23) * .006 * clamp(v / 20) : 0), al = Math.abs(lean), hip = V(lean * .52, .95 - cr * .4 - al * .16 + bob, .1 + tk * .13 + cr * .06), bend = lerp(.42 + cr * .35, 1.28, tk) - air * .1 * (1 - gr), sway = lean * .24;
    this.pelvis.position.copy(hip); this.torso.position.copy(hip); this.torso.rotation.set(-bend, clamp(-p.lean * .35, -.4, .4), -sway, 'ZYX');
    this.torso.updateMatrix(); const tm = this.torso.matrix, nk = V(0, .7, -.02).applyMatrix4(tm); this.head.position.copy(nk); this.head.rotation.set(-.12 - tk * .1, clamp(-(p.look || 0), -.8, .8) + Math.sin(T0 * .7) * .3 * idle, -lean * .1);
    this.L.forEach(l => {
      const q = l.q, inside = q * lean > 0 ? al : 0; // Innenski läuft etwas vor
      const w = .15 + br * .1 + air * .02, sx = q * w, fx = sx, fy = .14 + (inside * .05) + air * (.1 + gr * .16 + (flip ? .1 : 0)), fz = -inside * .16 + q * air * .05;
      l.ski.position.set(fx, fy - .14, fz); l.ski.rotation.set(air * .12 * (1 - gr), q * br * .42 + (gr ? q * -.25 * gr : 0), -lean * .85 + q * br * .35, 'YXZ'); l.ski.visible = !down; l.boot.position.set(fx, fy - .01, fz); l.boot.rotation.set(-.15, l.ski.rotation.y, l.ski.rotation.z);
      const hj = V(hip.x + q * .1, hip.y - .03, hip.z), an = V(fx + lean * .06, fy + .08, fz + .03); if (down) { an.x += Math.sin(T0 * 12 + q) * .15; an.y += Math.cos(T0 * 10 + q * 2) * .12; }
      this.ik(l.knee, hj, an, .43, .43, V(q * .22 + lean * .4, .1, -1)); this.seg(l.up, hj, l.knee); this.seg(l.lo, l.knee, an);
      const sh = V(q * .2, .49, 0).applyMatrix4(tm), h = l.hd.set(q * (.42 + al * .06), sh.y - .3 + (q * lean > 0 ? -.13 : .1) * al, sh.z - .32);
      h.lerp(t3.set(q * .09, sh.y - .1, sh.z - .42), tk); h.lerp(t3.set(q * .66, sh.y + .1 + Math.sin(T0 * 9 + q) * .05, sh.z - .08), air * (1 - sp) * (1 - tk)); h.lerp(t3.set(-q * .02 + q * .1, sh.y - .28, sh.z - .22), sp); if (gr > .01 && q > 0) h.lerp(t3.set(fx + .1, fy, fz - .1), gr); if (br > .01) h.lerp(t3.set(q * .5, sh.y - .3, sh.z - .28), br * (1 - tk));
      if (p.push) { const k = Math.sin(p.push * 9); h.set(q * .34, sh.y - .25 + k * .12, sh.z - .3 + k * .4); } if (p.cheer) h.set(q * (.35 + Math.sin(T0 * 8) * .06), sh.y + .48, sh.z - .05);
      if (down) h.set(q * (.5 + Math.sin(T0 * 14 + q) * .1), sh.y + Math.cos(T0 * 11 + q * 2) * .3, sh.z + Math.sin(T0 * 9) * .3);
      this.ik(l.el, sh, h, .29, .28, V(q * .8, -.7 + tk * .4, .5)); this.seg(l.a, sh, l.el); this.seg(l.f, l.el, h); l.hand.position.copy(h);
      const pd = V(q * .12, -.95, .34 + clamp(v / 25) * .5).lerp(t3.set(q * .1, .1, 1), tk).lerp(t3.set(q * .5, -.25, 1), air * (1 - tk)); if (p.cheer) pd.set(q * .3, 1, 0); if (p.push) pd.set(q * .05, -1, .55); this.seg(l.pole, h, V().copy(h).addScaledVector(pd.normalize(), 1.08)); l.pole.visible = l.pole.j.visible = l.pole.k.visible = !down;
    });
    if (this.sc) { r.updateMatrixWorld(true); this.scarf(dt); }
  }
  show(v) { this.root.visible = v; if (this.sc) this.sc.visible = v; }
}
