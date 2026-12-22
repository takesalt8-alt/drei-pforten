// Ein Wagen, 18 m lang, 3 m breit. Lokal: x 0..18, z 0..3, Boden y 0. open: Liste offener Türen {side, i}
import { box, cyl, quad } from './geo.js';
const DX = [2, 8, 14];
export function buildCar({ open = [], lit = '', head = false, tail = false, gang = [] }) {
  const B = 'car' + lit, R = 'carred' + lit, S = 'steel' + lit, D = 'dark' + lit, L = 18, wd = .07;
  box('dark', .3, -.72, .5, 17.7, -.06, 2.5); for (const x of [2.4, 4.4, 13.6, 15.6]) for (const z of [.72, 2.18]) cyl('steel', x, -.58, z, .4, .4, .12, 14, { ax: 'z' });
  box('lino' + lit, 0, -.06, .06, L, 0, 2.94); box(B, 0, 2.35, .06, L, 2.4, 2.94, { no: 'u' }); box('dark', 0, 2.42, .1, L, 2.68, 2.9);
  for (const [s, z] of [[0, 0], [1, 3 - wd]]) {
    const z1 = z + wd; let x = 0;
    const wall = (a, b) => { box(R, a, -.05, z, b, .42, z1, { no: 'd' }); box(B, a, .42, z, b, .95, z1, { no: 'd' }); box(B, a, 1.9, z, b, 2.42, z1); const n = Math.max(1, Math.round((b - a) / 1.9)), w = (b - a) / n; for (let i = 0; i <= n; i++) { const c = a + i * w; box(B, Math.max(a, c - .09), .95, z, Math.min(b, c + .09), 1.9, z1, { no: 'ud' }); } box('fxglass', a, .95, z + wd * .4, b, 1.9, z + wd * .6, { no: 'udew', uv: 1 }); };
    DX.forEach((d, i) => {
      wall(x, d); box(B, d, 2.08, z, d + 2, 2.42, z1); const op = open.some(o => o.side === s && o.i === i);
      for (const k of [0, 1]) { const a = op ? (k ? d + 1.93 : d - .86) : d + k, o = op ? (s ? .06 : -.06) : 0; box(R, a, .02, z + .012 + o, a + 1, .85, z1 - .012 + o); box(R, a, 1.85, z + .012 + o, a + 1, 2.08, z1 - .012 + o); for (const q of [a, a + .88]) box(R, q, .85, z + .012 + o, q + .12, 1.85, z1 - .012 + o); box('fxglass', a + .12, .85, z + wd * .45 + o, a + .88, 1.85, z + wd * .55 + o, { no: 'udew', uv: 1 }); }
      x = d + 2;
    }); wall(x, L);
    const zi = s ? 2.42 : .08, zb = s ? 2.86 : .08; for (const [a, b] of [[.35, 1.85], [4.15, 7.85], [10.15, 13.85], [16.15, 17.7]]) { box('cloth' + lit, a, .4, zi, b, .5, zi + .5, { t: [.42, .12, .1] }); box('cloth' + lit, a, .5, zb, b, 1.0, zb + .07, { t: [.38, .1, .09] }); box(D, a, 0, zi + (s ? .12 : 0), b, .4, zi + (s ? .5 : .38)); }
  }
  for (const z of [.72, 2.28]) { box(S, .3, 2.02, z - .015, 17.7, 2.05, z + .015); for (let x = .9; x < 17.5; x += .82) { box('dark', x - .012, 1.78, z - .004, x + .012, 2.03, z + .004); box('c:8b8775|.4', x - .06, 1.66, z - .012, x + .06, 1.69, z + .012); box('c:8b8775|.4', x - .06, 1.69, z - .012, x - .04, 1.79, z + .012); box('c:8b8775|.4', x + .04, 1.69, z - .012, x + .06, 1.79, z + .012); } }
  for (const x of [3, 9, 15]) for (const z of [.72, 2.28]) cyl(S, x, 0, z, .018, .018, 2.35, 6, { cap: false });
  for (const [x, on, k] of [[0, head, -1], [L - wd, tail, 1]]) {
    const g = gang.includes(k); if (g) { box(B, x, 0, .06, x + wd, 2.4, 1.02); box(B, x, 0, 1.98, x + wd, 2.4, 2.94); box(B, x, 2.12, 1.02, x + wd, 2.4, 1.98); continue; }
    box(B, x, -.05, .06, x + wd, .95, 2.94); box(B, x, 2, .06, x + wd, 2.42, 2.94); for (const z of [.06, 1.38, 2.7]) box(B, x, .95, z, x + wd, 2, z + .24); box('fxglass', x + .02, .95, .1, x + .05, 2, 2.9, { no: 'udns', uv: 1 });
  }
  for (const x of [3, 9, 15]) box('fxtrainlamp' + (lit ? 'L' : 'P'), x - .7, 2.31, 1.4, x + .7, 2.352, 1.6);
}
