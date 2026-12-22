// Baut den Bahnhof: Hülle aus dem Raster, Einrichtung, Lampen, Türen, Verstecke, Fundorte.
import * as T from '../vendor/three.module.min.js';
import * as M from './map.js';
import { W, H, I, solid, zone, fy, cy, gx, gz, ZONES, Z, addBox, COLS, DOORS } from './map.js';
import { box, cyl, quad, at, flush, dyn, setMat, mat, setTextures } from './geo.js';
import { lamp, bakeLights, U, patch } from './light.js';
import { makeTextures } from './tex.js';
import { makeSigns, glow } from './signs.js';
import { buildCar } from './train.js';
import { rng } from './util.js';

export const world = { group: new T.Group(), hides: [], fuseSpots: [], batSpots: [], noteSpots: {}, doors: [], cases: [], halos: [], acts: [], signs: null, lampMat: [], swayers: [] };
const R = rng(4711);
const solidBox = (x0, y0, z0, x1, y1, z1, o) => addBox({ x0, y0, z0, x1, y1, z1, ...o });
const fuse = (g, x, y, z) => world.fuseSpots.push({ g, x, y, z }), bat = (x, y, z) => world.batSpots.push({ x, y, z });
const hide = (type, x, y, z, yaw, fx, fz, label) => world.hides.push({ id: world.hides.length, type, x, y, z, yaw, fx, fz, label, uses: 0 });

function shell() {
  const fc = (c, u, v) => fy[c] + gx[c] * (u - .5) + gz[c] * (v - .5), hh = c => cy[c] - fy[c], cc = (c, u, v) => fc(c, u, v) + hh(c);
  const fm = c => { const q = ZONES[zone[c]]; return q.floor + (q.wet && q.floor !== 'ballast' ? '|' + q.wet : ''); };
  const done = new Uint8Array(W * H);
  for (const top of [0, 1]) { // Boden und Decke als große Rechtecke
    done.fill(0); const same = (a, b) => !solid[b] && !done[b] && !gx[b] && !gz[b] && Math.abs(top ? cy[a] - cy[b] : fy[a] - fy[b]) < .001 && (top ? ZONES[zone[a]].ceil === ZONES[zone[b]].ceil : fm(a) === fm(b));
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const c = I(x, z); if (solid[c] || done[c]) continue; let w = 1, h = 1; const sl = gx[c] || gz[c], q = ZONES[zone[c]];
      if (!sl) { while (w < 12 && x + w < W && same(c, I(x + w, z))) w++; out: while (h < 12 && z + h < H) { for (let i = 0; i < w; i++) if (!same(c, I(x + i, z + h))) break out; h++; } }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) done[I(x + i, z + j)] = 1;
      const X = x + w, Q = z + h;
      if (top) { const n = sl ? [gx[c], -1, gz[c]] : [0, -1, 0], y = (u, v) => sl ? cc(c, u, v) : cy[c]; quad(q.ceil, [x, y(0, 0), z], [X, y(1, 0), z], [X, y(1, 1), Q], [x, y(0, 1), Q], n, [[x / 3, z / 3], [X / 3, z / 3], [X / 3, Q / 3], [x / 3, Q / 3]]); }
      else if (!sl) quad(fm(c), [x, fy[c], Q], [X, fy[c], Q], [X, fy[c], z], [x, fy[c], z], [0, 1, 0], [[x / 2, -Q / 2], [X / 2, -Q / 2], [X / 2, -z / 2], [x / 2, -z / 2]]);
      else steps(x, z, c, fc, q);
    }
  }
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dz] of DIR) for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { // Wände, zusammenhängend entlang der Fläche
    const c = I(x, z); if (solid[c]) continue; const nX = x + dx, nZ = z + dz, o = M.inside(nX, nZ) ? I(nX, nZ) : -1, open = o >= 0 && !solid[o];
    const u0 = dx > 0 ? 1 : 0, v0 = dz > 0 ? 1 : 0, A = dx ? [u0, dx > 0 ? 0 : 1] : [dz > 0 ? 1 : 0, v0], B = dx ? [u0, dx > 0 ? 1 : 0] : [dz > 0 ? 0 : 1, v0]; // A links, B rechts von innen gesehen
    const P = (q, y) => [x + q[0], y, z + q[1]], n = [-dx, 0, -dz], m = ZONES[zone[c]].wall, uu = q => (dx ? (z + q[1]) * dx : -(x + q[0]) * dz) / 2;
    const strip = (yA0, yA1, yB0, yB1, mm = m) => { if (yA1 - yA0 < .004 && yB1 - yB0 < .004) return; quad(mm, P(A, yA0), P(B, yB0), P(B, yB1), P(A, yA1), n, [[uu(A), yA0 / 2], [uu(B), yB0 / 2], [uu(B), yB1 / 2], [uu(A), yA1 / 2]]); };
    if (!open) { const track = ZONES[zone[c]].key === 'track'; if (track) { strip(-1, -.02, -1, -.02, 'concrete'); strip(-.02, cy[c], -.02, cy[c]); } else strip(fc(c, ...A), cc(c, ...A), fc(c, ...B), cc(c, ...B)); }
    else { const Ao = [A[0] - dx, A[1] - dz], Bo = [B[0] - dx, B[1] - dz], fa = fc(c, ...A), fb = fc(c, ...B), ga = fc(o, ...Ao), gb = fc(o, ...Bo), ca = cc(c, ...A), cb = cc(c, ...B), da = cc(o, ...Ao), db = cc(o, ...Bo); if (ga - fa > .02 || gb - fb > .02) strip(fa, Math.max(fa, ga), fb, Math.max(fb, gb), 'concrete'); if (ca - da > .02 || cb - db > .02) strip(Math.min(ca, da), ca, Math.min(cb, db), cb); }
  }
}
function steps(x, z, c, fc, q) { // Stufen über der schrägen Zelle
  const n = 3, ax = gx[c] ? 'x' : 'z', g = gx[c] || gz[c], esc = zone[c] === Z.stairs && z !== 38 && z !== 39, m = esc ? 'steel' : q.floor + '|' + q.wet;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, y = ax === 'x' ? fc(c, g > 0 ? a : b, .5) + Math.abs(g) / n * .5 : fc(c, .5, g > 0 ? a : b) + Math.abs(g) / n * .5;
    if (ax === 'x') box(m, x + a, y - .55, z, x + b, y, z + 1, { no: 'dns', t: esc ? [.6, .6, .6] : undefined }); else box(m, x, y - .55, z + a, x + 1, y, z + b, { no: 'dew' });
    if (!esc) { const e = g > 0 ? a : b, k = g > 0 ? .05 : -.05; if (ax === 'x') box('c:b89a3a|.7', x + Math.min(e, e + k), y, z, x + Math.max(e, e + k), y + .004, z + 1, { no: 'd' }); } }
}
const FX = ['r', 'g', 'f', 'm'];
function fixture(ch, x, y, z, ax = 'x', len = 1.3, r = 9, p = 1, halo = ch !== 3) { // Leuchtstoffröhre bzw. Notleuchte
  const a = ax === 'x' ? len / 2 : .07, b = ax === 'x' ? .07 : len / 2; box('dark', x - a - .03, y - .05, z - b - .03, x + a + .03, y, z + b + .03); box('fxl' + ch, x - a, y - .085, z - b, x + a, y - .05, z + b, { no: 'u' });
  const l = lamp(ch, x, y, z, r, p); if (halo) world.halos.push({ ch, x, y: y - .12, z, s: ch === 0 ? 1.5 : 2.2 }); return l;
}
const red = (x, y, z, r = 9, p = .62) => { box('dark', x - .13, y, z - .13, x + .13, y + .06, z + .13); cyl('fxl0', x, y - .1, z, .08, .1, .1, 10); lamp(0, x, y, z, r, p); world.halos.push({ ch: 0, x, y: y - .08, z, s: 1.7 }); };
function exitSign(x, y, z, face, r = 8, p = .55) { const n = face === 'x'; if (n) { box('dark', x - .04, y, z - .5, x + .04, y + .26, z + .5); box('sg:exit', x - .045, y + .01, z - .49, x + .045, y + .25, z + .49, { uv: 1, no: 'nsud' }); } else { box('dark', x - .5, y, z - .04, x + .5, y + .26, z + .04); box('sg:exit', x - .49, y + .01, z - .045, x + .49, y + .25, z + .045, { uv: 1, no: 'ewud' }); } lamp(1, x, y, z, r, p); world.halos.push({ ch: 1, x, y: y + .13, z, s: 1.5 }); }

