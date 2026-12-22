// Kleine Hilfsfunktionen, die überall gebraucht werden.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - t) * (1 - t);
export const easeIn = t => t * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrapAngle = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = a => a[(Math.random() * a.length) | 0];
export const sign = v => v < 0 ? -1 : 1;
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
export const hyp = (x, z) => Math.sqrt(x * x + z * z);

// Deterministischer Zufall für Levelaufbau (jeder Aufruf gleiches Ergebnis)
export function rng(seed) {
  let s = seed >>> 0 || 1;
  const f = (a, b) => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return a === undefined ? r : b === undefined ? r * a : a + r * (b - a);
  };
  f.pick = a => a[(f() * a.length) | 0];
  f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
  f.chance = p => f() < p;
  return f;
}
export const fmtTime = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// Einfache Feder, z. B. für Rückstoß
export class Spring {
  constructor(k = 120, d = 14) { this.k = k; this.d = d; this.x = 0; this.v = 0; }
  kick(v) { this.v += v; }
  step(dt, target = 0) {
    const n = dt > 0.012 ? 2 : 1; dt /= n;
    for (let i = 0; i < n; i++) { this.v += (-(this.x - target) * this.k - this.v * this.d) * dt; this.x += this.v * dt; }
    return this.x;
  }
}
export class Emitter {
  constructor() { this.m = {}; }
  on(e, f) { (this.m[e] ||= []).push(f); return this; }
  emit(e, ...a) { const l = this.m[e]; if (l) for (const f of l) f(...a); }
}
