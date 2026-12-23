// Piste als Höhenfeld. s ist der Weg talwärts (Welt: z = -s), x quer dazu.
// Alle SEG Meter liegt ein Knoten: x Mittellinie, w halbe Breite, g Gefälle, ice Eisanteil.
import { clamp, lerp, smooth, noise, rng } from './util.js';
export const SEG = 60, CH = 40;
const O = 3;

export class Course {
  constructor(def) {
    this.def = def; this.L = def.L || Infinity; this.k = []; this.Y = []; this.kick = []; this.ob = []; this.gates = [];
    this.r = rng(def.seed);
    for (let i = -O; i < 0; i++) this.push({ x: def.x[0], w: 11, g: i < -1 ? 0 : .03, ice: 0 });
    if (def.endless) { this.lastX = 0; this.ensure(600); }
    else {
      const n = def.x.length, end = Math.round(def.L / SEG), pick = (a, i) => Array.isArray(a) ? a[Math.min(i, a.length - 1)] : a;
      for (let i = 0; i < end + 14; i++) this.push(i > end
        ? { x: def.x[n - 1], w: 17, g: i > end + 2 ? -.05 : i > end + 1 ? 0 : .06, ice: 0 }
        : { x: def.x[Math.min(i, n - 1)], w: pick(def.w, i), g: pick(def.g, i), ice: def.ice ? pick(def.ice, i) || 0 : 0 });
      for (const [s, u, h, w] of def.kicks) this.addKick(s, u, h, w);
      for (const [t, s, u, z] of def.obs) this.addOb(t, s, u, z);
      const G = def.gates; let n2 = 0;
      for (let s = G.from; s < def.L - 30; s += G.every) {
        if (def.kicks.some(k => s > k[0] - 14 && s < k[0] + 52)) continue;
        const w = this.at(s).w, side = n2 % 2 ? 1 : -1, u = side * Math.min(G.amp, w - G.hw - .8);
        this.gates.push({ s, x: this.cx(s) + u, hw: G.hw, side }); n2++;
      }
      for (const [s, u, , w] of def.kicks) this.gates.push({ s: s - 2, x: this.cx(s - 2) + u, hw: w / 2, side: 0 }); // Tor vor jeder Schanze
      this.gates.sort((a, b) => a.s - b.s).forEach((g, i) => g.i = i);
    }
  }
  push(k) {
    const n = this.k.length; this.k.push(k);
    this.Y.push(n ? this.Y[n - 1] - SEG * (this.k[n - 1].g + k.g) / 2 : 0);
  }
  addKick(s, u, h, w) {
    const e = .5, d = clamp((this.cx(s + e) - this.cx(s - e)) / (2 * e), -.6, .6), L = 6 + h * 2.6;
    const k = { s, x: this.cx(s) + u, d, h, w, L }; (this.kick[Math.floor(s / SEG)] ||= []).push(k);
    const j = Math.floor((s + L) / SEG); if (j != Math.floor(s / SEG)) (this.kick[j] ||= []).push(k);
    k.first = true; return k;
  }
  addOb(t, s, u, z = 1) { const o = { t, s, x: this.cx(s) + u, z }; (this.ob[Math.floor(s / CH)] ||= []).push(o); return o; }
  // Endlosmodus: Knoten und Hindernisse nachlegen, mit der Strecke dichter
  ensure(s) {
    const r = this.r;
    while ((this.k.length - O - 3) * SEG < s) {
      const i = this.k.length - O, d = clamp(i * SEG / 4000);
      this.lastX += i < 2 ? 0 : (r() * 2 - 1) * lerp(18, 34, d); this.lastX *= .94;
      this.push({ x: this.lastX, w: lerp(15, 9.5, d) + r() * 3, g: i < 1 ? .3 : lerp(.3, .4, d) + r() * .07, ice: r() < .12 + d * .15 && i > 6 ? 1 : 0 });
      const j = i - 3; if (j < 2) continue;
      const s0 = j * SEG, w = this.at(s0 + 30).w;
      if (j % 4 == 2) { this.addKick(s0 + 8, (r() * 2 - 1) * w * .4, 1.3 + r() * 1.3, 7); if (r() < .5) this.addOb('m', s0 + 4, (r() < .5 ? -1 : 1) * w * .75); continue; }
      const n = Math.floor(1.2 + d * 3.5 + r() * 1.5);
      for (let q = 0; q < n; q++) this.addOb(r() < .6 ? 't' : 'r', s0 + (q + .5) * SEG / n, (r() * 2 - 1) * w * .9, .8 + r() * .5);
      if (r() < .45) this.addOb('m', s0 + r() * 50, (r() * 2 - 1) * w * .7);
    }
  }
  at(s) { // Breite, Eis und Querneigung am Punkt s
    const f = s / SEG + O, n = this.k.length - 2, i = clamp(Math.floor(f), 1, n - 1), t = clamp(f - i), e = t * t * (3 - 2 * t), a = this.k[i], b = this.k[i + 1];
    const c = q => clamp((this.k[Math.min(q + 1, n)].x + this.k[q - 1].x - 2 * this.k[q].x) / 260, -.13, .13);
    return { w: lerp(a.w, b.w, e), ice: lerp(a.ice, b.ice, e), tilt: lerp(c(i), c(Math.min(i + 1, n)), e), g: lerp(a.g, b.g, e) };
  }
  cx(s) {
    const f = s / SEG + O, n = this.k.length - 3, i = clamp(Math.floor(f), 1, n), t = clamp(f - i), k = this.k;
    const p = k[i - 1].x, a = k[i].x, b = k[i + 1].x, q = k[i + 2].x, m = (b - p) / 2, l = (q - a) / 2, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * b + (t3 - t2) * l;
  }
  dcx(s) { return this.cx(s + .5) - this.cx(s - .5); }
  base(s) {
    const f = s / SEG + O; if (f < 0) return 0;
    const i = Math.min(Math.floor(f), this.k.length - 2), t = f - i, a = this.k[i].g, b = this.k[i + 1].g;
    return this.Y[i] - SEG * (a * t + (b - a) * (t * t * t - t * t * t * t / 2));
  }
  lift(x, s) { // Schanzen
    const l = this.kick[Math.floor(s / SEG)]; if (!l) return 0; let y = 0;
    for (const k of l) { const t = (s - k.s) / k.L; if (t < 0 || t > 1) continue; y = Math.max(y, k.h * t * t * (1 - smooth(k.w / 2, k.w / 2 + 1.6, Math.abs(x - k.x - k.d * (s - k.s))))); }
    return y;
  }
  ground(x, s, a = this.at(s), cx = this.cx(s)) { // ohne Schanzen
    const u = x - cx, b = Math.abs(u) - a.w; let y = this.base(s) - clamp(u, -a.w, a.w) * a.tilt + .14 * noise(x / 15, s / 13);
    if (b > 0) {
      const f = this.side(u);
      y += f > 0 ? f * (Math.sqrt(b * b + 16) - 4) : f * (Math.sqrt(b * b + 4) - 2);
      y += Math.min(1, b / 6) * (.55 * (1 - smooth(12, 24, b)) * noise(x / 6, s / 6) + 1.6 * noise(x / 24 + 9, s / 24) * Math.min(1, b / 20));
    }
    return y;
  }
  side(u) { return u < 0 ? this.def.bank[0] : this.def.bank[1]; }
  h(x, s) { return this.ground(x, s) + this.lift(x, s); }
  // Deko-Bäume je Abschnitt, für jede Piste immer gleich
  trees(c) {
    const r = rng(this.def.seed * 977 + c * 131), out = [], n = Math.round(this.def.trees * 62), lift = this.def.lift;
    if (c * CH > this.L + 10) return out;
    for (let i = 0; i < n; i++) {
      const s = (c + r()) * CH, q = r(), sd = r() < .5 ? -1 : 1, z = .75 + r() * .75, a = this.at(s), b = 2.6 + 62 * q * q;
      const x = this.cx(s) + sd * (a.w + b);
      if (noise(x / 26, s / 26) < -.25 && b > 4) continue;
      if (this.side(sd) < 0 && (b < 7 || q > .8)) continue;
      if (lift && sd == lift && b > 6 && b < 14) continue;
      if (s < 12 && b < 14) continue;
      if (s > this.L - 60 && b < 9) continue;
      out.push({ t: 't', s, x, z, deco: 1 });
    }
    return out;
  }
}