function rails() {
  for (const z of [30, 44]) {
    for (const q of [z + 1.28, z + 2.72]) { box('steel', 0, -.9, q - .035, 95.9, -.76, q + .035, { t: [.75, .72, .7] }); box('dark', 0, -.94, q - .07, 95.9, -.9, q + .07); }
    for (let x = .3; x < 95.6; x += .72) box('wood', x, -.99, z + .75, x + .24, -.92, z + 3.25, { t: [.38, .4, .42], no: 'd' });
    const s = z === 30 ? z + .35 : z + 3.45; box('yellow', 0, -.82, s, 95.9, -.72, s + .2, { t: [.6, .6, .6] }); for (let x = 1; x < 95; x += 2.5) box('dark', x, -1, s + .05, x + .1, -.8, s + .15);
    for (const [a, b] of [[0, 22], [86, 96]]) { // Tunnelausbau: Rippen, Kabel, Laufsteg
      for (let x = a + 1; x < b; x += 3) { box('tunnel', x, -1, z, x + .3, 2.9, z + .12); box('tunnel', x, -1, z + 3.88, x + .3, 2.9, z + 4); box('tunnel', x, 2.72, z, x + .3, 2.9, z + 4); }
      for (let i = 0; i < 4; i++) { const w = z === 30 ? z + .16 : z + 3.84, y = 1.2 + i * .13; cyl('dark', a, y, w, .035, .035, b - a, 6, { ax: 'x', cap: false, t: i === 2 ? [2, .7, .5] : [1, 1, 1] }); } }
  }
  for (const z of [34, 43.62]) { box('c:cfc8b0|.55', 26, 0, z === 34 ? 34.62 : 43.26, 86, .006, z === 34 ? 34.76 : 43.4, { no: 'd' }); box('concrete', 25.98, -.12, z === 34 ? 33.93 : 43.6, 86, .012, z === 34 ? 34.4 : 44.07, { t: [1.3, 1.3, 1.25] }); }
}
function hall() {
  for (const [x, z] of COLS) { const y0 = 1.9, y1 = 2.32; for (const [a, b, c, d] of [[x - .015, z + .06, x + 1.015, z + .94], [x + .06, z - .015, x + .94, z + 1.015]]) box('sg:col', a, y0, b, c, y1, d, { uv: 1, no: a < x ? 'nsud' : 'ewud' }); box('dark', x - .03, 0, z - .03, x + 1.03, .16, z + 1.03, { no: 'd' }); box('plaster', x - .12, 4.75, z - .12, x + 1.12, 5.2, z + 1.12); box('plaster', x + .2, 4.85, 30, x + .8, 5.2, 48, { no: 'u' }); }
  for (let x = 26; x < 84; x += 14.5) for (const s of [0, 1]) { const z = s ? 47.98 : 30.02; box('sg:name', x, 2.75, z - .03, x + 4.2, 3.55, z + .03, { uv: 1, no: s ? 'sewud' : 'newud' }); box('dark', x - .06, 2.7, z - .02, x + 4.26, 3.6, z + .02); }
  let k = 0; for (let x = 31.6; x < 82; x += 7.25) for (const s of [0, 1]) if ((x * 3 | 0) % 4) { const z = s ? 47.97 : 30.03, i = k++ % 5; box('steel', x - .08, .22, z - .02, x + 4.08, 2.38, z + .02); box('sg:ad' + i, x, .3, z - .03, x + 4, 2.3, z + .03, { uv: 1, no: s ? 'sewud' : 'newud' }); }
  for (let x = 27.5; x < 85; x += 4) for (const z of [37.7, 40.3]) { const c = (x * 7 | 0) % 5 === 0; if (z < 38 || !c) { box('dark', x - .8, 4.2, z - .11, x + .8, 4.3, z + .11); box('fxl3', x - .75, 4.17, z - .05, x + .75, 4.2, z + .05); for (const q of [-.6, .6]) box('dark', x + q - .01, 4.3, z - .01, x + q + .01, 5.2, z + .01); } }
  for (let x = 29.5; x < 85; x += 7) { lamp(3, x, 4.2, 39, 14, 1.15); lamp(3, x, 4.2, 32, 9, .4); lamp(3, x, 4.2, 46, 9, .4); }
  fixture(2, 59.5, 4.2, 37.7, 'x', 1.5, 13, 1.5); fixture(2, 31.5, 4.2, 40.3, 'x', 1.5, 11, 1);
  red(27, 3.2, 34.6, 12, .8); red(84.6, 3.2, 43.4, 12, .8); red(22.6, 2.6, 41, 11, .8);
  for (const y of [4.6, 4.72]) for (const z of [34.4, 43.4]) cyl('dark', 26, y, z, .05, .05, 60, 6, { ax: 'x', cap: false });
  exitSign(85.6, 2.7, 39, 'x', 10, .7);
  // Anzeige, Richtungsschilder
  for (const x of [55, 36]) { for (const q of [-1.2, 1.2]) box('dark', x + q - .02, 3.55, 38.98, x + q + .02, 5.2, 39.02); box('dark', x - 1.55, 2.95, 38.86, x + 1.55, 3.57, 39.14); box('sg:disp', x - 1.5, 2.98, 38.85, x + 1.5, 3.54, 39.15, { uv: 1, no: 'ewud' }); }
  for (const x of [44.5, 73]) { for (const q of [-1.3, 1.3]) box('dark', x + q - .015, 3.4, 38.99, x + q + .015, 5.2, 39.01); box('sg:track', x - 1.6, 3, 38.96, x + 1.6, 3.4, 39.04, { uv: 1, no: 'ewud' }); }
  for (const x of [33, 47.2, 61.4, 75]) bench(x, 0, 38.35, 2.6);
  for (const x of [38.6, 52.6, 66.6, 80.6]) { cyl('steel', x, 0, 40.6, .22, .24, .8, 14, { t: [.6, .7, .65] }); cyl('dark', x, .8, 40.6, .24, .24, .05, 14); solidBox(x - .2, 0, 40.4, x + .2, .8, 40.8, { nav: false }); }
  // Getränkeautomat und Notrufsäule
  box('locker', 44.6, 0, 40.75, 45.6, 2, 41.5); box('sg:vend', 44.62, .05, 40.735, 45.58, 1.95, 40.75, { uv: 1, no: 'sewud' }); solidBox(44.6, 0, 40.75, 45.6, 2, 41.5); lamp(1, 45.1, 1.5, 40.4, 8, .62);
  box('yellow', 69.8, 0, 38.8, 70.2, 1.75, 39.2); box('c:d8d2bd|.4', 69.84, 1.05, 38.78, 70.16, 1.5, 39.22, { no: 'ewud' }); solidBox(69.8, 0, 38.8, 70.2, 1.75, 39.2, { nav: false });
  // Fotoautomat als Versteck
  at(41, 0, 36.05, 0, () => { box('locker', 0, 0, 0, 1.7, 2.05, .05); box('locker', 0, 0, 0, .05, 2.05, .95); box('locker', 1.1, 0, 0, 1.7, 2.05, .95); box('locker', 0, 1.98, 0, 1.7, 2.1, .95); box('cloth', .06, .75, .9, 1.1, 1.98, .93, { t: [.55, .08, .06] }); box('fxbooth', 1.12, 1.45, .94, 1.68, 1.9, .955, { no: 'nud' }); cyl('steel', .5, 0, .45, .16, .16, .5, 12); });
  solidBox(41, 0, 36.05, 42.7, 2.1, 37, { tall: true }); hide('booth', 41.6, 1.25, 37.02, Math.PI, 41.6, 37.7, 'In den Fotoautomaten');
  world.booth = { x: 42.4, y: 1.3, z: 37.05 };
  fuse('B', 34, .5, 38.6); fuse('B', 76.8, .5, 38.6); bat(62, .5, 38.6); fuse('B', 70, 1.76, 39);
}
function bench(x, y, z, w) { for (const q of [.15, w - .22]) { box('dark', x + q, y, z + .05, x + q + .07, y + .43, z + .55); box('dark', x + q, y + .43, z + .5, x + q + .07, y + .9, z + .56); } box('wood', x, y + .43, z, x + w, y + .48, z + .5); box('wood', x, y + .58, z + .5, x + w, y + .92, z + .54); solidBox(x, y, z, x + w, y + .9, z + .56, { nav: false }); for (let i = Math.floor(x); i < x + w; i++) M.navOff[I(i, Math.floor(z))] = 1; }
function locker(x, y, z, yaw, n = 1, hideAt = -1) { // Reihe Spinde, je 0,62 breit; Front zeigt lokal nach +z
  at(x, y, z, yaw, () => { for (let i = 0; i < n; i++) { const a = i * .62; box('locker', a + .01, .06, 0, a + .61, 1.96, .52, { ou: i * .37 }); box('dark', a, 0, .02, a + .62, .06, .5); box('locker', a + .035, .1, .52, a + .585, 1.92, .54, { ou: i * .53 + .2, t: [1.12, 1.12, 1.12] }); for (let j = 0; j < 5; j++) { box('dark', a + .15, 1.5 + j * .055, .541, a + .47, 1.522 + j * .055, .546, { no: 'n' }); box('dark', a + .15, .3 + j * .055, .541, a + .47, .322 + j * .055, .546, { no: 'n' }); } box('steel', a + .5, .98, .54, a + .53, 1.1, .57); } });
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b) => [x + a * c + b * s, z - a * s + b * c], p = P(0, 0), q = P(n * .62, .54); solidBox(Math.min(p[0], q[0]), y, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y + 2, Math.max(p[1], q[1]));
  if (hideAt >= 0) { const e = P(hideAt * .62 + .31, .6), f = P(hideAt * .62 + .31, 1.05); hide('locker', e[0], y + 1.55, e[1], yaw + Math.PI, f[0], f[1], 'Im Spind verstecken'); }
}
function table(x, y, z, w, d, h = .75, m = 'wood') { box(m, x, y + h - .05, z, x + w, y + h, z + d); for (const [a, b] of [[.04, .04], [w - .09, .04], [.04, d - .09], [w - .09, d - .09]]) box('dark', x + a, y, z + b, x + a + .05, y + h - .05, z + b + .05); solidBox(x, y, z, x + w, y + h, z + d); }
function chair(x, y, z, r) { at(x, y, z, r, () => { box('cloth', -.22, .42, -.22, .22, .48, .22, { t: [.3, .32, .28] }); box('cloth', -.2, .55, .18, .2, .95, .22, { t: [.3, .32, .28] }); for (const a of [-.2, .17]) for (const b of [-.2, .17]) box('dark', a, 0, b, a + .03, b > 0 ? .9 : .42, b + .03); }); }
function shelf(x, y, z, w, d = .5, fill = .75) { for (const a of [0, w - .05]) for (const b of [0, d - .05]) box('steel', x + a, y, z + b, x + a + .05, y + 2.1, z + b + .05); for (const h of [.15, .75, 1.35, 1.95]) { box('steel', x, y + h, z, x + w, y + h + .03, z + d, { t: [.8, .8, .8] }); let a = x + .08; while (a < x + w - .6) { const s = .25 + R() * .4; if (R() < fill && h < 1.9) { const q = .16 + R() * .3; R() < .8 ? box('c:' + ['5b4630', '6a5236', '3d4a44', '55504a'][R() * 4 | 0] + '|.9', a, y + h + .03, z + .06, a + s, y + h + .03 + q, z + d - .06) : cyl('steel', a + .14, y + h + .03, z + d / 2, .12, .12, q, 10); } a += s + .06; } } solidBox(x, y, z, x + w, y + 2.1, z + d, { tall: true }); }
function suitcase(x, y, z, r, s = 1, c = '4a2a1c') { at(x, y, z, r, () => { box('c:' + c + '|.55', -.3 * s, .02, -.11 * s, .3 * s, .44 * s, .11 * s); for (const q of [-.2, .16]) box('c:1c1512|.5', q * s, .015, -.115 * s, (q + .04) * s, .445 * s, .115 * s); box('c:1c1512|.5', -.08 * s, .44 * s, -.02, .08 * s, .49 * s, .02); }); }
function coat(x, y, z, r, c = [.2, .2, .22]) { at(x, y, z, r, () => { cyl('cloth', 0, 0, 0, .26, .13, 1.15, 9, { t: c }); cyl('cloth', 0, 1.15, 0, .13, .03, .12, 9, { t: c }); cyl('cloth', -.2, .35, 0, .055, .075, .75, 7, { t: c }); cyl('cloth', .2, .35, 0, .055, .075, .75, 7, { t: c }); }); }
const paper = (x, y, z, r) => at(x, y, z, r, () => box('sg:paper', -.11, 0, -.15, .11, .004, .15, { uv: 1, no: 'd' }));
export function pipe(m, x, y, z, l, r, ax) { cyl(m, x, y, z, r, r, l, 8, { ax, cap: false }); for (let k = 1; k < l; k += 3) cyl('steel', ax === 'x' ? x + k : x, y, ax === 'z' ? z + k : z, r * 1.3, r * 1.3, .07, 8, { ax }); }

