// Alle Oberflächen entstehen hier per Code: Farbe, Höhe -> Normalen, Rauheit.
import * as T from '../vendor/three.module.min.js';
import { rng, clamp, smooth, lerp } from './util.js';

const S = 512, P = S - 1;
function lattice(n, seed) { const r = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
function noise(n, seed) { // kachelbares Wertrauschen, n Zellen je Seite
  const a = lattice(n, seed), o = new Float32Array(S * S);
  for (let y = 0; y < S; y++) { const v = y / S * n, j = v | 0, fv = v - j, sv = fv * fv * (3 - 2 * fv), j0 = j * n, j1 = (j + 1) % n * n; for (let x = 0; x < S; x++) { const u = x / S * n, i = u | 0, fu = u - i, su = fu * fu * (3 - 2 * fu), i1 = (i + 1) % n; const p = a[j0 + i] + (a[j0 + i1] - a[j0 + i]) * su, q = a[j1 + i] + (a[j1 + i1] - a[j1 + i]) * su; o[y * S + x] = p + (q - p) * sv; } }
  return o;
}
function fbm(n, oct, seed) { const o = new Float32Array(S * S); let amp = .5, sum = 0; for (let k = 0; k < oct; k++) { const a = noise(n << k, seed + k * 17); for (let i = 0; i < o.length; i++) o[i] += a[i] * amp; sum += amp; amp *= .5; } for (let i = 0; i < o.length; i++) o[i] /= sum; return o; }
function worley(n, seed) { // F1, F2, Zellkennung
  const r = rng(seed), px = [], pz = [], id = []; for (let i = 0; i < n * n; i++) { px.push(r()); pz.push(r()); id.push(r()); }
  const f1 = new Float32Array(S * S), f2 = new Float32Array(S * S), ci = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * n, v = y / S * n, a = u | 0, b = v | 0; let d1 = 9, d2 = 9, c = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (b + j + n) % n * n + (a + i + n) % n, dx = a + i + px[k] - u, dy = b + j + pz[k] - v, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; c = id[k]; } else if (d < d2) d2 = d; } const q = y * S + x; f1[q] = d1; f2[q] = d2; ci[q] = c; }
  return { f1, f2, ci };
}
function surface(fn, bump = 2) {
  const C = new Uint8Array(S * S * 4), R = new Uint8Array(S * S * 4), M = new Uint8Array(S * S * 4), h = new Float32Array(S * S), o = { r: 0, g: 0, b: 0, h: 0, k: .8, m: 0 };
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { o.m = 0; fn(x, y, i, o); h[i] = o.h; const q = i * 4; C[q] = clamp(o.r) * 255; C[q + 1] = clamp(o.g) * 255; C[q + 2] = clamp(o.b) * 255; C[q + 3] = 255; R[q + 1] = clamp(o.k) * 255; R[q + 2] = clamp(o.m) * 255; R[q + 3] = 255; }
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const dx = (h[y * S + (x - 1 & P)] - h[y * S + (x + 1 & P)]) * bump * 4, dy = (h[(y - 1 & P) * S + x] - h[(y + 1 & P) * S + x]) * bump * 4, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = i * 4; M[q] = (dx * l * .5 + .5) * 255; M[q + 1] = (dy * l * .5 + .5) * 255; M[q + 2] = (l * .5 + .5) * 255; M[q + 3] = 255; }
  const mk = (d, srgb) => { const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(C, true), normalMap: mk(M), roughnessMap: mk(R) };
}
// Fliesen: nx × ny Stück, Farbe je Fliese über col(id, zufall) -> [r,g,b]
function tiles({ nx, ny, gap, col, grout, seed, rough = .18, off = 0, chip = .03, dirt = .5, wav = .1 }) {
  const n1 = fbm(4, 5, seed), n2 = fbm(16, 3, seed + 5), n3 = noise(128, seed + 9), rnd = lattice(64, seed + 2), rn2 = lattice(64, seed + 3);
  return surface((x, y, i, o) => {
    const v = y / S * ny, row = v | 0, u = (x / S * nx + (row & 1) * off) % nx, c = u | 0, fu = u - c, fv = v - row, k = row * 64 + c;
    const ex = Math.min(fu, 1 - fu) / nx, ey = Math.min(fv, 1 - fv) / ny, e = Math.min(ex, ey) + (n3[i] - .5) * gap * .25, t = smooth(gap * .5, gap * 1.5, e), q = rnd[k], broken = q < chip && n2[i] > .46 + (fu - .5) * .4;
    const d = clamp((n1[i] - .42) * 2.4) * dirt + (1 - t) * .2; const a = col(rn2[k], q);
    const crack = Math.abs(n2[i] - .5) < .006 && rn2[k] > .82 ? .6 : 0;
    if (broken) { const g = .34 + n3[i] * .1; o.r = g; o.g = g * .95; o.b = g * .86; o.h = -.9 + n2[i] * .8; o.k = .95; return; }
    const m = (1 - d * .55) * (1 - crack * .6), gr = grout * (1 - dirt * .5 * n1[i]);
    o.r = lerp(gr, a[0] * m, t); o.g = lerp(gr * .95, a[1] * m, t); o.b = lerp(gr * .84, a[2] * m, t);
    o.h = t * .8 + (q - .5) * wav * (fu - .5) * 6 + (rn2[k] - .5) * wav * (fv - .5) * 6 + n2[i] * .05 - crack * .3;
    o.k = lerp(.92, rough + d * .45 + n2[i] * .1, t);
  }, 1.5);
}
export function makeTextures() {
  const X = {};
  X.green = tiles({ nx: 8, ny: 16, gap: .0022, seed: 11, grout: .17, rough: .12, off: .5, col: (a, b) => { const l = .75 + a * .5; return [.1 * l + b * .03, .215 * l, .17 * l]; }, dirt: .6 });
  X.cream = tiles({ nx: 8, ny: 16, gap: .0022, seed: 23, grout: .24, rough: .16, off: .5, col: a => { const l = .88 + a * .2; return [.62 * l, .57 * l, .44 * l]; }, dirt: .7 });
  X.white = tiles({ nx: 10, ny: 10, gap: .003, seed: 31, grout: .2, rough: .14, col: a => { const l = .88 + a * .16; return [.6 * l, .64 * l, .62 * l]; }, dirt: .9, chip: .06 });
  X.whitef = tiles({ nx: 20, ny: 20, gap: .003, seed: 37, grout: .14, rough: .3, col: a => { const l = .8 + a * .3; return [.4 * l, .42 * l, .4 * l]; }, dirt: 1, chip: .05 });
  { const w = worley(56, 5), n = fbm(4, 5, 41), f = noise(256, 6); // Granitplatten
    X.granite = surface((x, y, i, o) => { const u = x / S * 3, v = y / S * 3, fu = u % 1, fv = v % 1, e = Math.min(fu, 1 - fu, fv, 1 - fv), t = smooth(.006, .016, e), k = w.ci[i], d = clamp((n[i] - .4) * 2.2), g = (.2 + (k > .72 ? .16 : k < .2 ? -.09 : k * .06) + f[i] * .05) * (1 - d * .4) * (.92 + ((u | 0) * 7 + (v | 0) * 5) % 4 * .04); o.r = g * 1.04 * (.35 + .65 * t); o.g = g * (.35 + .65 * t); o.b = g * .94 * (.35 + .65 * t); o.h = t * .5 + f[i] * .05 + n[i] * .1; o.k = .42 + d * .3 + (1 - t) * .3; }, 1.2); }
  const conc = (seed, br, boards) => { const a = fbm(3, 6, seed), b = fbm(20, 4, seed + 3), f = noise(256, seed + 8), w = worley(18, seed), c = noise(6, seed + 12), c2 = noise(24, seed + 14);
    return surface((x, y, i, o) => { const hole = w.f1[i] < .09 + w.ci[i] * .05 && w.ci[i] > .55 ? 1 : 0, bd = boards ? smooth(0, .02, Math.min(y / S * 4 % 1, 1 - y / S * 4 % 1)) : 1, cr = Math.abs(c[i] + c2[i] * .25 - .62) < .0035 ? 1 : 0, g = br * (.62 + a[i] * .6 + (b[i] - .5) * .35 + (f[i] - .5) * .12) * (1 - hole * .45) * (.75 + .25 * bd) * (1 - cr * .6); o.r = g * 1.02; o.g = g; o.b = g * .93; o.h = b[i] * .5 + a[i] * .4 + f[i] * .07 - hole * .5 + bd * .25 - cr * .5; o.k = .72 + b[i] * .2; }, 2); };
  X.concrete = conc(51, .3, false); X.tunnel = conc(61, .19, true); X.plaster = conc(71, .42, false);
  { const a = fbm(3, 6, 81), b = fbm(24, 4, 84), f = noise(256, 87), m = fbm(6, 5, 90); // gestrichene Betriebsgänge, abblätternd
    X.paint = surface((x, y, i, o) => { const p = m[i] + (b[i] - .5) * .5, t = smooth(.735, .75, p), rim = smooth(.71, .738, p) * (1 - t), g = .22 + a[i] * .2 + f[i] * .05; const pr = .33, pg = .355, pb = .29, s = .75 + a[i] * .4; o.r = lerp(pr * s, g, t) + rim * .08; o.g = lerp(pg * s, g * .96, t) + rim * .08; o.b = lerp(pb * s, g * .86, t) + rim * .07; o.h = (1 - t) * .55 + b[i] * .2 + f[i] * .05; o.k = lerp(.45, .92, t) + b[i] * .1; }, 2); }
  { const a = fbm(3, 5, 101), b = fbm(32, 3, 104), f = noise(256, 107), sc = noise(3, 109); // Linoleum
    X.lino = surface((x, y, i, o) => { const u = x / S * 4, v = y / S * 4, e = Math.min(u % 1, 1 - u % 1, v % 1, 1 - v % 1), t = smooth(.003, .012, e), ck = ((u | 0) + (v | 0)) & 1, g = (ck ? .2 : .145) + (b[i] - .5) * .08 + (f[i] - .5) * .05, d = clamp((a[i] - .4) * 2); o.r = g * 1.03 * (1 - d * .5) * (.4 + .6 * t); o.g = g * (1 - d * .5) * (.4 + .6 * t); o.b = g * .88 * (1 - d * .55) * (.4 + .6 * t); o.h = t * .4 + a[i] * .3 + f[i] * .03; o.k = .32 + d * .5 + sc[i] * .1; }, 1); }
  { const w = worley(26, 121), f = noise(256, 122), a = fbm(4, 4, 123);
    X.ballast = surface((x, y, i, o) => { const e = w.f2[i] - w.f1[i], t = smooth(.02, .3, e), g = (.07 + w.ci[i] * .13) * (.25 + .75 * t) * (.7 + a[i] * .6) + f[i] * .02; o.r = g * 1.12; o.g = g; o.b = g * .88; o.h = t * 1.6 + (w.ci[i] - .5) * .9 - w.f1[i] * .5; o.k = .9; }, 2.4); }
  const metal = (seed, r, g, b, rust, k0) => { const a = fbm(4, 5, seed), c = fbm(18, 4, seed + 4), f = noise(256, seed + 7); return surface((x, y, i, o) => { const p = a[i] * .6 + c[i] * .4, t = smooth(1 - rust - .03, 1 - rust + .03, p), l = .8 + a[i] * .35 + (f[i] - .5) * .08; o.r = lerp(r * l, .2 + c[i] * .12, t); o.g = lerp(g * l, .095 + c[i] * .06, t); o.b = lerp(b * l, .05, t); o.h = t * .4 * c[i] + f[i] * .03 + a[i] * .08; o.k = lerp(k0 + c[i] * .12, .95, t); o.m = lerp(.25, 0, t); }, 2); };
  X.locker = metal(131, .2, .27, .27, .42, .38); X.steel = metal(141, .27, .27, .27, .4, .35); X.dark = metal(151, .036, .036, .04, .3, .5); X.car = metal(161, .5, .43, .3, .3, .25); X.carred = metal(171, .3, .06, .045, .3, .25); X.yellow = metal(181, .55, .36, .04, .42, .5);
  { const n = fbm(3, 5, 191), f = noise(256, 193), g2 = lattice(16, 5); X.wood = surface((x, y, i, o) => { const v = y / S * 5, r = v | 0, e = Math.min(v % 1, 1 - v % 1), t = smooth(.02, .07, e), gr = Math.sin((y / S * 90 + n[i] * 22 + g2[r] * 40)) * .5 + .5, l = (.75 + g2[r] * .4) * (.75 + gr * .25 + f[i] * .1) * (.3 + .7 * t); o.r = .27 * l; o.g = .15 * l; o.b = .075 * l; o.h = t * .7 + gr * .12; o.k = .5 + gr * .2; }, 2); }
  { const f = noise(256, 201), a = fbm(6, 4, 203); X.cloth = surface((x, y, i, o) => { const w = Math.sin((x + y) * 1.5708) * .5 + Math.sin(x * 1.5708) * .3, l = .62 + a[i] * .65 + w * .05 + f[i] * .16; o.r = o.g = o.b = .5 * l; o.h = w * .035 + a[i] * .9 + f[i] * .05; o.k = .75 + f[i] * .15; }, 1.5); }
  { const a = fbm(8, 5, 211), v = noise(10, 213), v2 = noise(26, 215), f = noise(256, 217); X.skin = surface((x, y, i, o) => { const ve = smooth(.03, 0, Math.abs(v[i] + v2[i] * .3 - .62)), l = .8 + a[i] * .35 - ve * .2; o.r = .56 * l; o.g = .56 * l; o.b = .51 * l + ve * .03; o.h = a[i] * .7 + ve * .25 + f[i] * .1; o.k = .3 + a[i] * .25; }, 1.6); }
  return X;
}
export function grimeTexture() { // Schmutz im Weltmaßstab: R grob, G fein, B Pfützen
  const a = fbm(4, 6, 301), b = fbm(9, 5, 305), c = fbm(3, 5, 309), d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { d[i * 4] = clamp((a[i] - .25) * 2) * 255; d[i * 4 + 1] = clamp((b[i] - .25) * 2) * 255; d[i * 4 + 2] = clamp((c[i] - .25) * 2) * 255; d[i * 4 + 3] = 255; }
  const t = new T.DataTexture(d, S, S); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.userData = { g, c }; return t; }
