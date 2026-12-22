// Geometrie-Baukasten: sammelt flach schattierte Dreiecke mit Farbe und Leuchtwert.
import * as THREE from '../vendor/three.module.min.js';
import { TAU } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _n = V(), _e1 = V(), _e2 = V();
const hexCache = new Map();
function rgb(hex) {
  let c = hexCache.get(hex);
  if (!c) { c = [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; hexCache.set(hex, c); }
  return c;
}
export class Kit {
  constructor(jit = 0.05) {
    this.p = []; this.n = []; this.c = [];
    this.m = new THREE.Matrix4(); this.st = [];
    this.col = rgb(0xffffff); this.gl = 0; this.typ = 0; this.jit = jit; this.s = 1234567; this.shade = 1;
  }
  r() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  color(hex, glow = 0) { this.col = rgb(hex); this.gl = glow; return this; }
  type(t) { this.typ = t; return this; }
  push() { this.st.push(this.m.clone()); return this; }
  pop() { this.m = this.st.pop(); return this; }
  tr(x, y, z) { this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); return this; }
  rx(a) { this.m.multiply(new THREE.Matrix4().makeRotationX(a)); return this; }
  ry(a) { this.m.multiply(new THREE.Matrix4().makeRotationY(a)); return this; }
  rz(a) { this.m.multiply(new THREE.Matrix4().makeRotationZ(a)); return this; }
  sc(x, y = x, z = x) { this.m.multiply(new THREE.Matrix4().makeScale(x, y, z)); return this; }
  // f in push/pop einklammern
  at(x, y, z, f, ry = 0) { this.push().tr(x, y, z); if (ry) this.ry(ry); f(this); return this.pop(); }
  _v(v, n, k) {
    this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z, this.typ);
    const c = this.col;
    this.c.push(Math.min(255, c[0] * k * 255), Math.min(255, c[1] * k * 255), Math.min(255, c[2] * k * 255), this.gl * 255);
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, k0) {
    _a.set(ax, ay, az).applyMatrix4(this.m); _b.set(bx, by, bz).applyMatrix4(this.m); _c.set(cx, cy, cz).applyMatrix4(this.m);
    _n.crossVectors(_e1.subVectors(_b, _a), _e2.subVectors(_c, _a)); const l = _n.length(); if (l < 1e-9) return this; _n.divideScalar(l);
    const k = k0 || (1 + (this.r() - 0.5) * 2 * this.jit) * this.shade;
    this._v(_a, _n, k); this._v(_b, _n, k); this._v(_c, _n, k); return this;
  }
  // Viereck gegen den Uhrzeigersinn (von außen gesehen)
  quad(a, b, c, d) {
    const k = (1 + (this.r() - 0.5) * 2 * this.jit) * this.shade;
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], k);
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], k); return this;
  }
  // Viereck mit Verlauf im Leuchtwert (a,b: g0 / c,d: g1)
  quadA(a, b, c, d, g0, g1) {
    const s = this.gl, k = this.shade; const V3 = p => new THREE.Vector3(...p).applyMatrix4(this.m); const A = V3(a), B = V3(b), C = V3(c), D = V3(d);
    const n = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(); const w = (v, g) => { this.gl = g; this._v(v, n, k); };
    w(A, g0); w(B, g0); w(C, g1); w(A, g0); w(C, g1); w(D, g1); this.gl = s; return this;
  }
  // aufgesetzte Platte mit schräger Kante, Ebene XY, nach +z
  plate(x0, y0, x1, y1, z, b = 0.05, z0 = 0) {
    const X0 = x0 + b, X1 = x1 - b, Y0 = y0 + b, Y1 = y1 - b; this.quad([X0, Y0, z], [X1, Y0, z], [X1, Y1, z], [X0, Y1, z]); const s = this.shade;
    this.shade = s * .7; this.quad([x0, y0, z0], [x1, y0, z0], [X1, Y0, z], [X0, Y0, z]); this.shade = s * 1.3; this.quad([X0, Y1, z], [X1, Y1, z], [x1, y1, z0], [x0, y1, z0]);
    this.shade = s; this.quad([x0, y0, z0], [X0, Y0, z], [X0, Y1, z], [x0, y1, z0]); this.quad([X1, Y0, z], [x1, y0, z0], [x1, y1, z0], [X1, Y1, z]); return this;
  }
  poly(pts) {
    const k = (1 + (this.r() - 0.5) * 2 * this.jit) * this.shade;
    for (let i = 1; i < pts.length - 1; i++) this.tri(...pts[0], ...pts[i], ...pts[i + 1], k); return this;
  }
  // Quader, mittig; b = Fase; skip = Zeichenkette ausgelassener Seiten "udnsew"
  box(w, h, d, b = 0, skip = '') {
    const x = w / 2, y = h / 2, z = d / 2;
    if (!b) {
      if (!skip.includes('s')) this.quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]);
      if (!skip.includes('n')) this.quad([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]);
      if (!skip.includes('e')) this.quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]);
      if (!skip.includes('w')) this.quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]);
      if (!skip.includes('u')) this.quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]);
      if (!skip.includes('d')) this.quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
      return this;
    }
    b = Math.min(b, x * 0.95, y * 0.95, z * 0.95);
    const X = x - b, Y = y - b, Z = z - b;
    this.quad([-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]);
    this.quad([X, -Y, -z], [-X, -Y, -z], [-X, Y, -z], [X, Y, -z]);
    this.quad([x, -Y, Z], [x, -Y, -Z], [x, Y, -Z], [x, Y, Z]);
    this.quad([-x, -Y, -Z], [-x, -Y, Z], [-x, Y, Z], [-x, Y, -Z]);
    this.quad([-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z]);
    if (!skip.includes('d')) this.quad([-X, -y, -Z], [X, -y, -Z], [X, -y, Z], [-X, -y, Z]);
    const os = this.shade; this.shade = os * 1.18;
    // Kanten
    this.quad([-X, Y, z], [X, Y, z], [X, y, Z], [-X, y, Z]); this.quad([X, Y, -z], [-X, Y, -z], [-X, y, -Z], [X, y, -Z]);
    this.quad([x, Y, Z], [x, Y, -Z], [X, y, -Z], [X, y, Z]); this.quad([-x, Y, -Z], [-x, Y, Z], [-X, y, Z], [-X, y, -Z]);
    this.quad([X, -Y, z], [x, -Y, Z], [x, Y, Z], [X, Y, z]); this.quad([-x, -Y, Z], [-X, -Y, z], [-X, Y, z], [-x, Y, Z]);
    this.quad([x, -Y, -Z], [X, -Y, -z], [X, Y, -z], [x, Y, -Z]); this.quad([-X, -Y, -z], [-x, -Y, -Z], [-x, Y, -Z], [-X, Y, -z]);
    if (!skip.includes('d')) {
      this.shade = os * 0.8;
      this.quad([-X, -y, Z], [X, -y, Z], [X, -Y, z], [-X, -Y, z]); this.quad([X, -y, -Z], [-X, -y, -Z], [-X, -Y, -z], [X, -Y, -z]);
      this.quad([X, -y, Z], [X, -y, -Z], [x, -Y, -Z], [x, -Y, Z]); this.quad([-X, -y, -Z], [-X, -y, Z], [-x, -Y, Z], [-x, -Y, -Z]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this._corner(sx, -1, sz, X, Y, Z, x, y, z);
    }
    this.shade = os * 1.18;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this._corner(sx, 1, sz, X, Y, Z, x, y, z);
    this.shade = os; return this;
  }
  _corner(sx, sy, sz, X, Y, Z, x, y, z) {
    const a = [sx * x, sy * Y, sz * Z], b = [sx * X, sy * y, sz * Z], c = [sx * X, sy * Y, sz * z];
    if (sx * sy * sz > 0) this.tri(...a, ...b, ...c); else this.tri(...a, ...c, ...b);
  }
  // Zylinder entlang Y, mittig
  cyl(rt, rb, h, seg = 8, caps = 3, a0 = 0) {
    const y = h / 2;
    for (let i = 0; i < seg; i++) {
      const a = a0 + i / seg * TAU, b = a0 + (i + 1) / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      if (rb > 0 && rt > 0) this.quad([cb * rb, -y, sb * rb], [ca * rb, -y, sa * rb], [ca * rt, y, sa * rt], [cb * rt, y, sb * rt]);
      else if (rt <= 0) this.tri(cb * rb, -y, sb * rb, ca * rb, -y, sa * rb, 0, y, 0);
      else this.tri(0, -y, 0, ca * rt, y, sa * rt, cb * rt, y, sb * rt);
    }
    if (caps & 1 && rt > 0) this.disc(rt, y, seg, 1, a0);
    if (caps & 2 && rb > 0) this.disc(rb, -y, seg, -1, a0);
    return this;
  }
  disc(r, y, seg, s = 1, a0 = 0) {
    const pts = []; for (let i = 0; i < seg; i++) { const a = a0 - s * i / seg * TAU; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    return this.poly(pts);
  }
  cylX(r, l, seg = 8, r2 = r) { return this.push().rz(-Math.PI / 2).cyl(r2, r, l, seg).pop(); }
  cylZ(r, l, seg = 8, r2 = r) { return this.push().rx(Math.PI / 2).cyl(r2, r, l, seg).pop(); }
  // Rohr zwischen zwei Punkten
  tube(a, b, r, seg = 6, caps = 0) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(); if (l < 1e-5) return this;
    this.push(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(l));
    this.m.multiply(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, V(1, 1, 1)));
    this.cyl(r, r, l, seg, caps); return this.pop();
  }
  path(pts, r, seg = 6) { for (let i = 0; i < pts.length - 1; i++) this.tube(pts[i], pts[i + 1], r, seg, i === pts.length - 2 ? 1 : 0); return this; }
  ico(r, det = 0, sy = 1) {
    const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) this.tri(p.getX(i), p.getY(i) * sy, p.getZ(i), p.getX(i + 1), p.getY(i + 1) * sy, p.getZ(i + 1), p.getX(i + 2), p.getY(i + 2) * sy, p.getZ(i + 2));
    return this;
  }
  // Halbkugel nach oben
  dome(r, seg = 8, rings = 3, sy = 1) {
    for (let j = 0; j < rings; j++) {
      const t0 = j / rings * Math.PI / 2, t1 = (j + 1) / rings * Math.PI / 2, r0 = Math.cos(t0) * r, r1 = Math.cos(t1) * r, y0 = Math.sin(t0) * r * sy, y1 = Math.sin(t1) * r * sy;
      for (let i = 0; i < seg; i++) {
        const a = i / seg * TAU, b = (i + 1) / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        if (j === rings - 1) this.tri(cb * r0, y0, sb * r0, ca * r0, y0, sa * r0, 0, y1, 0);
        else this.quad([cb * r0, y0, sb * r0], [ca * r0, y0, sa * r0], [ca * r1, y1, sa * r1], [cb * r1, y1, sb * r1]);
      }
    } return this;
  }
  torus(R, r, seg = 12, tseg = 5, arc = TAU) {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * arc, b = (i + 1) / seg * arc;
      for (let j = 0; j < tseg; j++) {
        const u = j / tseg * TAU, v = (j + 1) / tseg * TAU;
        const P = (A, U) => [Math.cos(A) * (R + r * Math.cos(U)), r * Math.sin(U), Math.sin(A) * (R + r * Math.cos(U))];
        this.quad(P(b, u), P(a, u), P(a, v), P(b, v));
      }
    } return this;
  }
  // Vieleck (xy, gegen den Uhrzeigersinn) entlang Z ausdehnen, mittig, mit Fase
  ext(pts, d, bev = 0) {
    const z = d / 2, n = pts.length;
    let inner = pts;
    if (bev) {
      let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= n; cy /= n;
      inner = pts.map((p, i) => {
        const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
        let e1x = p[0] - a[0], e1y = p[1] - a[1], e2x = b[0] - p[0], e2y = b[1] - p[1];
        const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1;
        const n1 = [-e1y / l1, e1x / l1], n2 = [-e2y / l2, e2x / l2];
        const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
        return [p[0] + (n1[0] + n2[0]) * bev / Math.max(k, 0.4), p[1] + (n1[1] + n2[1]) * bev / Math.max(k, 0.4)];
      });
    }
    // Deckflächen über Ohrenschneiden, damit auch konkave Profile gehen
    const tris = earcut(inner);
    for (const t of tris) {
      this.tri(inner[t[0]][0], inner[t[0]][1], z, inner[t[1]][0], inner[t[1]][1], z, inner[t[2]][0], inner[t[2]][1], z);
      this.tri(inner[t[0]][0], inner[t[0]][1], -z, inner[t[2]][0], inner[t[2]][1], -z, inner[t[1]][0], inner[t[1]][1], -z);
    }
    const Z = z - bev;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], ia = inner[i], ib = inner[(i + 1) % n];
      this.quad([a[0], a[1], Z], [a[0], a[1], -Z], [b[0], b[1], -Z], [b[0], b[1], Z]);
      if (bev) {
        const os = this.shade; this.shade = os * 1.15;
        this.quad([a[0], a[1], Z], [b[0], b[1], Z], [ib[0], ib[1], z], [ia[0], ia[1], z]);
        this.quad([b[0], b[1], -Z], [a[0], a[1], -Z], [ia[0], ia[1], -z], [ib[0], ib[1], -z]);
        this.shade = os;
      }
    } return this;
  }
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const n = new Int8Array(this.n.length); for (let i = 0; i < n.length; i++) n[i] = (i & 3) === 3 ? this.n[i] : Math.round(this.n[i] * 127);
    g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
function earcut(p) {
  const n = p.length, idx = [...Array(n).keys()], out = [];
  const area = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < 200) {
    let ok = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      if (area(a, b, c) <= 1e-9) continue;
      let inside = false;
      for (const q of idx) if (q !== a && q !== b && q !== c && area(a, b, q) >= 0 && area(b, c, q) >= 0 && area(c, a, q) >= 0) { inside = true; break; }
      if (inside) continue;
      out.push([a, b, c]); idx.splice(i, 1); ok = true; break;
    }
    if (!ok) break;
  }
  if (idx.length >= 3) for (let i = 1; i < idx.length - 1; i++) out.push([idx[0], idx[i], idx[i + 1]]);
  return out;
}
export function mesh(mat, jit, f) { const k = new Kit(jit); f(k); return new THREE.Mesh(k.geometry(), mat); }