function corridors() {
  for (const [x, l, z, y] of [[18, 68, 25, 0], [24, 58, 13, 0]]) { pipe('steel', x, 2.32, z + .16, l, .07, 'x'); pipe('c:6b2a1e|.6', x, 2.33, z + .36, l, .05, 'x'); box('dark', x, 2.3, z + 1.65, x + l, 2.36, z + 1.95); }
  for (const x of [24, 52, 80]) pipe('steel', x + .16, 2.32, 15, 10, .06, 'z');
  for (const [x, z] of [[33, 25.5], [49, 25.5], [65, 25.5], [77, 25.5], [30, 13.5], [47, 13.5], [68, 13.5]]) red(x, 2.4, z, 8, .5);
  for (let x = 22; x < 86; x += 8) fixture(3, x, 2.5, 25.5, 'x', 1.2, 7, .9); for (let x = 28; x < 82; x += 8) fixture(3, x, 2.5, 13.5, 'x', 1.2, 7, .9);
  for (const x of [25, 53, 81]) fixture(3, x, 2.5, 19.5, 'z', 1.2, 7, .9);
  fixture(2, 57, 2.5, 25.5, 'x', 1.2, 9, 1.1); fixture(2, 38.5, 2.5, 13.5, 'x', 1.2, 8, .9); fixture(2, 91.5, 5.05, 25.5, 'x', 1.2, 9, .8); red(99.5, 7.7, 27, 8, .6);
  exitSign(85.4, 2.15, 25.5, 'x', 7, .45);
  locker(25.98, 0, 18.7, -Math.PI / 2, 2, 0); locker(80.02, 0, 17.6, Math.PI / 2, 2, 1);
  box('sg:p_sig', 41.2, 1.7, 26.97, 42.4, 1.93, 26.99, { uv: 1, no: 'sewud' }); box('sg:p_plat', 79.6, 1.7, 26.97, 80.8, 1.93, 26.99, { uv: 1, no: 'sewud' }); box('sg:p_sig', 78, 1.7, 26.97, 79.2, 1.93, 26.99, { uv: 1, no: 'sewud' }); box('sg:p_serv', 98.02, 6.6, 27.4, 98.04, 6.83, 28.6, { uv: 1, no: 'wnsud' });
  for (const [x, z] of [[36.8, 25.05], [70.3, 25.05], [55.2, 13.05]]) { cyl('c:8a1510|.35', x, .75, z + .12, .08, .08, .5, 10); cyl('dark', x, 1.25, z + .12, .04, .03, .1, 8); }
  for (const [x, z] of [[21, 26.6], [47.6, 14.7], [66, 13.3], [84.3, 25.3]]) suit0(x, z);
  bat(36.8, .02, 26.6); bat(66.2, .02, 14.6); bat(25.4, .02, 23.6);
}
const suit0 = (x, z) => { box('c:4d4334|.95', x - .3, 0, z - .2, x + .25, .32, z + .2); box('c:4d4334|.95', x - .16, .32, z - .16, x + .2, .56, z + .16); };
function rooms() {
  // Umkleide
  locker(27.02, 0, 22.4, Math.PI / 2, 6, 3); locker(28.6, 0, 16.02, 0, 6, 2); box('wood', 29.6, .42, 19.7, 33.8, .47, 20.1); for (const x of [29.8, 33.5]) box('dark', x, 0, 19.75, x + .08, .42, 20.05); solidBox(29.6, 0, 19.7, 33.8, .47, 20.1); table(35, 0, 20.4, 1.7, .9); chair(34.4, 0, 20.9, -1.3); coat(36.7, .75, 18.4, 0, [.26, .24, .15]); box('dark', 36.6, 2.05, 17, 36.95, 2.1, 19.5);
  fuse('D', 31.6, .48, 19.9); fuse('D', 36, .76, 20.8); bat(35.4, .76, 21); fixture(3, 32, 2.7, 20, 'x', 1.3, 8, 1); red(29, 2.6, 23.6, 6, .35);
  // Stellwerk
  for (let x = 40; x < 50; x += 1.1) { box('locker', x, 0, 16.02, x + 1.06, 2.2, 16.6, { ou: x, t: [.8, .95, .9] }); box('dark', x + .1, 1.2, 16.6, x + .96, 2.05, 16.61, { no: 'n' }); for (let i = 0; i < 8; i++) if (R() < .5) box(R() < .3 ? 'fxled' : 'c:22302b|.5', x + .16 + i * .095, 1.3 + (R() * 7 | 0) * .1, 16.61, x + .19 + i * .095, 1.33 + (R() * 7 | 0) * .1, 16.615, { no: 'n' }); } solidBox(40, 0, 16.02, 50, 2.2, 16.62);
  box('locker', 42.6, 0, 19.6, 42.7, .85, 20.6); box('locker', 48.3, 0, 19.6, 48.4, .85, 20.6); box('locker', 42.6, .3, 19.6, 48.4, .85, 19.7); box('wood', 42.5, .82, 19.5, 48.5, .87, 20.7, { t: [.8, .8, .8] }); at(0, .87, 0, 0, () => { box('dark', 42.6, 0, 19.5, 48.4, .95, 19.56); box('sg:panel', 42.65, .04, 19.56, 48.35, .92, 19.57, { uv: 1, no: 'newud' }); box('dark', 44.4, 0, 20.2, 46.6, .06, 20.5); for (let i = 0; i < 12; i++) cyl(i % 5 ? 'c:c8bfa4|.4' : 'c:a02318|.4', 44.55 + i * .17, .06, 20.35, .035, .03, .03, 8); }); solidBox(42.5, 0, 19.5, 48.5, 1.8, 20.7); chair(47.3, 0, 21.3, 2.7);
  hide('desk', 45.4, .62, 20.75, Math.PI, 45.4, 21.4, 'Unter das Stellpult kriechen'); fixture(3, 45, 2.9, 21.2, 'x', 1.3, 9, 1); red(40, 2.8, 22.6, 9, .7);
  world.fusebox = { x: 39.25, y: 1.4, z: 20 }; box('steel', 39.02, .8, 19.2, 39.16, 2.05, 20.8, { t: [.9, 1, .95] }); box('dark', 39.16, 1.15, 19.35, 39.17, 1.85, 20.2, { no: 'w' }); for (let i = 0; i < 5; i++) box('c:d8d2bd|.4', 39.17, 1.3, 19.41 + i * .15, 39.2, 1.72, 19.52 + i * .15); box('sg:p_volt', 39.165, 1.9, 19.35, 39.17, 2.02, 20, { uv: 1, no: 'wnsud' }); pipe('dark', 39.1, 2.05, 19.5, .1, .04, 'y');
  world.noteSpots.funk = [44.9, 1.74 - .86, 20.62, .2];
  // Trafostation
  for (const [x, z] of [[56, 18.4], [62.4, 18.4]]) { box('locker', x, .12, z, x + 2, 1.9, z + 2.4, { t: [.75, .8, .75] }); for (let i = 0; i < 9; i++) { box('locker', x - .14, .3, z + .2 + i * .24, x, 1.7, z + .26 + i * .24, { t: [.7, .75, .7] }); box('locker', x + 2, .3, z + .2 + i * .24, x + 2.14, 1.7, z + .26 + i * .24, { t: [.7, .75, .7] }); } for (let i = 0; i < 3; i++) { cyl('c:6a4028|.25', x + .5 + i * .5, 1.9, z + 1.2, .1, .06, .45, 10); cyl('steel', x + .5 + i * .5, 2.35, z + 1.2, .02, .02, 1.25, 6); } solidBox(x - .14, 0, z, x + 2.14, 2.2, z + 2.4, { tall: true }); box('sg:p_volt', x + .4, 1.2, z + 2.401, x + 1.6, 1.45, z + 2.41, { uv: 1, no: 'newud' }); }
  table(64.6, 0, 16.3, 1.2, .7, .8, 'steel'); fuse('D', 65.2, .81, 16.7); bat(59.2, .02, 23.4); red(60.4, 3.3, 18, 9, .6); fixture(3, 60.4, 3.6, 20, 'z', 1.4, 9, 1);
  // Lager
  shelf(69.2, 0, 17.6, 7.4, .55); shelf(69.2, 0, 20.6, 7.4, .55); suit0(77.8, 16.6); suit0(68.6, 23.2); suit0(75, 23.4); locker(68.02, 0, 19.75, Math.PI / 2, 1, 0); box('wood', 69.6, 0, 22.9, 71.2, .8, 23.8); solidBox(69.6, 0, 22.9, 71.2, .8, 23.8); fuse('D', 70.4, .81, 23.3); fuse('D', 73.2, .79, 21.05); bat(77.8, .57, 16.6); red(74, 2.9, 19.3, 8, .4); fixture(3, 73, 3, 19.4, 'x', 1.4, 9, 1);
  // Lüftung
  box('c:030303|1', 27.02, .1, 6, 27.05, 3.5, 10); at(27.06, 1.8, 8, Math.PI / 2, () => { for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, b = (i + 1) / 28 * 6.283, P = (q, r, z) => [Math.cos(q) * r, Math.sin(q) * r, z]; quad('steel', P(a, 1.5, .4), P(a, 1.7, .4), P(b, 1.7, .4), P(b, 1.5, .4), [0, 0, 1], [[0, 0], [.1, 0], [.1, .1], [0, .1]]); quad('steel', P(b, 1.5, 0), P(b, 1.5, .4), P(a, 1.5, .4), P(a, 1.5, 0), [-Math.cos(a), -Math.sin(a), 0], [[0, 0], [.2, 0], [.2, .1], [0, .1]]); quad('steel', P(a, 1.7, 0), P(a, 1.7, .4), P(b, 1.7, .4), P(b, 1.7, 0), [Math.cos(a), Math.sin(a), 0], [[0, 0], [.2, 0], [.2, .1], [0, .1]]); } }); solidBox(27, 0, 6.2, 27.6, 3.5, 9.8);
  box('steel', 29, 2.5, 4.3, 38.9, 3.3, 5.3, { t: [.8, .8, .8] }); box('steel', 34, 2.5, 5.3, 35, 3.3, 11.9, { t: [.8, .8, .8] }); box('locker', 35.5, 0, 9.6, 38.9, 1.5, 11.6, { t: [.7, .8, .8] }); solidBox(35.5, 0, 9.6, 39, 1.5, 11.6); locker(37.6, 0, 4.02, 0, 2, 0); fuse('E', 36.3, 1.51, 10.3); bat(30, .02, 4.6); fixture(3, 32, 3.6, 8, 'z', 1.4, 9, 1); red(38.6, 3.2, 7.4, 8, .5); lamp(2, 28.2, 1.8, 8, 9, .7);
  // Fundbüro
  shelf(41.2, 0, 4.1, 7.6, .6, .3); for (let i = 0; i < 11; i++) suitcase(41.7 + i * .66, [.18, .78, 1.38][i % 3], 4.42, R() * .3, .8 + R() * .25, ['4a2a1c', '2a3438', '5b4a2c', '3a1a18', '6a655a'][i % 5]); shelf(41.2, 0, 8, 4.6, .5, .2); for (let i = 0; i < 6; i++) suitcase(41.7 + i * .7, [.78, .18, 1.38][i % 3], 8.25, R() * .3, .85, ['5b4a2c', '2a3438', '4a2a1c'][i % 3]);
  box('dark', 47.2, 1.72, 8.2, 50, 1.76, 8.24); for (const x of [47.2, 49.96]) box('dark', x, 0, 8, x + .04, 1.76, 8.44); for (let i = 0; i < 6; i++) coat(47.5 + i * .44, .42, 8.22, 1.57, [[.2, .2, .22], [.3, .2, .12], [.12, .16, .14], [.24, .1, .1], [.32, .3, .24], [.14, .14, .2]][i]); solidBox(47.2, 0, 8, 50, 1.76, 8.44);
  table(43, 0, 10.3, 1.5, .8); chair(42.4, 0, 10.8, -1.4); locker(50.98, 0, 5.4, -Math.PI / 2, 2, 1); fuse('E', 43.6, .76, 10.7); fuse('E', 42.8, .79, 8.3); bat(49.6, .02, 10.9); world.noteSpots.fund = [44, .755, 10.6, .4]; fixture(3, 46, 2.7, 7, 'x', 1.3, 8, 1); fixture(2, 47.5, 2.7, 9.6, 'x', 1.2, 8, .8);
  // Pumpenraum
  for (const x of [56.4, 59.4, 62.4]) { cyl('locker', x, .25, 6.2, .55, .55, 1.3, 16, { t: [.9, 1, 1] }); cyl('locker', x, 1.55, 6.2, .55, .2, .3, 16); cyl('steel', x, 1.8, 6.2, .14, .14, 1.6, 10); box('concrete', x - .8, 0, 5.4, x + .8, .25, 7); cyl('steel', x + .5, .8, 6.2, .13, .13, 2.5, 10, { ax: 'x' }); cyl('steel', x, 1.1, 6.7, .03, .03, .16, 8, { ax: 'z' }); for (let q = 0; q < 12; q++) { const u = q / 12 * 6.283, cx = x + Math.cos(u) * .2, cy_ = 1.1 + Math.sin(u) * .2; box('c:5a1410|.45', cx - .055, cy_ - .05, 6.82, cx + .055, cy_ + .05, 6.85); } box('c:5a1410|.45', x - .2, 1.085, 6.825, x + .2, 1.115, 6.845); box('c:5a1410|.45', x - .015, .9, 6.825, x + .015, 1.3, 6.845); solidBox(x - .7, 0, 5.4, x + .7, 2, 7, { tall: true }); } pipe('steel', 55, 3.1, 4.4, 12, .2, 'x'); pipe('steel', 55, 2.6, 4.3, 12, .12, 'x'); table(64.8, 0, 9.8, 1.5, .8, .8, 'steel'); fuse('E', 65.6, .81, 10.3); fuse('E', 60.9, .02, 5); bat(56, .02, 11.4); world.noteSpots.pumpe = [65.1, .805, 10.1, -.3]; red(61, 3, 10.4, 9, .65); fixture(3, 61, 3.4, 8.6, 'x', 1.4, 10, 1); box('locker', 66.5, .3, 5.4, 66.98, 2, 8.4, { t: [.8, .9, .85] }); solidBox(66.5, 0, 5.4, 67, 2, 8.4);
  // Ruheraum
  for (const x of [69.6, 73, 76.4]) { for (const y of [.34, 1.35]) { box('dark', x, y, 4.1, x + 2.1, y + .08, 5.05); box('cloth', x + .03, y + .08, 4.13, x + 2.07, y + .24, 5.02, { t: [.65, .63, .55] }); box('cloth', x + .06, y + .24, 4.2, x + .5, y + .34, 4.95, { t: [.8, .78, .7] }); if (R() < .7) box('cloth', x + .7, y + .2, 4.1, x + 2.08, y + .29, 5.07, { t: [.3, .34, .28] }); } for (const a of [0, 2.04]) for (const b of [4.1, 4.99]) box('dark', x + a, 0, b, x + a + .06, 1.9, b + .06); solidBox(x, 0, 4.1, x + 2.1, 1.7, 5.05); hide('bed', x + 1.1, .22, 5.12, Math.PI, x + 1.1, 5.8, 'Unter das Bett kriechen'); }
  table(78.6, 0, 9.6, 1.8, .9); chair(78, 0, 10, -1.5); locker(69.02, 0, 10.9, Math.PI / 2, 3); fuse('E', 79.5, .76, 10); fuse('E', 74, .6, 4.55); bat(79.9, .76, 10.2); world.noteSpots.arzt = [79, .755, 9.9, .2]; fixture(3, 74, 2.6, 8, 'x', 1.3, 9, 1); red(80, 2.5, 6, 7, .4);
}
function mezz() {
  for (const [x, z] of [[104, 35], [104, 43], [110, 43]]) { for (const [a, b, c, d] of [[x - .015, z + .06, x + 1.015, z + .94], [x + .06, z - .015, x + .94, z + 1.015]]) box('sg:col', a, 6.8, b, c, 7.22, d, { uv: 1, no: a < x ? 'nsud' : 'ewud' }); box('dark', x - .03, 5, z - .03, x + 1.03, 5.16, z + 1.03, { no: 'd' }); }
  for (const x of [100, 107, 113.5]) for (const z of [36.5, 39.5, 46]) fixture(3, x, 8.2, z, 'x', 1.5, 9, .85); fixture(2, 107, 8.2, 41.5, 'x', 1.5, 11, 1.05); red(98.6, 7.6, 34, 10, .7); red(115.6, 7.8, 47, 10, .6);
  exitSign(116.8, 7.5, 39.5, 'x', 11, .85); red(122, 8.4, 39.5, 6, .3);
  for (const z of [31.2, 32.4]) { box('yellow', 98.02, 5, z, 98.6, 6.95, z + 1); box('sg:ticket', 98.6, 5.02, z + .02, 98.615, 6.93, z + .98, { uv: 1, no: 'wnsud' }); solidBox(98, 5, z, 98.6, 7, z + 1); }
  box('dark', 105.4, 6.3, 48.93, 107.6, 7.45, 48.97); box('sg:plan', 105.45, 6.35, 48.92, 107.55, 7.4, 48.93, { uv: 1, no: 'sewud' });
  for (const [i, x] of [[1, 111.4], [3, 113.6]]) { box('steel', x - .05, 5.95, 48.94, x + 2.05, 7.05, 48.98); box('sg:ad' + i, x, 6, 48.93, x + 2, 7, 48.94, { uv: 1, no: 'sewud' }); }
  bench(100.2, 5, 44.4, 2.4); bench(112.6, 5, 36.4, 2.4); fuse('A', 101.6, 5.5, 44.7); bat(113, 5.5, 36.7); suit0y(115.6, 5, 45.8);
  // Kiosk: Außenseite mit Rollladen
  for (const [a, b] of [[111.9, 116.6]]) { for (let y = 5.9; y < 7.3; y += .09) box('locker', a, y, 35, b, y + .075, 35.03, { t: [1, 1, .95] }); box('wood', a, 5.82, 34.98, b, 5.88, 35.25); box('sg:d_kiosk', 113, 7.45, 35, 115.4, 7.9, 35.04, { uv: 1, no: 'newud' }); }
  box('wood', 112.3, 5.85, 33.3, 115.9, 5.9, 33.98); box('locker', 112.3, 5, 33.85, 115.9, 5.85, 33.95); box('locker', 112.3, 5, 33.35, 112.35, 5.85, 33.9); solidBox(112.3, 5, 33.3, 115.98, 5.9, 34); shelf(112.4, 5, 30.05, 3.5, .4, .8); hide('desk', 114.6, 5.55, 33.25, 0, 114.6, 32.6, 'Unter den Tresen kriechen'); world.noteSpots.zeitung = [113.4, 5.905, 33.6, 3]; fuse('A', 115.3, 5.91, 33.6); bat(115.5, 5.02, 31.6); fixture(3, 114, 7.6, 32, 'x', 1.2, 6, 1); red(112.4, 7.5, 33.6, 5, .3);
  // Aufsicht
  table(105.2, 5, 23.1, 4.4, .9); for (const x of [105.6, 106.5]) { box('dark', x, 5.8, 23.15, x + .7, 6.35, 23.6); box('sg:crt', x + .05, 5.85, 23.6, x + .65, 6.3, 23.605, { uv: 1, no: 'newud' }); } box('c:15181a|.4', 108.4, 5.75, 23.4, 108.75, 5.83, 23.65); box('c:15181a|.4', 108.36, 5.83, 23.45, 108.79, 5.88, 23.55); world.phone = { x: 108.57, y: 5.86, z: 23.5 }; paper(107.75, 5.753, 23.7, .1); box('c:1d3a30|.7', 107.45, 5.75, 23.5, 108.1, 5.756, 23.95); chair(107.2, 5, 24.6, 3); locker(110.98, 5, 26, -Math.PI / 2, 2, 1); box('wood', 104.02, 5, 26.4, 104.5, 6.1, 28.2); solidBox(104, 5, 26.4, 104.5, 6.1, 28.2); bat(104.3, 6.11, 27); box('dark', 104.02, 6.4, 24.2, 104.04, 7.3, 26); box('sg:plan', 104.04, 6.45, 24.25, 104.05, 7.25, 25.95, { uv: 1, no: 'wnsud' });
  fixture(3, 107.5, 7.7, 25.5, 'x', 1.4, 8, 1.3); red(110.5, 7.5, 23.5, 7, .6); world.log = { x: 107.77, y: 5.77, z: 23.72 }; world.noteSpots.dienst = [109.3, 5.755, 23.7, -.2]; world.start = { x: 107.3, z: 26.6, yaw: 0 };
  // Toiletten
  for (const x of [105.6, 107.2, 108.8, 110.4]) { box('locker', x, 5.12, 54, x + .04, 7.05, 56, { t: [1.1, 1.15, 1.05] }); solidBox(x - .02, 5, 54, x + .06, 7, 56, { nav: false }); } for (let i = 0; i < 5; i++) { const x = 104 + i * 1.6 + (i === 0 ? 0 : .04), o = [1.4, 0, 1.2, .5, 1.5][i]; cyl('c:cfd2cc|.15', x + .75, 5, 55.45, .16, .2, .4, 12); box('c:cfd2cc|.15', x + .55, 5.4, 55.65, x + .95, 5.85, 55.9); at(x + .04, 5, 54, -o, () => box('locker', 0, .12, 0, .75, 2.05, .035, { t: [1.1, 1.15, 1.05] })); box('locker', x + .85, 5.12, 54, x + 1.56, 7.05, 54.04, { t: [1.1, 1.15, 1.05] }); solidBox(x + .85, 5, 54, x + 1.56, 7, 54.05, { nav: false }); }
  hide('stall', 105.95, 6.3, 53.92, 0, 105.95, 53.2, 'In der Kabine verstecken'); solidBox(105.6, 5, 53.98, 106.45, 7, 54.05, { nav: false }); for (let x = 104; x < 113; x++) for (const z of [54, 55]) M.navOff[I(x, z)] = 1;
  for (const z of [51, 52, 53]) { box('c:cfd2cc|.15', 104.02, 5.75, z - .3, 104.5, 5.9, z + .3); cyl('steel', 104.12, 5.9, z, .02, .02, .18, 6); box('c:26302e|.08|.9', 104.02, 6.2, z - .32, 104.03, 7.1, z + .32, { no: 'wnsud' }); } solidBox(104, 5, 50.7, 104.5, 5.9, 53.3); fuse('A', 104.28, 5.91, 52.5); bat(111.8, 5.02, 53.4); fixture(2, 108.5, 7.7, 52, 'x', 1.2, 8, 1); fixture(3, 106, 7.7, 52, 'x', 1.2, 7, .8);
  // Putzraum
  shelf(100.1, 5, 53.4, 2.8, .5); cyl('c:b8a020|.5', 102.5, 5, 51.4, .18, .22, .3, 12); fuse('A', 102.6, 5.32, 51.4); red(101.5, 7.5, 51.5, 5, .4); fixture(3, 101.5, 7.7, 51.5, 'x', 1.2, 5, .8);
  // Rolltreppen: Balustraden und Handläufe
  for (const z of [36.02, 37.96, 40.04, 41.9]) { const s = 5 / 12, y = x => (x - 86) * s; for (const w of [-.03, .05]) quad('steel', [86, .1, z + w], [98, 5.1, z + w], [98, 5.95, z + w], [86, .95, z + w], [0, 0, Math.sign(w)], [[0, 0], [6, 0], [6, .5], [0, .5]]); quad('steel', [98, .1 + 5, z - .03], [86, .1, z - .03], [86, .95, z - .03], [98, 5.95, z - .03], [0, 0, -1], [[0, 0], [6, 0], [6, .5], [0, .5]]); for (let x = 86; x < 98; x += .5) box('dark', x, y(x) + .92, z - .06, x + .52, y(x + .5) + 1, z + .08, { t: [.5, .5, .5] }); }
  red(92, 6.1, 38.9, 10, .7); fixture(3, 90, 5.7, 39, 'x', 1.4, 8, .9); fixture(3, 95, 7.8, 39, 'x', 1.4, 8, .9);
}
const suit0y = (x, y, z) => at(x, y, z, .3, () => { box('c:4d4334|.95', -.3, 0, -.2, .25, .32, .2); });
function tunnelStuff() {
  red(4, 2.4, 30.3, 10, .7); red(17, 2.4, 44.4, 10, .7); red(90, 2.4, 30.3, 9, .55); red(92, 2.4, 47.6, 9, .55); red(12.2, 1.1, 28.4, 5, .4); red(7.5, 1.2, 36, 6, .3);
  box('locker', 11.05, -1, 28.05, 11.9, 1, 28.5); solidBox(11, -1, 28, 11.9, 1, 28.5); locker(12.7, -1, 28.02, 0, 1, 0); fuse('C', 11.5, 1.01, 28.3);
  box('locker', 14.1, -1, 49.4, 15.5, .1, 49.95); solidBox(14, -1, 49.4, 15.5, .1, 50); fuse('C', 14.7, .11, 49.65); box('locker', 94.6, -1, 30.6, 95.9, .2, 32); solidBox(94.6, -1, 30.6, 96, .2, 32); fuse('C', 95, .21, 31.2); suit0y(94.8, -1, 46.6); fuse('C', 94.8, -.67, 46.6); bat(88.5, -.98, 33.4); bat(2, -.98, 31.8);
  for (const z of [30, 44]) box('concrete', 95.7, -1, z, 95.98, 2.9, z + 4); box('concrete', .02, -1, 30, .25, 2.9, 34);
  // Gedenkstätte im Querschlag
  const L = [], c = i => 6.35 + (i % 8) * .3; for (let i = 0; i < 23; i++) { const h = .06 + R() * .14, x = c(i) + R() * .08, z = 40.2 + (i / 8 | 0) * .24 + R() * .06; cyl('c:6a1612|.4', x, -1, z, .045, .045, h, 8); if (i === 4 || i === 11 || i === 17) L.push([x, -1 + h + .03, z]); } for (const p of L) { world.halos.push({ ch: 4, x: p[0], y: p[1], z: p[2], s: .5 }); cyl('fxflame', p[0], p[1] - .03, p[2], .012, .002, .06, 5); }
  box('sg:mem', 7, -.95, 40.98, 7.6, -.2, 41, { uv: 1, no: 'sewud' }); box('wood', 6.4, -1, 41, 8.4, -.1, 41.06, { t: [.6, .6, .6] }); for (let i = 0; i < 7; i++) { cyl('c:2d3a22|.8', 6.5 + i * .28, -.98, 40.9, .012, .008, .3, 5); cyl('c:4a2424|.8', 6.5 + i * .28, -.7, 40.9, .035, .02, .05, 7); } solidBox(6.3, -1, 40.1, 8.6, -.4, 41.06); world.noteSpots.selbst = [7.7, -.995, 39.95, .15];
}
function trainP() { for (const [x, o] of [[40, { open: [{ side: 1, i: 1 }], head: true, gang: [1] }], [58, { open: [{ side: 1, i: 1 }], tail: true, gang: [-1] }]]) at(x, 0, 31, 0, () => buildCar(o)); for (const s of [[40.5, 41.7], [44.3, 47.7], [50.3, 53.7], [56.3, 57.6], [58.5, 59.7], [62.3, 65.7], [68.3, 71.7], [74.3, 75.6]]) { solidBox(s[0], 0, 31.05, s[1], .5, 31.6, { nav: false }); solidBox(s[0], 0, 33.4, s[1], .5, 33.95, { nav: false }); }
  fuse('B', 74.9, .51, 31.4); fuse('B', 45.6, .51, 33.6); bat(53, .51, 31.4); bat(63, .51, 33.6); lamp(2, 62, 2.2, 32.5, 6, .8); suitcaseAt(71, 0, 32.5); }
