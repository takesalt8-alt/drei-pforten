// Sammelt Kästen, Zylinder und Flächen je Material und Kartenabschnitt und fasst sie zu wenigen Meshes zusammen.
import * as T from '../vendor/three.module.min.js';
import { patch } from './light.js';
let TX, cur = new Map(), local = false; const mats = {}, CH = 24;
export const tf = { x: 0, y: 0, z: 0, c: 1, s: 0 };
export function at(x, y, z, ry, fn) { const o = { ...tf }, c = Math.cos(ry), s = Math.sin(ry); tf.x = o.x + x * o.c + z * o.s; tf.z = o.z - x * o.s + z * o.c; tf.y = o.y + y; tf.c = o.c * c - o.s * s; tf.s = o.s * c + o.c * s; fn(); Object.assign(tf, o); }
export const setTextures = t => { TX = t; };
const SPEC = { locker: { m: .5 }, steel: { m: .7 }, dark: { m: .4 }, car: { m: .3 }, carred: { m: .3 }, yellow: { m: .2 } };
export function mat(key) { // "textur|pfütze" oder "farbe:rrggbb|rauheit|metall"
  if (mats[key]) return mats[key]; const [a, w = 0, k = 0] = key.split('|'); let m;
  if (a.startsWith('c:')) m = patch(new T.MeshStandardMaterial({ color: '#' + a.slice(2), roughness: +w || .6, metalness: +k, vertexColors: true }), { grime: .5 });
  else m = patch(new T.MeshStandardMaterial({ ...TX[a], roughness: 1, metalness: SPEC[a]?.m || 0, vertexColors: true, normalScale: new T.Vector2(1, 1).multiplyScalar(a === 'plaster' ? .35 : a === 'paint' ? .7 : .9) }), { wet: +w, grime: SPEC[a] || a === 'cloth' || a === 'wood' ? .5 : 1 });
  return mats[key] = m;
}
export const setMat = (k, m) => { mats[k] = m; };
function bucket(m, x, z) { const k = local ? m : m + '#' + Math.floor(x / CH) + '#' + Math.floor(z / CH); let g = cur.get(k); if (!g) cur.set(k, g = { m, p: [], n: [], u: [], c: [], i: [], v: 0 }); return g; }
const WHITE = [1, 1, 1];
export function quad(m, a, b, c, d, n, uv, col = WHITE, raw) { // a,b,c,d gegen den Uhrzeigersinn
  const w = p => raw ? p : [tf.x + p[0] * tf.c + p[2] * tf.s, tf.y + p[1], tf.z - p[0] * tf.s + p[2] * tf.c]; const A = w(a), g = bucket(m, A[0], A[2]);
  const N = raw ? n : [n[0] * tf.c + n[2] * tf.s, n[1], -n[0] * tf.s + n[2] * tf.c];
  for (const [q, k] of [[A, 0], [w(b), 1], [w(c), 2], [w(d), 3]]) { g.p.push(q[0], q[1], q[2]); g.n.push(N[0], N[1], N[2]); g.u.push(uv[k][0], uv[k][1]); g.c.push(col[0], col[1], col[2]); }
  g.i.push(g.v, g.v + 1, g.v + 2, g.v, g.v + 2, g.v + 3); g.v += 4;
}
const UVF = [[0, 0], [1, 0], [1, 1], [0, 1]];
export function box(m, x0, y0, z0, x1, y1, z1, o = {}) { // o.t Tönung, o.uv Fläche komplett bemalen, o.s UV je Meter, o.no auszulassende Seiten
  const s = o.s || .5, t = o.t || WHITE, no = o.no || '', f = o.uv, ou = o.ou || 0;
  const Q = (k, a, b, c, d, n, w, h, u0, v0) => { if (!no.includes(k)) quad(m, a, b, c, d, n, f ? UVF : [[u0 + ou, v0], [u0 + w + ou, v0], [u0 + w + ou, v0 + h], [u0 + ou, v0 + h]], t); };
  const X = (x1 - x0) * s, Y = (y1 - y0) * s, Zz = (z1 - z0) * s, a = x0 * s, b = y0 * s, c = z0 * s;
  Q('s', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], X, Y, a, b);
  Q('n', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], X, Y, -a - X, b);
  Q('e', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], Zz, Y, -c - Zz, b);
  Q('w', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], Zz, Y, c, b);
  Q('u', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], X, Zz, a, -c - Zz);
  Q('d', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], X, Zz, a, c);
}
export function cyl(m, x, y, z, r0, r1, h, seg = 10, o = {}) { // steht auf (x,y,z), Achse y / x / z
  const ax = o.ax || 'y', t = o.t || WHITE, s = o.s || .5, P = (a, r, k) => { const c = Math.cos(a) * r, q = Math.sin(a) * r; return ax === 'y' ? [x + c, y + k, z + q] : ax === 'x' ? [x + k, y + c, z + q] : [x + q, y + c, z + k]; }, D = a => { const c = Math.cos(a), q = Math.sin(a); return ax === 'y' ? [c, 0, q] : ax === 'x' ? [0, c, q] : [q, c, 0]; };
  for (let i = 0; i < seg; i++) {
    const a = i / seg * 6.28319, b = (i + 1) / seg * 6.28319, u0 = i / seg * r0 * 6.28 * s, u1 = (i + 1) / seg * r0 * 6.28 * s; const g0 = bucket(m, tf.x + x, tf.z + z), v = g0.v; quad(m, P(b, r0, 0), P(a, r0, 0), P(a, r1, h), P(b, r1, h), D((a + b) / 2), [[u1, 0], [u0, 0], [u0, h * s], [u1, h * s]], t);
    const w = q => [q[0] * tf.c + q[2] * tf.s, q[1], -q[0] * tf.s + q[2] * tf.c], A = w(D(a)), B = w(D(b)); [B, A, A, B].forEach((q, k) => { g0.n[(v + k) * 3] = q[0]; g0.n[(v + k) * 3 + 1] = q[1]; g0.n[(v + k) * 3 + 2] = q[2]; });
    if (o.cap !== false) { const n1 = ax === 'y' ? [0, 1, 0] : ax === 'x' ? [1, 0, 0] : [0, 0, 1], n0 = n1.map(q => -q), c1 = P(0, 0, h), c0 = P(0, 0, 0), U4 = [[0, 0], [.1, 0], [.1, .1], [0, .1]]; quad(m, P(b, r1, h), P(a, r1, h), c1, c1, n1, U4, t); quad(m, P(a, r0, 0), P(b, r0, 0), c0, c0, n0, U4, t); }
  }
}
function mesh(g, shadow) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(g.u, 2)); b.setAttribute('color', new T.Float32BufferAttribute(g.c, 3)); b.setIndex(g.i); const m = new T.Mesh(b, mat(g.m)); m.castShadow = shadow; m.receiveShadow = true; return m; }
export function flush(parent, shadow = true) { for (const g of cur.values()) { const m = mesh(g, shadow && !g.m.startsWith('fx')); m.matrixAutoUpdate = false; parent.add(m); } cur.clear(); }
export function dyn(fn) { const s = cur, l = local, t = { ...tf }; cur = new Map(); local = true; Object.assign(tf, { x: 0, y: 0, z: 0, c: 1, s: 0 }); fn(); const g = new T.Group(); for (const q of cur.values()) g.add(mesh(q, !q.m.startsWith('fx'))); cur = s; local = l; Object.assign(tf, t); return g; }
