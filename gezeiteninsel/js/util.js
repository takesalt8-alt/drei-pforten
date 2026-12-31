// Kleine Helfer, die alle Module brauchen.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
export const pick = (arr, r = Math.random) => arr[r() * arr.length | 0];
export const $ = s => document.querySelector(s);
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Weiches Rauschen zwischen 0 und 1. Ein Gitter mit festen Zufallswerten, dazwischen wird überblendet.
export function noise2(seed) {
  const r = rng(seed), T = new Float32Array(65536); for (let i = 0; i < 65536; i++) T[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = (yi & 255) << 8, b = ((yi + 1) & 255) << 8, c = xi & 255, d = (xi + 1) & 255;
    const p = T[a | c], q = T[a | d], s = T[b | c], t = T[b | d];
    return p + (q - p) * u + (s - p + (p - q - s + t) * u) * v;
  };
}
// Rauschen, das sich nahtlos wiederholt, für die Wellen.
export function tileNoise(size, cx, cy, seed) {
  const r = rng(seed), g = Array.from({ length: cx * cy }, r), out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const X = x / size * cx, Y = y / size * cy, xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x1 = (xi + 1) % cx, y1 = (yi + 1) % cy;
    out[y * size + x] = lerp(lerp(g[yi * cx + xi], g[yi * cx + x1], u), lerp(g[y1 * cx + xi], g[y1 * cx + x1], u), v);
  }
  return out;
}
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAY[(y & 3) << 2 | x & 3] + .5) / 16;
export const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const abgr = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