function suitcaseAt(x, y, z) { world.cases.push([x, y, z]); }

function dynamics(g) {
  world.dyn = {};
  for (const [x, z, ax, k] of DOORS) { // Schwingtüren, Angel an der linken Zarge
    const y = fy[I(x, z)], m = dyn(() => { box('locker', 0, .01, -.03, .92, 2.06, .03, { t: [1, 1.05, .95] }); box('steel', .8, .98, -.07, .84, 1.02, .07); box('steel', .72, .99, .06, .84, 1.01, .075); box('steel', .72, .99, -.075, .84, 1.01, -.06); box('sg:d_' + k, .16, 1.5, .031, .76, 1.63, .034, { uv: 1, no: 'newud' }); box('sg:d_' + k, .16, 1.5, -.034, .76, 1.63, -.031, { uv: 1, no: 'sewud' }); });
    const p = new T.Group(); p.add(m); p.position.set(ax === 'x' ? x + .04 : x + .5, y, ax === 'x' ? z + .5 : z + .96); p.rotation.y = ax === 'x' ? 0 : Math.PI / 2; g.add(p);
    const b = ax === 'x' ? { x0: x, z0: z + .42, x1: x + 1, z1: z + .58 } : { x0: x + .42, z0: z, x1: x + .58, z1: z + 1 }; const box_ = addBox({ ...b, y0: y, y1: y + 2.1, nav: false }); const d = { x: x + .5, z: z + .5, y, ax, k, grp: p, base: p.rotation.y, open: 0, want: 0, dir: 1, box: box_, cell: I(x, z), busy: false }; world.doors.push(d); M.doorAt.set(d.cell, d);
    if (ax === 'x') for (const s of [z - .012, z + .97]) { box('dark', x - .06, y, s, x + .03, y + 2.16, s + .042); box('dark', x + .97, y, s, x + 1.06, y + 2.16, s + .042); box('dark', x - .06, y + 2.1, s, x + 1.06, y + 2.18, s + .042); } else for (const s of [x - .012, x + .97]) { box('dark', s, y, z - .06, s + .042, y + 2.16, z + .03); box('dark', s, y, z + .97, s + .042, y + 2.16, z + 1.06); box('dark', s, y + 2.1, z - .06, s + .042, y + 2.18, z + 1.06); }
  }
  const D = world.dyn, add = (n, fn, x, y, z, ry = 0) => { const m = dyn(fn); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return D[n] = m; };
  add('gate', () => { for (let z = 0; z <= 5; z += .16) box('steel', -.02, 0, z, .02, 3.2, z + .035); for (const y of [.05, .8, 1.6, 2.4, 3.1]) box('steel', -.035, y, 0, .035, y + .06, 5); }, 119, 5, 37);
  add('bulk', () => { box('locker', 0, 0, 0, .5, 3.9, 4, { t: [.8, .85, .8] }); for (const z of [.4, 1.5, 2.5, 3.4]) box('steel', .5, .1, z, .62, 3.8, z + .16); for (const y of [.5, 1.9, 3.2]) box('steel', .5, y, .1, .66, y + .18, 3.9); box('yellow', .66, 1.7, 1.2, .68, 2.3, 2.8); }, .02, -1, 44);
  const fan = add('fan', () => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = Math.cos(a), s = Math.sin(a), P = (r, w, z) => [c * r - s * w, s * r + c * w, z]; for (const n of [1, -1]) { const q = [P(.2, -.12, .08), P(1.42, -.3, .14), P(1.42, .3, -.06), P(.2, .12, -.04)]; if (n < 0) q.reverse(); quad('dark', ...q, [0, 0, n], [[0, 0], [.6, 0], [.6, .3], [0, .3]]); } } cyl('steel', 0, 0, -.1, .24, .2, .3, 14, { ax: 'z' }); }, 27.32, 1.8, 8, Math.PI / 2); fan.traverse(o => { o.matrixAutoUpdate = true; });
  add('lever', () => { box('c:a02318|.4', 0, -.03, -.03, .3, .03, .03); cyl('c:15181a|.4', .3, 0, 0, .05, .05, .001, 10, { ax: 'x' }); box('c:15181a|.4', .26, -.09, -.05, .36, .09, .05); }, 39.18, 1.35, 20.55); D.lever.rotation.z = .7;
  D.slots = []; for (let i = 0; i < 5; i++) { const f = dyn(fuseGeo); f.position.set(39.24, 1.51, 19.465 + i * .15); f.visible = false; g.add(f); D.slots.push(f); }
  world.cases.push([33.5, .0, 39.6], [100.5, 5, 40.2], [78.4, 0, 26.4], [53.5, 0, 14.5]); D.case = dyn(() => suitcase(0, 0, 0, 0, 1.15, '3a1a18')); g.add(D.case);
  const car = dyn(() => { box('dark', 0, 0, 0, .01, .01, .01); }); car.clear(); // Zug, der am Ende einfährt
  [{ open: [], tail: false, head: true, gang: [1] }, { open: [], tail: true, gang: [-1] }].forEach((o, i) => { for (const op of [false, true]) { const c = dyn(() => buildCar({ ...o, lit: '2', open: op ? [{ side: 0, i: 0 }, { side: 0, i: 1 }, { side: 0, i: 2 }] : [] })); c.position.set(i * 18, 0, 0); c.userData.open = op; c.visible = !op; car.add(c); } });
  car.position.set(-60, 0, 44.05); car.visible = false; g.add(car); D.train = car;
}
export function fuseGeo() { cyl('c:e8e2d0|.25', 0, -.09, 0, .035, .035, .18, 12); cyl('c:b08a3a|.3|.8', 0, -.12, 0, .038, .038, .04, 12); cyl('c:b08a3a|.3|.8', 0, .08, 0, .038, .038, .04, 12); cyl('c:a02318|.4', 0, -.02, 0, .0365, .0365, .04, 12, { cap: false }); }
export function batGeo() { cyl('c:1c2a30|.3', 0, 0, 0, .028, .028, .1, 10); cyl('c:c98a2a|.3|.5', 0, .1, 0, .028, .028, .03, 10); cyl('steel', 0, .13, 0, .01, .01, .01, 8); }
export function noteGeo() { box('sg:paper', -.11, 0, -.15, .11, .004, .15, { uv: 1, no: 'd' }); }

