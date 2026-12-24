import * as THREE from 'three';

/** Kachelbare Höhenkarten für Oberflächendetails, beim Laden berechnet */
const SIZE: Record<string, number> = { skin: 512, hair: 512, stone: 512, macro: 256 };

function hash(x: number, y: number, s: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, p: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const f = (a: number) => a * a * (3 - 2 * a), w = (a: number) => ((a % p) + p) % p;
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * f(u) + (c - a) * f(v) + (a - b - c + d) * f(u) * f(v);
}
export function fbm(u: number, v: number, p: number, oct: number, s = 1) {
  let r = 0, a = 0.5, q = p;
  for (let i = 0; i < oct; i++) { r += a * noise(u * q, v * q, q, s + i); a *= 0.5; q *= 2; }
  return r / (1 - Math.pow(0.5, oct));
}
function worley(u: number, v: number, p: number, s: number): [number, number] {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
  let a = 9, b = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % p) + p) % p, wy = ((cy % p) + p) % p;
    const d = Math.hypot(cx + hash(wx, wy, s) - x, cy + hash(wx, wy, s + 7) - y);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return [a, b];
}

type Fn = (u: number, v: number) => number;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const HEIGHT: Record<string, Fn> = {
// Haut: unregelmäßige Poren und feine Linien, keine Schuppen
  skin: (u, v) => { const [a] = worley(u, v, 46, 3), [c, d] = worley(u + fbm(u, v, 9, 2, 8) * 0.06, v, 15, 13); return clamp(0.6 + (fbm(u, v, 26, 3, 5) - 0.5) * 0.55 - Math.max(0, 0.3 - a) * 1.1 - Math.max(0, 0.07 - (d - c)) * 1.6); },
  // Großflächige Wolken für Schmutz, Verfärbung und Rost
  macro: (u, v) => clamp(0.5 + (fbm(u, v, 4, 6, 91) - 0.5) * 1.75),
  leather: (u, v) => { const [a, b] = worley(u, v, 22, 11), [c, d] = worley(u, v, 9, 21); return clamp(Math.min(1, (b - a) * 2.6) * 0.6 + Math.min(1, (d - c) * 5) * 0.15 + fbm(u, v, 6, 4, 9) * 0.35); },
  cloth: (u, v) => { const n = 32, x = u * n, y = v * n, o = (Math.floor(x) + Math.floor(y)) & 1; const a = Math.sin((o ? x : y) * Math.PI) ** 2; return clamp(0.2 + a * 0.55 + fbm(u, v, 24, 2, 4) * 0.3); },
  metal: (u, v) => { const s = noise(u * 6, v * 128, 128, 31) * 0.2 + noise(u * 128, v * 5, 128, 33) * 0.12; const [a] = worley(u, v, 19, 41); return clamp(0.42 + s - Math.max(0, 0.16 - a) * 1.1 * noise(u * 9, v * 9, 9, 43) + (fbm(u, v, 5, 5, 2) - 0.5) * 0.5); },
  stone: (u, v) => { const [a, b] = worley(u, v, 8, 51); return clamp(fbm(u, v, 6, 6, 6) * 0.85 + Math.min(0.2, (b - a) * 0.6) - (fbm(u, v, 16, 3, 77) > 0.66 ? 0.22 : 0)); },
  // Maserung in Längsrichtung, wellig um Äste herum, dazu feine Risse
  wood: (u, v) => { const w = v * 9 + (fbm(u, v, 3, 3, 71) - 0.5) * 3.2, ring = Math.abs(((w % 1) + 1) % 1 - 0.5) * 2; return clamp(0.22 + ring * 0.42 + noise(u * 5, v * 118, 118, 73) * 0.34 - (noise(u * 7, v * 46, 46, 79) > 0.86 ? 0.35 : 0)); },
  // Einzelne Strähnen verschiedener Dicke, der Länge nach leicht gewellt und unterbrochen
  hair: (u, v) => { const w = u + (fbm(u, v, 3, 2, 63) - 0.5) * 0.05; return clamp(noise(w * 170, v * 6, 170, 61) * 0.76 + noise(w * 64, v * 4, 64, 67) * 0.28 - 0.02); },
};

const cache = new Map<string, THREE.DataTexture>();
export function heightMap(kind: string): THREE.DataTexture {
  let t = cache.get(kind);
  if (t) return t;
  const N = SIZE[kind] ?? 256, f = HEIGHT[kind] ?? HEIGHT.stone, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x / N, y / N);
  // R Höhe, G/B Steigung: glattes Relief ohne Klötzchen
  const at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    d[o] = Math.round(h[y * N + x] * 255);
    d[o + 1] = Math.round(Math.min(1, Math.max(0, 0.5 + (at(x + 1, y) - at(x - 1, y)))) * 255);
    d[o + 2] = Math.round(Math.min(1, Math.max(0, 0.5 + (at(x, y + 1) - at(x, y - 1)))) * 255);
    d[o + 3] = 255;
  }
  t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  cache.set(kind, t);
  return t;
}
