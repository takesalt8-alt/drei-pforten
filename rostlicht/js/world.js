// Die Levelwelt: Zellenraster (2 m), Höhen, Rampen, Körper, Lichtkarte, Strahltests und Wegsuche.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, rng, lerp } from './util.js';
import { Kit } from './kit.js';
import { U, gfx, worldMat, glowMat, LM_SCALE } from './gfx.js';
import { THEMES, leaf } from './themes.js';
import { PROPS } from './props.js';

export const CS = 2;               // Zellgröße in Metern
export const STEP = 0.62;          // so hohe Stufen geht man einfach hoch
const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];
const ROT = [0, -Math.PI / 2, Math.PI, Math.PI / 2];   // Wand in Richtung N,E,S,W: Drehung, sodass +z in den Raum zeigt
const CUTROT = [0, Math.PI / 4, -Math.PI / 4, -Math.PI * 3 / 4, Math.PI * 3 / 4];
const CUTDIR = [[], [0, 3], [0, 1], [2, 1], [2, 3]];
const CH = 8;
export const lin = hex => [((hex >> 16 & 255) / 255) ** 2.2, ((hex >> 8 & 255) / 255) ** 2.2, ((hex & 255) / 255) ** 2.2];

// Lampenlicht leicht entsättigen, damit Material- und Gegnerfarben lesbar bleiben
const soft = c => { const l = (c[0] + c[1] + c[2]) / 3; return c.map(v => v * .74 + l * .34); };
export class World {
  constructor(W, D, theme, seed = 1) {
    this.W = W; this.D = D; this.th = THEMES[theme]; this.themeName = theme; this.r = rng(seed * 7919 + 13);
    const n = W * D; this.n = n;
    this.solid = new Uint8Array(n).fill(1); this.f = new Float32Array(n); this.fb = new Float32Array(n); this.c = new Float32Array(n).fill(4);
    this.ramp = new Int8Array(n).fill(-1); this.cut = new Uint8Array(n); this.ft = new Uint8Array(n); this.ct = new Uint8Array(n); this.pit = new Uint8Array(n);
    this.wt = new Uint8Array(n); this.nolamp = new Uint8Array(n); this.room = new Int16Array(n).fill(-1); this.rooms = [];
    this.win = new Map(); this.lights = []; this.prisms = []; this.lists = Array.from({ length: n }, () => null);
    this.props = []; this.rails = new Set(); this.halos = []; this.meshes = []; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false;
    this.stamp = 0; this.navDirty = true; this.deco = [];
  }
  i(x, z) { return x < 0 || z < 0 || x >= this.W || z >= this.D ? -1 : z * this.W + x; }
  each(x, z, w, d, f) { for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) { const k = this.i(i, j); if (k >= 0) f(k, i, j); } }
  // ---------- Bauanweisungen (Zellkoordinaten) ----------
  room_(x, z, w, d, o = {}) {
    const id = this.rooms.length, f = o.f || 0, c = f + (o.h || 4), cu = o.cut || 0;
    this.rooms.push({ x, z, w, d, o, f, c });
    this.each(x, z, w, d, (k, i, j) => {
      this.solid[k] = 0; this.f[k] = this.fb[k] = f; this.c[k] = c; this.ramp[k] = -1; this.cut[k] = 0; this.room[k] = id; this.pit[k] = 0;
      this.ft[k] = o.floor || 0; this.ct[k] = o.ceil || 0; this.wt[k] = o.wall || 0;
      if (cu) {
        const a = i - x, b = j - z, A = x + w - 1 - i, B = z + d - 1 - j;
        const t = [[a + b, 1], [A + b, 2], [A + B, 3], [a + B, 4]];
        for (const [s, q] of t) { if (s < cu - 1) this.solid[k] = 1; else if (s === cu - 1) this.cut[k] = q; }
      }
    });
    if (o.lamp !== false) {
      const st = o.step || 3, nx = Math.max(1, Math.round(w / st)), nz = Math.max(1, Math.round(d / st));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const lx = x + (a + 0.5) * w / nx, lz = z + (b + 0.5) * d / nz, k = this.i(lx | 0, lz | 0); if (this.solid[k]) continue;
        this.lamp(lx, lz, { col: Array.isArray(o.lamp) ? o.lamp[(a + b) % o.lamp.length] : o.lamp, i: o.li, r: o.lr, kind: o.lk });
      }
    }
    return id;
  }
  solid_(x, z, w = 1, d = 1) { this.each(x, z, w, d, k => { this.solid[k] = 1; }); }
  raise(x, z, w, d, f, o = {}) { this.each(x, z, w, d, k => { this.f[k] = this.fb[k] = f; this.ramp[k] = -1; if (o.floor !== undefined) this.ft[k] = o.floor; if (o.c) this.c[k] = o.c; }); }
  floor_(x, z, w, d, t) { this.each(x, z, w, d, k => { this.ft[k] = t; }); }
  ceil_(x, z, w, d, c, t) { this.each(x, z, w, d, k => { this.c[k] = c; if (t !== undefined) this.ct[k] = t; }); }
  // Abgrund/Becken: kind 5 = Flüssigkeit
  pit_(x, z, w, d, depth = 2.2) { this.each(x, z, w, d, k => { this.f[k] = this.fb[k] = -depth; this.pit[k] = 1; this.ft[k] = 5; this.ramp[k] = -1; }); }
  ramp_(x, z, w, d, dir, h0, h1) {
    const len = dir % 2 ? w : d;
    this.each(x, z, w, d, (k, i, j) => {
      const s = dir === 0 ? z + d - 1 - j : dir === 2 ? j - z : dir === 1 ? i - x : x + w - 1 - i;
      this.solid[k] = 0; this.f[k] = h0 + (h1 - h0) * s / len; this.fb[k] = h0 + (h1 - h0) * (s + 1) / len; this.ramp[k] = dir; this.pit[k] = 0; this.cut[k] = 0;
    });
  }
  window_(x, z, dir, n = 1) { for (let q = 0; q < n; q++) { const i = x + (dir % 2 ? 0 : q), j = z + (dir % 2 ? q : 0); this.win.set(this.i(i, j) * 4 + dir, 1); } }
  rail(x, z, dir, n = 1) { for (let q = 0; q < n; q++) { const i = x + (dir % 2 ? 0 : q), j = z + (dir % 2 ? q : 0); this.rails.add(this.i(i, j) * 4 + dir); } }
  lamp(x, z, o = {}) {
    const k = this.i(x | 0, z | 0); if (k < 0) return; const th = this.th, col = o.col ?? th.lamp, kind = o.kind || (this.ct[k] === 1 ? 'hang' : 'ceil');
    const y = o.y !== undefined ? this.f[k] + o.y : Math.min(this.c[k] - 0.25, this.f[k] + 5.2);
    const L = { x: x * CS, z: z * CS, y, col, i: o.i || 1.6, r: o.r || 9.5, kind, shaft: o.shaft !== false, dir: o.dir };
    this.lights.push(L); return L;
  }
  // Einrichtungsgegenstand; Koordinaten in Zellen, Drehung in Vierteln oder Bogenmaß
  prop(name, x, z, rot = 0, o = {}) {
    const P = PROPS[name]; if (!P) throw new Error('Prop fehlt: ' + name);
    const X = x * CS, Z = z * CS, k = this.i(x | 0, z | 0), y = o.y ?? (k >= 0 ? this.heightAt(X, Z) : 0), a = rot * Math.PI / 2, s = o.s || 1;
    const p = { name, x: X, y, z: Z, a, s, o, seed: (this.r() * 1e6) | 0, P }; this.props.push(p);
    const cols = P.col ? (typeof P.col === 'function' ? P.col(o) : P.col) : [];
    for (const c of cols) {
      const ca = Math.cos(a), sa = Math.sin(a), px = X + (c.x || 0) * s * ca + (c.z || 0) * s * sa, pz = Z - (c.x || 0) * s * sa + (c.z || 0) * s * ca;
      const q = c.r ? this.addCyl(px, pz, c.r * s, y + (c.y || 0) * s, y + c.h * s) : this.addBox(px, pz, c.w / 2 * s, c.d / 2 * s, a, y + (c.y || 0) * s, y + c.h * s);
      if (c.noshade) q.noshade = 1; (p.prisms ||= []).push(q);
    }
    if (P.light) { const l = P.light; const ca = Math.cos(a), sa = Math.sin(a); this.lights.push({ x: X + (l.x || 0) * ca + (l.z || 0) * sa, z: Z - (l.x || 0) * sa + (l.z || 0) * ca, y: y + l.y * s, col: o.col || this.th[l.col] || l.col, i: (o.li || l.i), r: l.r, kind: 'none' }); }
    return p;
  }
  // ---------- Kollisionskörper ----------
  addPoly(pts, y0, y1, o = {}) {
    let ax = 1e9, az = 1e9, bx = -1e9, bz = -1e9; for (const p of pts) { ax = Math.min(ax, p[0]); bx = Math.max(bx, p[0]); az = Math.min(az, p[1]); bz = Math.max(bz, p[1]); }
    // Reihenfolge so, dass Außennormalen stimmen
    let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) pts = pts.slice().reverse();
    const E = pts.map((a, i) => { const b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, a[0], a[1], b[0], b[1]]; });
    return this._add({ E, y0, y1, ax, az, bx, bz, on: true, ...o });
  }
  addBox(x, z, hx, hz, a, y0, y1, o) { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => [x + u * c + v * s, z - u * s + v * c]; return this.addPoly([q(-hx, -hz), q(hx, -hz), q(hx, hz), q(-hx, hz)], y0, y1, o); }
  addCyl(x, z, r, y0, y1, o) { return this._add({ r, x, z, y0, y1, ax: x - r, bx: x + r, az: z - r, bz: z + r, on: true, ...o }); }
  _add(p) {
    p.id = this.prisms.length; this.prisms.push(p);
    const pad = 0.05, x0 = Math.floor((p.ax - pad) / CS), x1 = Math.floor((p.bx + pad) / CS), z0 = Math.floor((p.az - pad) / CS), z1 = Math.floor((p.bz + pad) / CS);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const k = this.i(i, j); if (k >= 0) (this.lists[k] ||= []).push(p); }
    this.navDirty = true; return p;
  }
  setOn(p, on) { if (p.on !== on) { p.on = on; this.navDirty = true; } }
  heightAt(x, z) { const k = this.i(Math.floor(x / CS), Math.floor(z / CS)); return k < 0 ? 0 : this.hk(k, x, z); }
  hk(k, x, z) {
    const r = this.ramp[k]; if (r < 0) return this.f[k];
    const u = x / CS - Math.floor(x / CS), v = z / CS - Math.floor(z / CS), t = r === 0 ? 1 - v : r === 1 ? u : r === 2 ? v : 1 - u; return this.f[k] + (this.fb[k] - this.f[k]) * t;
  }
  inside(p, x, z, m = 0) { if (p.r) { const a = x - p.x, b = z - p.z, R = p.r + m; return a * a + b * b < R * R; } for (const e of p.E) if ((x - e[2]) * e[0] + (z - e[3]) * e[1] > m) return false; return true; }
  // höchster Boden unter den Füßen
  ground(x, z, y) {
    const k = this.i(Math.floor(x / CS), Math.floor(z / CS)); if (k < 0 || this.solid[k]) return y; let h = this.hk(k, x, z); const l = this.lists[k];
    if (l) for (const p of l) if (p.on && p.y1 > h && p.y1 <= y + STEP && this.inside(p, x, z)) h = p.y1; return h;
  }
  ceilAt(x, z) { const k = this.i(Math.floor(x / CS), Math.floor(z / CS)); return k < 0 ? 0 : this.c[k]; }
  // Kreis aus der Welt schieben. e: {x,z}, y Füße, h Höhe
  resolve(e, r, y, h, noDrop) {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      let moved = false; const x0 = Math.floor((e.x - r) / CS), x1 = Math.floor((e.x + r) / CS), z0 = Math.floor((e.z - r) / CS), z1 = Math.floor((e.z + r) / CS); const st = ++this.stamp;
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const k = this.i(i, j), ax = i * CS, az = j * CS; let block = k < 0 || this.solid[k];
        const nx = clamp(e.x, ax, ax + CS), nz = clamp(e.z, az, az + CS);
        if (!block) { const fh = this.hk(k, clamp(nx, ax + .001, ax + CS - .001), clamp(nz, az + .001, az + CS - .001)); block = fh > y + STEP || this.c[k] < y + h || (noDrop && (this.pit[k] || fh < y - 1.1)); }
        if (block) {
          let dx = e.x - nx, dz = e.z - nz, d = dx * dx + dz * dz;
          if (d < r * r) {
            if (d > 1e-8) { d = Math.sqrt(d); e.x = nx + dx / d * r; e.z = nz + dz / d * r; }
            else { const l = e.x - ax, R = ax + CS - e.x, t = e.z - az, b = az + CS - e.z, m = Math.min(l, R, t, b); if (m === l) e.x = ax - r; else if (m === R) e.x = ax + CS + r; else if (m === t) e.z = az - r; else e.z = az + CS + r; }
            moved = true;
          }
        }
        if (k >= 0 && this.lists[k]) for (const p of this.lists[k]) {
          if (!p.on || p.st === st || p.y1 <= y + STEP || p.y0 >= y + h || (p.only && p.only !== (noDrop ? 'e' : 'p'))) continue; p.st = st;
          if (this.push(p, e, r)) moved = true;
        }
      }
      if (!moved) break; hit = true;
    } return hit;
  }
  push(p, e, r) {
    if (p.r) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz), R = p.r + r; if (d >= R) return false; if (d < 1e-5) { e.x += R; return true; } e.x = p.x + dx / d * R; e.z = p.z + dz / d * R; return true; }
    let best = -1e9, bi = null; for (const q of p.E) { const s = (e.x - q[2]) * q[0] + (e.z - q[3]) * q[1]; if (s > r) return false; if (s > best) { best = s; bi = q; } }
    if (best <= 0) { e.x += bi[0] * (r - best); e.z += bi[1] * (r - best); return true; }
    const vx = bi[4] - bi[2], vz = bi[5] - bi[3], t = clamp(((e.x - bi[2]) * vx + (e.z - bi[3]) * vz) / (vx * vx + vz * vz), 0, 1), px = bi[2] + vx * t, pz = bi[3] + vz * t, dx = e.x - px, dz = e.z - pz, d = Math.hypot(dx, dz);
    if (d >= r) return false; if (d < 1e-6) { e.x += bi[0] * r; e.z += bi[1] * r; } else { e.x = px + dx / d * r; e.z = pz + dz / d * r; } return true;
  }
  // Strahl; liefert {t,nx,ny,nz,p}. mode: 0 Kugeln, 1 Sicht (Geländer/Glas durchlässig)
  ray(ox, oy, oz, dx, dy, dz, max, mode = 0, out = RH) {
    out.t = max; out.nx = -dx; out.ny = -dy; out.nz = -dz; out.p = null; out.hit = false; out.sky = false;
    let i = Math.floor(ox / CS), j = Math.floor(oz / CS), t0 = 0; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(dx) > 1e-9 ? 1 / dx : 1e18, iz = Math.abs(dz) > 1e-9 ? 1 / dz : 1e18;
    let tx = Math.abs(dx) > 1e-9 ? ((dx > 0 ? (i + 1) * CS : i * CS) - ox) * ix : 1e18, tz = Math.abs(dz) > 1e-9 ? ((dz > 0 ? (j + 1) * CS : j * CS) - oz) * iz : 1e18; const ddx = Math.abs(ix) * CS, ddz = Math.abs(iz) * CS;
    let fx = 0, fz = 0; const st = ++this.stamp;
    for (let g = 0; g < 200; g++) {
      const k = this.i(i, j), t1 = Math.min(tx, tz, max);
      const hitSide = () => { if (t0 < out.t) { out.t = t0; out.nx = fx; out.ny = 0; out.nz = fz; out.hit = true; out.p = null; } };
      if (k < 0 || this.solid[k]) { hitSide(); return out; }
      const l = this.lists[k]; if (l) for (const p of l) { if (!p.on || p.st === st || (mode === 1 && p.see) || p.nobullet) continue; p.st = st; this.rayPrism(p, ox, oy, oz, dx, dy, dz, out); }
      const y0 = oy + dy * t0, y1 = oy + dy * t1; let h0, h1;
      if (this.ramp[k] < 0) h0 = h1 = this.f[k]; else { const e = 1e-4 * (1 + t0); h0 = this.hkc(k, i, j, ox + dx * t0, oz + dz * t0); h1 = this.hkc(k, i, j, ox + dx * t1, oz + dz * t1); void e; }
      if (y0 < h0 - 0.002 && t0 > 0) { hitSide(); return out; }
      if (y1 < h1) { const t = t0 + (t1 - t0) * clamp((y0 - h0) / ((y0 - h0) - (y1 - h1) || 1), 0, 1); if (t < out.t) { out.t = t; out.nx = 0; out.ny = 1; out.nz = 0; out.hit = true; out.p = null; } return out; }
      const c = this.c[k]; if (y0 > c + 0.002 && t0 > 0) { hitSide(); return out; }
      if (y1 > c) { const t = (c - oy) / dy; if (t < out.t) { out.t = t; out.nx = 0; out.ny = -1; out.nz = 0; out.hit = true; out.p = null; out.sky = this.ct[k] === 1; } return out; }
      if (out.t <= t1) return out; if (t1 >= max) return out;
      if (tx < tz) { t0 = tx; tx += ddx; i += sx; fx = -sx; fz = 0; } else { t0 = tz; tz += ddz; j += sz; fx = 0; fz = -sz; }
    } return out;
  }
  hkc(k, i, j, x, z) { const r = this.ramp[k], u = clamp(x / CS - i, 0, 1), v = clamp(z / CS - j, 0, 1), t = r === 0 ? 1 - v : r === 1 ? u : r === 2 ? v : 1 - u; return this.f[k] + (this.fb[k] - this.f[k]) * t; }
  rayPrism(p, ox, oy, oz, dx, dy, dz, out) {
    let a = 0, b = out.t, nx = 0, ny = 0, nz = 0;
    if (Math.abs(dy) < 1e-9) { if (oy < p.y0 || oy > p.y1) return; } else { let t1 = (p.y0 - oy) / dy, t2 = (p.y1 - oy) / dy, n = -1; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; n = 1; } if (t1 > a) { a = t1; ny = n; } if (t2 < b) b = t2; if (a > b) return; }
    if (p.r) {
      const X = ox - p.x, Z = oz - p.z, A = dx * dx + dz * dz, B = X * dx + Z * dz, C = X * X + Z * Z - p.r * p.r;
      if (A < 1e-9) { if (C > 0) return; } else { const D = B * B - A * C; if (D < 0) return; const s = Math.sqrt(D), t1 = (-B - s) / A, t2 = (-B + s) / A; if (t1 > a) { a = t1; nx = (X + dx * t1) / p.r; nz = (Z + dz * t1) / p.r; ny = 0; } if (t2 < b) b = t2; }
    } else for (const e of p.E) {
      const dn = dx * e[0] + dz * e[1], dd = (ox - e[2]) * e[0] + (oz - e[3]) * e[1];
      if (Math.abs(dn) < 1e-9) { if (dd > 0) return; } else { const t = -dd / dn; if (dn < 0) { if (t > a) { a = t; nx = e[0]; nz = e[1]; ny = 0; } } else if (t < b) b = t; } if (a > b) return;
    }
    if (a > b || a <= 0 || a >= out.t) return; out.t = a; out.nx = nx; out.ny = ny; out.nz = nz; out.p = p; out.hit = true;
  }
  los(ax, ay, az, bx, by, bz) { let dx = bx - ax, dy = by - ay, dz = bz - az; const d = Math.hypot(dx, dy, dz); if (d < 0.01) return true; dx /= d; dy /= d; dz /= d; return !this.ray(ax, ay, az, dx, dy, dz, d, 1, RL).hit; }
  // ---------- Wegsuche (1-m-Raster) ----------
  buildNav() {
    const NW = this.NW = this.W * 2, ND = this.ND = this.D * 2, n = NW * ND; if (!this.nh) { this.nh = new Float32Array(n); this.clr = new Uint8Array(n); this.fld = new Uint16Array(n); }
    const nh = this.nh; for (let j = 0; j < ND; j++) for (let i = 0; i < NW; i++) {
      const q = j * NW + i, x = i + 0.5, z = j + 0.5, k = (j >> 1) * this.W + (i >> 1); nh[q] = NaN; if (this.solid[k] || this.pit[k]) continue;
      let h = this.hk(k, x, z), ok = true; const l = this.lists[k]; if (l) for (const p of l) { if (!p.on || p.only === 'p') continue; if (p.y1 <= h + STEP) { if (p.y1 > h && this.inside(p, x, z)) h = p.y1; } else if (p.y0 < h + 1.7 && this.inside(p, x, z, 0.34)) { ok = false; break; } } if (ok) nh[q] = h;
    }
    // gesperrte Kanten: dünne Körper (Geländer, Glas) zwischen zwei Knoten. Bit 1 nach Osten, Bit 2 nach Süden
    const eb = this.eb ||= new Uint8Array(n); eb.fill(0);
    for (const p of this.prisms) { if (!p.on || p.only === 'p') continue; const i0 = Math.max(0, Math.floor(p.ax) - 1), i1 = Math.min(NW - 2, Math.floor(p.bx) + 1), j0 = Math.max(0, Math.floor(p.az) - 1), j1 = Math.min(ND - 2, Math.floor(p.bz) + 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * NW + i, h = nh[q]; if (h !== h || p.y1 <= h + STEP || p.y0 >= h + 1.7) continue; if (this.inside(p, i + 1, j + .5, .12) || this.inside(p, i + .8, j + .5, .12) || this.inside(p, i + 1.2, j + .5, .12)) eb[q] |= 1; if (this.inside(p, i + .5, j + 1, .12) || this.inside(p, i + .5, j + .8, .12) || this.inside(p, i + .5, j + 1.2, .12)) eb[q] |= 2; } }
    const clr = this.clr; for (let q = 0; q < n; q++) clr[q] = nh[q] === nh[q] ? 9 : 0;
    const ok = (a, b) => b >= 0 && b < n && clr[b] && Math.abs(nh[a] - nh[b]) < 0.52 && !this.cutE(a, b);
    for (let j = 0; j < ND; j++) for (let i = 0; i < NW; i++) { const q = j * NW + i; if (clr[q] && (!i || !j || i === NW - 1 || j === ND - 1 || !ok(q, q - 1) || !ok(q, q + 1) || !ok(q, q - NW) || !ok(q, q + NW))) clr[q] = 1; }
    for (let j = 1; j < ND; j++) for (let i = 1; i < NW - 1; i++) { const q = j * NW + i; if (clr[q]) clr[q] = Math.min(clr[q], clr[q - 1] + 1, clr[q - NW] + 1, clr[q - NW - 1] + 1, clr[q - NW + 1] + 1); }
    for (let j = ND - 2; j >= 0; j--) for (let i = NW - 2; i > 0; i--) { const q = j * NW + i; if (clr[q]) clr[q] = Math.min(clr[q], clr[q + 1] + 1, clr[q + NW] + 1, clr[q + NW + 1] + 1, clr[q + NW - 1] + 1); }
    this.navDirty = false; this.navVer = (this.navVer || 0) + 1;
  }
  // Kante zwischen Nachbarknoten gesperrt? (gerade Nachbarn)
  cutE(a, b) { const d = b - a, eb = this.eb; return d === 1 ? eb[a] & 1 : d === -1 ? eb[b] & 1 : d === this.NW ? eb[a] & 2 : d === -this.NW ? eb[b] & 2 : 0; }
  node(x, z) { const i = clamp(Math.floor(x), 0, this.NW - 1), j = clamp(Math.floor(z), 0, this.ND - 1); return j * this.NW + i; }
  nearNode(x, z, y, R = 3) {
    let b = -1, bd = 1e9; const ci = Math.floor(x), cj = Math.floor(z);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i >= this.NW || j >= this.ND) continue; const q = j * this.NW + i; if (!this.clr[q]) continue; const d = (i + .5 - x) ** 2 + (j + .5 - z) ** 2 + (y === undefined ? 0 : (this.nh[q] - y) ** 2 * 4); if (d < bd) { bd = d; b = q; } } return b;
  }
  // Entfernungsfeld ab Ziel (Zehntelmeter); minClr für breite Gegner
  field(x, z, y, max = 60000, out = this.fld, minClr = 1) {
    if (this.navDirty) this.buildNav(); out.fill(65535); const s = this.nearNode(x, z, y); if (s < 0) return out; const NW = this.NW, nh = this.nh, clr = this.clr, B = Array.from({ length: 16 }, () => []); out[s] = 0; B[0].push(s); let cur = 0, left = 1;
    const nb = [-1, 1, -NW, NW, -NW - 1, -NW + 1, NW - 1, NW + 1], co = [10, 10, 10, 10, 14, 14, 14, 14];
    while (left > 0) {
      const b = B[cur & 15]; while (b.length) {
        const q = b.pop(); left--; if (out[q] !== cur) continue; if (cur >= max) continue;
        for (let e = 0; e < 8; e++) {
          const w = q + nb[e]; if (w < 0 || w >= clr.length || clr[w] < minClr && cur > 30) continue; if (!clr[w] || Math.abs(nh[w] - nh[q]) > 0.52 || e < 4 && this.cutE(q, w)) continue;
          if (e > 3) { const a = e === 4 ? -1 : e === 5 ? 1 : e === 6 ? -1 : 1, c = e < 6 ? -NW : NW; if (!clr[q + a] || !clr[q + c] || Math.abs(nh[q + a] - nh[q]) > .52 || Math.abs(nh[q + c] - nh[q]) > .52 || this.cutE(q, q + a) || this.cutE(q, q + c) || this.cutE(q + a, w) || this.cutE(q + c, w)) continue; }
          const nd = cur + co[e] - (co[e] > 14 ? 0 : 0) + (clr[w] === 1 ? 1 : 0); if (nd < out[w]) { out[w] = nd; B[nd & 15].push(w); left++; }
        }
      } cur++; if (cur > 64000) break;
    } return out;
  }
  // gerade Strecke von (x,z) bis zur Zelle b ohne Stufe, Kante oder Hindernis
  freeLine(x, z, b) {
    const NW = this.NW, tx = b % NW + .5, tz = Math.floor(b / NW) + .5, n = Math.ceil(Math.hypot(tx - x, tz - z) / .25), cl = this.clr, nh = this.nh, bad = (a, c) => !cl[c] || Math.abs(nh[a] - nh[c]) > .4 || this.cutE(a, c); let q = this.node(x, z); if (q < 0) return false;
    for (let i = 1; i <= n; i++) { const X = Math.floor(x + (tx - x) * i / n), Z = Math.floor(z + (tz - z) * i / n), w = Z * NW + X; if (w === q) continue; const h = Z * NW + q % NW, v = Math.floor(q / NW) * NW + X; if (h !== q && v !== q ? bad(q, h) || bad(q, v) || bad(h, w) || bad(v, w) : bad(q, w)) return false; q = w; } return true;
  }
  // nächster Wegpunkt bergab im Feld
  descend(fld, x, z, y, res, ahead = 2) {
    let q = this.nearNode(x, z, y, 2); if (q < 0 || fld[q] === 65535) return false; const NW = this.NW;
    for (let s = 0; s < ahead; s++) {
      let b = q, bv = fld[q]; const i = q % NW;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = i + di; if (ni < 0 || ni >= NW) continue; const w = q + dj * NW + di; if (w < 0 || w >= fld.length || fld[w] >= bv) continue; if (Math.abs(this.nh[w] - this.nh[q]) > .52) continue; if (di && dj && (fld[q + di] === 65535 || fld[q + dj * NW] === 65535)) continue; if (di && dj ? this.cutE(q, q + di) || this.cutE(q, q + dj * NW) || this.cutE(q + di, w) || this.cutE(q + dj * NW, w) : this.cutE(q, w)) continue; bv = fld[w]; b = w; }
      if (b === q || s && !this.freeLine(x, z, b)) break; q = b;
    } res.x = q % NW + 0.5; res.z = Math.floor(q / NW) + 0.5; res.d = fld[q]; return true;
  }
  pathTo(x, z, y, tx, tz, ty) { const f = this.field(tx, tz, ty, 60000, this._pf ||= new Uint16Array(this.W * this.D * 4)); const o = [], r = { x: 0, z: 0 }; let px = x, pz = z, py = y; for (let i = 0; i < 400; i++) { if (!this.descend(f, px, pz, py, r, 1)) break; if (r.x === px && r.z === pz) break; o.push([r.x, r.z]); px = r.x; pz = r.z; py = this.nh[this.node(px, pz)]; if (r.d === 0) break; } return o; }
  // ---------- Lichtkarte ----------
  bake() {
    const R = 2, w = this.W * CS * R, h = this.D * CS * R, n = w * h, H = new Float32Array(n), G = new Float32Array(n), open = new Uint8Array(n);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const q = j * w + i, k = (j >> 2) * this.W + (i >> 2), x = (i + .5) / R, z = (j + .5) / R; if (this.solid[k]) { H[q] = 99; continue; }
      const c = this.cut[k]; if (c) { const u = x / CS % 1, v = z / CS % 1; if (c === 1 ? u + v < 1 : c === 2 ? (1 - u) + v < 1 : c === 3 ? u + v > 1 : u + (1 - v) < 1) { H[q] = 99; continue; } }
      G[q] = H[q] = this.pit[k] ? 0 : this.hk(k, x, z); open[q] = 1; const l = this.lists[k]; if (l) for (const p of l) if (p.on && !p.noshade && !p.tri && p.y0 < G[q] + 1 && p.y1 > H[q] && this.inside(p, x, z)) H[q] = p.y1;
    }
    const L = new Float32Array(n * 3), Dr = new Float32Array(n * 4);
    for (const s of this.lights) {
      const c = soft(lin(s.col)), x0 = Math.max(0, Math.floor((s.x - s.r) * R)), x1 = Math.min(w - 1, Math.ceil((s.x + s.r) * R)), z0 = Math.max(0, Math.floor((s.z - s.r) * R)), z1 = Math.min(h - 1, Math.ceil((s.z + s.r) * R));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const q = j * w + i; if (!open[q]) continue; const px = (i + .5) / R, pz = (j + .5) / R, dx = s.x - px, dz = s.z - pz, d2 = dx * dx + dz * dz; if (d2 > s.r * s.r) continue;
        const py = Math.max(G[q], H[q] < 90 && H[q] - G[q] < 1.5 ? H[q] : G[q]) + 0.7, dy = s.y - py, d = Math.sqrt(d2); let vis = 1;
        if (d > 0.6) { const st = Math.ceil(d * 2.6); let bl = 0; for (let a = 1; a < st; a++) { const t = a / st, X = ((px + dx * t) * R) | 0, Z = ((pz + dz * t) * R) | 0, hh = H[Z * w + X]; if (hh > py + dy * t + 0.05) { bl += hh > 90 ? 3 : 1; if (bl >= 3) break; } } vis = Math.max(0, 1 - bl / 3); }
        if (vis <= 0) continue; const at = 1 - d2 / (s.r * s.r), I = s.i * at * at * vis / (0.55 + d2 * 0.045), m = q * 3; L[m] += c[0] * I; L[m + 1] += c[1] * I; L[m + 2] += c[2] * I;
        const lum = I * (c[0] + c[1] + c[2]) * .33, dl = Math.hypot(dx, dy + .6, dz) || 1; Dr[q * 4] += dx / dl * lum; Dr[q * 4 + 1] += (dy + .6) / dl * lum; Dr[q * 4 + 2] += dz / dl * lum; Dr[q * 4 + 3] += lum;
      }
    }
    // Umgebungslicht: maskiertes Weichzeichnen als Streulicht
    const blur = (src, ch, rad) => { const t = new Float32Array(src.length); for (let pass = 0; pass < 2; pass++) { const st = pass ? w : 1, a = pass ? t.slice() : src; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; if (!open[q]) continue; let W = 0; const o = [0, 0, 0]; for (let e = -rad; e <= rad; e++) { const u = pass ? i : i + e, v = pass ? j + e : j; if (u < 0 || v < 0 || u >= w || v >= h) continue; const m = q + e * st; if (!open[m]) continue; W++; for (let c = 0; c < ch; c++) o[c] += a[m * ch + c]; } for (let c = 0; c < ch; c++) t[q * ch + c] = o[c] / W; } } return t; };
    const B1 = blur(blur(L, 3, 4), 3, 4);
    const A = new Uint8Array(n * 4), D = new Uint8Array(n * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const q = j * w + i; if (!open[q]) continue; let oc = 0, ct = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= w || v >= h) continue; const m = v * w + u; ct++; if (open[m] && H[m] < G[q] + 0.9) oc++; }
      for (let c = 0; c < 3; c++) A[q * 4 + c] = Math.min(255, Math.sqrt((L[q * 3 + c] * .85 + B1[q * 3 + c] * .5) / LM_SCALE) * 255); A[q * 4 + 3] = 255;
      const lu = Dr[q * 4 + 3] || 1; D[q * 4] = 127.5 + 127.5 * Dr[q * 4] / lu; D[q * 4 + 1] = 127.5 + 127.5 * (Dr[q * 4 + 3] ? Dr[q * 4 + 1] / lu : .7); D[q * 4 + 2] = 127.5 + 127.5 * Dr[q * 4 + 2] / lu; D[q * 4 + 3] = 255 * oc / ct;
    }
    const op = open.slice(); for (let it = 0; it < 3; it++) { const add = []; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = j * w + i; if (op[q]) continue; let c = 0; const s = [0, 0, 0, 0, 0, 0, 0, 0]; for (const e of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (op[q + e]) { c++; for (let a = 0; a < 4; a++) { s[a] += A[(q + e) * 4 + a]; s[a + 4] += D[(q + e) * 4 + a]; } } if (c) { for (let a = 0; a < 4; a++) { A[q * 4 + a] = s[a] / c; D[q * 4 + a] = s[a + 4] / c; } add.push(q); } } for (const q of add) op[q] = 1; }
    const T = d => { const t = new THREE.DataTexture(d, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.lm = T(A); this.ld = T(D); this.lmD = A; this.ldD = D; this.lmW = w; this.lmH = h;
  }
  // Helligkeit an einem Punkt (für die Waffe in der Hand)
  sample(x, z, out, dir) {
    const i = clamp((x * 2) | 0, 0, this.lmW - 1), j = clamp((z * 2) | 0, 0, this.lmH - 1), q = (j * this.lmW + i) * 4, A = this.lmD, D = this.ldD; const f = v => { v /= 255; return v * v * LM_SCALE; };
    out.set(f(A[q]), f(A[q + 1]), f(A[q + 2])); if (dir) dir.set(D[q] / 127.5 - 1, D[q + 1] / 127.5 - 1, D[q + 2] / 127.5 - 1); return out;
  }
  closed(x, z, dir) { const k = this.i(x, z); return k < 0 || this.solid[k] || CUTDIR[this.cut[k]].includes(dir); }
  // ---------- Geometrie ----------
  build(scene) {
    const th = this.th, r = this.r; this.mat = worldMat({ SWAY: 1 }); this.gmat = glowMat(); U.uFloor.value = th.floorStyle;
    const chunks = new Map(), ck = (x, z) => { const q = Math.floor(z / CH) * 1000 + Math.floor(x / CH); let c = chunks.get(q); if (!c) chunks.set(q, c = { k: new Kit(0.06), g: new Kit(0) }); return c; };
    // schräge Wände als Körper
    for (let z = 0; z < this.D; z++) for (let x = 0; x < this.W; x++) { const k = this.i(x, z), c = this.cut[k]; if (!c || this.solid[k]) continue; const a = [x * CS, z * CS], b = [(x + 1) * CS, z * CS], d = [(x + 1) * CS, (z + 1) * CS], e = [x * CS, (z + 1) * CS]; this.addPoly(c === 1 ? [a, b, e] : c === 2 ? [b, d, a] : c === 3 ? [d, e, b] : [e, a, d], -50, 50, { tri: 1 }); }
    for (let z = 0; z < this.D; z++) for (let x = 0; x < this.W; x++) {
      const k = this.i(x, z); if (this.solid[k]) continue; const { k: K, g: Gk } = ck(x, z), X = (x + .5) * CS, Z = (z + .5) * CS, f = this.f[k], c = this.c[k], room = this.rooms[this.room[k]];
      // Boden
      if (this.ramp[k] >= 0) { K.push().tr(X, f, Z).ry(ROT[this.ramp[k]]); th.stairs(K, this.fb[k] - f, r); K.pop(); }
      else {
        const t = this.ft[k]; K.color(th.floors[t] ?? th.floors[0]).type(t === 5 ? 5 : t === 3 ? 3 : t === 4 ? 4 : t === 2 ? 0 : 1); const y = f, p = K.jit; K.jit = t === 5 ? 0 : .03;
        const a = X - 1, b = X + 1, d = Z - 1, e = Z + 1; if (t === 4) { const H4 = (i, j) => (Math.sin(i * 12.9 + j * 78.2) * 43758.5 % 1 + 1) % 1 * .07, hh = [H4(x, z + 1), H4(x + 1, z + 1), H4(x + 1, z), H4(x, z)]; if (r.chance(.62)) { K.type(7); const n = 2 + (r() * 3 | 0), gx = (r() - .5) * 1.4, gz = (r() - .5) * 1.4; for (let q = 0; q < n; q++) leaf(K, X + gx + (r() - .5) * .3, y + .03, Z + gz + (r() - .5) * .3, r, r.pick([0x4f9a3e, 0x6ab04a, 0x3c7f3a, 0x86b84e]), .16 + r() * .2); K.type(4).color(r.pick([0x466f36, 0x4d7a3a, 0x3f6632])); } else K.color(r.pick([0x466f36, 0x4d7a3a, 0x54663a])); K.quad([a, y + hh[0], e], [b, y + hh[1], e], [b, y + hh[2], d], [a, y + hh[3], d]); } else K.quad([a, y, e], [b, y, e], [b, y, d], [a, y, d]); K.jit = p; K.type(0);
      }
      // Decke
      const ct = this.ct[k]; K.push().tr(X, c, Z); if (ct === 1) th.glass(K, x, z, r); else th.ceil(K, x, z, r, ct, c - f); K.pop();
      // Wände
      const cu = this.cut[k];
      if (cu) { K.push().tr(X, f, Z).ry(CUTROT[cu]); th.wall(K, Gk, CS * Math.SQRT2, c - f, r, { cut: 1, x, z, wt: this.wt[k] }); K.pop(); }
      for (let d = 0; d < 4; d++) {
        if (CUTDIR[cu].includes(d)) continue; const nx = x + DX[d], nz = z + DZ[d], nk = this.i(nx, nz), od = (d + 2) & 3;
        const base = Math.min(f, this.fb[k]);
        if (this.closed(nx, nz, od)) {
          K.push().tr(X + DX[d], base, Z + DZ[d]).ry(ROT[d]); if (this.win.has(k * 4 + d)) th.window(K, Gk, CS, c - base, r, { x, z }); else th.wall(K, Gk, CS, c - base, r, { x, z, d, wt: this.wt[k], corner: this.closed(x + DX[(d + 1) & 3], z + DZ[(d + 1) & 3], (d + 3) & 3) }); K.pop();
        } else {
          // Stufe nach oben: Kantenhöhen des Nachbarn
          const e0 = this.edgeH(nx, nz, od), m0 = this.edgeH(x, z, d); // [links, rechts] in Weltachsen
          if (Math.max(e0[0], e0[1]) > Math.min(m0[0], m0[1]) + 0.02 && Math.max(e0[0] - m0[0], e0[1] - m0[1]) > 0.02) {
            const lo = Math.min(m0[0], m0[1]); K.push().tr(X + DX[d], 0, Z + DZ[d]).ry(ROT[d]); const flip = d === 1 || d === 2 ? 1 : 0; let L0 = flip ? e0[1] : e0[0], R0 = flip ? e0[0] : e0[1]; if (d === 1) { L0 = e0[0]; R0 = e0[1]; } if (d === 3) { L0 = e0[1]; R0 = e0[0]; } th.riser(K, lo, L0, R0, r, this.pit[k]); K.pop();
          }
          const nc = this.c[nk]; if (nc < c - 0.02) { K.push().tr(X + DX[d], nc, Z + DZ[d]).ry(ROT[d]); th.lintel(K, CS, c - nc, r); K.pop(); }
          if (this.rails.has(k * 4 + d)) { K.push().tr(X + DX[d] * .94, f, Z + DZ[d] * .94).ry(ROT[d]); th.rail(K, CS); K.pop(); const s = d % 2; this.addBox(X + DX[d] * .94, Z + DZ[d] * .94, s ? .06 : 1, s ? 1 : .06, 0, f, f + 1.05, { see: 1, nobullet: 1, noshade: 1 }); }
        }
      }
    }
    // Lampen
    for (const L of this.lights) {
      if (L.kind !== 'none') { const { k: K, g: Gk } = ck(Math.floor(L.x / CS), Math.floor(L.z / CS)); const y = this.ceilAt(L.x, L.z); th.lampGeo(K, Gk, L, y, this.heightAt(L.x, L.z)); }
      if (L.halo !== false && L.kind !== 'none') this.halos.push({ x: L.x, y: L.y - .1, z: L.z, s: 1.5, col: lin(L.col), a: .55 });
    }
    // Gegenstände
    for (const p of this.props) { if (p.o.dyn) continue; const { k: K, g: Gk } = ck(Math.floor(p.x / CS), Math.floor(p.z / CS)); const rr = rng(p.seed + 5); K.push().tr(p.x, p.y, p.z).ry(p.a); if (p.s !== 1) K.sc(p.s); Gk.push().tr(p.x, p.y, p.z).ry(p.a); if (p.s !== 1) Gk.sc(p.s); p.P.f(K, Gk, rr, th, p.o); K.pop(); Gk.pop(); K.type(0); if (p.P.halo) { const h = p.P.halo, ca = Math.cos(p.a), sa = Math.sin(p.a); this.halos.push({ x: p.x + (h.x || 0) * ca + (h.z || 0) * sa, y: p.y + h.y * p.s, z: p.z - (h.x || 0) * sa + (h.z || 0) * ca, s: h.s, col: lin(p.o.col || th[h.col] || h.col), a: h.a || .6 }); } }
    let tris = 0; for (const c of chunks.values()) {
      if (c.k.count) { const m = new THREE.Mesh(c.k.geometry(), this.mat); m.matrixAutoUpdate = false; m.renderOrder = 1; this.group.add(m); tris += c.k.count / 3; }
      if (c.g.count) { const m = new THREE.Mesh(c.g.geometry(), this.gmat); m.matrixAutoUpdate = false; m.renderOrder = 20; this.group.add(m); }
    }
    this.tris = tris; this.bake(); scene.add(this.group);
    U.uLM.value = this.lm; U.uLD.value = this.ld; U.uMap.value.set(1 / (this.W * CS), 1 / (this.D * CS), 0, 0); this.applyTheme(); this.buildNav();
  }
  // Höhen der Zelle an der Kante d: [kleinere Achse, größere Achse]
  edgeH(x, z, d) { const k = this.i(x, z), r = this.ramp[k], a = this.f[k], b = this.fb[k]; if (r < 0) return [a, a]; if (r === d) return [b, b]; if (((r + 2) & 3) === d) return [a, a]; /* seitlich */ return r === 1 || r === 2 ? [a, b] : [b, a]; }
  applyTheme() {
    const t = this.th; U.uAmbS.value.set(...t.ambS); U.uAmbG.value.set(...t.ambG); U.uFog.value.set(...t.fog); U.uFogP.value.set(...t.fogP); U.uLiqA.value.set(...t.liqA); U.uLiqB.value.set(...t.liqB); U.uPow.value.set(1, 1, 1); U.uExp.value = t.exp || 1;
    const s = gfx.sky.material.uniforms; s.uS1.value.set(...t.sky[0]); s.uS2.value.set(...t.sky[1]); s.uS3.value.set(...t.sky[2]); s.uPl.value.set(...t.planet); s.uPc.value.set(...t.planetCol); gfx.sat = t.sat || 1.08; gfx.tint.set(...(t.tint || [1, 1, 1]));
  }
  dispose() { this.group.parent?.remove(this.group); this.group.traverse(o => o.geometry?.dispose()); this.mat?.dispose(); this.gmat?.dispose(); this.lm?.dispose(); this.ld?.dispose(); }
}
const RH = { t: 0, nx: 0, ny: 0, nz: 0, p: null, hit: false }, RL = { t: 0, nx: 0, ny: 0, nz: 0, p: null, hit: false };
void lerp;