export async function buildWorld(step) {
  await step(.1, 'Fliesen werden gebrannt'); const tx = makeTextures(); setTextures(tx); world.tx = tx;
  await step(.5, 'Schilder werden montiert'); world.signs = makeSigns();
  const basic = (k, c, o = {}) => { const m = new T.MeshBasicMaterial({ color: c, ...o }); setMat(k, m); return m; };
  world.lampMat = [0, 1, 2, 3].map(i => basic('fxl' + i, 0xffffff)); world.boothMat = basic('fxbooth', 0x1a1510); basic('fxled', 0xff3a20); basic('fxflame', 0xffb050); basic('fxtrainlampP', 0x111210); world.trainLamp = basic('fxtrainlampL', 0xfff0cc);
  setMat('fxglass', new T.MeshStandardMaterial({ color: 0x0a100f, roughness: .06, metalness: .3, transparent: true, opacity: .42, side: 2, depthWrite: false }));
  for (const [k, m] of [['car', .3], ['carred', .3], ['steel', .6], ['dark', .3], ['lino', 0], ['cloth', 0]]) setMat(k + '2', patch(new T.MeshStandardMaterial({ ...tx[k], roughness: 1, metalness: m, vertexColors: true }), { glow: glow.warm, grime: .4 }));
  await step(.62, 'Gleise werden verlegt'); shell(); rails(); hall(); corridors(); rooms(); mezz(); tunnelStuff(); trainP(); dynamics(world.group);
  flush(world.group); M.placeTrain();
  for (const c of world.group.children) if (c.isMesh && (c.material === mat('ballast') || c.material.isMeshBasicMaterial)) c.castShadow = false;
  await step(.8, 'Notlicht wird geprüft'); bakeLights(); M.finishNav([world.start.x, world.start.z], world.doors.map(d => d.box)); await step(.9, 'Betriebsschluss');
  return world;
}
