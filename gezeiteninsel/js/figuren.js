// Alle Sprites entstehen hier Pixel für Pixel, ohne Bilddateien.
import { canvas, hex, abgr, rng } from './util.js';

const memo = {}, C = c => memo[c] || (memo[c] = abgr(...hex(c)));
class P {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c ? C(c) : 0; }
  r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  o(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) this.set(x, y, c); return this; }
  l(x0, y0, x1, y1, c, t = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.r(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), t, t, c); return this; }
  poly(pts, c) { const ys = pts.map(p => p[1]); for (let y = Math.min(...ys) | 0; y <= Math.max(...ys); y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y + .5) !== (by <= y + .5)) xs.push(ax + (y + .5 - ay) / (by - ay) * (bx - ax)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c); } return this; }
  rand(c) { const s = this.d.slice(), { w, h } = this, k = C(c); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!s[y * w + x] && (x && s[y * w + x - 1] || x < w - 1 && s[y * w + x + 1] || y && s[(y - 1) * w + x] || y < h - 1 && s[(y + 1) * w + x])) this.d[y * w + x] = k; return this; }
  aus(flip) { const c = canvas(this.w, this.h), g = c.getContext('2d'), im = g.createImageData(this.w, this.h); new Uint32Array(im.data.buffer).set(this.d); g.putImageData(im, 0, 0); if (!flip) return c; const f = canvas(this.w, this.h), q = f.getContext('2d'); q.scale(-1, 1); q.drawImage(c, -this.w, 0); return f; }
}
const INK = '#1d2330', mk = (w, h, f, ink = INK) => { const p = new P(w, h); f(p); if (ink) p.rand(ink); return p.aus(); };

// ---------- Menschen ----------
const LOOK = {
  held: { mu: '#26405c', mu2: '#3a5f83', ja: '#d5452f', ja2: '#a93224', ho: '#33415a', st: '#5b3d2a', ha: '#efbf97', haar: '#7a4a2a', bom: '#f3e6c8' },
  fischerin: { mu: '#f0b429', mu2: '#ffd35e', ja: '#f0b429', ja2: '#c98d1c', ho: '#3f5d52', st: '#26352f', ha: '#e2a77e', haar: '#5b3420', krempe: '#c98d1c', lang: true },
  zimmermann: { mu: '#6b4a30', mu2: '#8b6442', ja: '#4d79a8', ja2: '#38597d', ho: '#7b5a3a', st: '#3a2a20', ha: '#c98f68', haar: '#8d8d88', krempe: '#543822', bart: '#a9a9a2' },
  funkerin: { mu: '#33333f', mu2: '#4b4b5c', ja: '#7a4f86', ja2: '#5a3866', ho: '#39405a', st: '#23232e', ha: '#8d5a3c', haar: '#231a1c', ohr: '#d8d8d0', lang: true }
};
function mensch(L, dir, f) { // dir 0 vorn, 1 hinten, 2 Seite
  return p => {
    const y = f ? 1 : 0, a = f === 1 ? 1 : f === 2 ? -1 : 0;
    if (dir === 2) { p.r(5 + a * 2, 15, 3, 4 - (a > 0 ? 1 : 0), L.ho).r(7 - a * 2, 15, 3, 4 - (a < 0 ? 1 : 0), L.ho).r(5 + a * 2, 18 - (a > 0 ? 1 : 0), 4, 2, L.st).r(7 - a * 2, 18 - (a < 0 ? 1 : 0), 4, 2, L.st); }
    else { p.r(4, 15, 3, 4, L.ho).r(8, 15, 3, 4, L.ho).r(4, 18 - (a > 0 ? 1 : 0), 3, 2, L.st).r(8, 18 - (a < 0 ? 1 : 0), 3, 2, L.st); if (a > 0) p.r(4, 19, 3, 1, null); if (a < 0) p.r(8, 19, 3, 1, null); }
    p.r(3, 9 + y, 9, 7, L.ja).r(3, 14 + y, 9, 2, L.ja2);
    if (dir === 0) { p.r(7, 9 + y, 1, 6, L.ja2).r(2, 10 + y + a, 2, 4, L.ja2).r(11, 10 + y - a, 2, 4, L.ja2).r(2, 14 + y + a, 2, 1, L.ha).r(11, 14 + y - a, 2, 1, L.ha); }
    else if (dir === 1) { p.r(2, 10 + y - a, 2, 4, L.ja2).r(11, 10 + y + a, 2, 4, L.ja2); }
    else p.r(6 + a, 10 + y, 3, 4, L.ja2).r(7 + a * 2, 14 + y, 2, 1, L.ha);
    p.r(4, 3 + y, 7, 6, L.ha); if (L.lang) p.r(3, 4 + y, 9, 5, L.haar).r(4, 3 + y, 7, 6, L.ha);
    if (dir === 0) { p.r(5, 6 + y, 1, 2, INK).r(9, 6 + y, 1, 2, INK).r(4, 5 + y, 7, 1, L.haar); if (L.bart) p.r(4, 8 + y, 7, 2, L.bart); }
    else if (dir === 1) p.r(4, 3 + y, 7, 6, L.haar); else { p.r(9, 6 + y, 1, 2, INK).r(4, 4 + y, 3, 4, L.haar); if (L.bart) p.r(7, 8 + y, 4, 2, L.bart); }
    p.r(4, 1 + y, 7, 3, L.mu).r(4, 1 + y, 5, 1, L.mu2); if (L.bom) p.r(3, 3 + y, 9, 2, L.mu2).r(6, 0, 3, 1 + y, L.bom); if (L.krempe) p.r(dir === 2 ? 3 : 2, 4 + y, 11, 1, L.krempe); if (L.ohr) p.r(3, 5 + y, 1, 3, L.ohr).r(11, 5 + y, 1, 3, L.ohr).r(4, 1 + y, 7, 1, L.ohr);
  };
}
export const S = {};
export function makeSprites() {
  for (const k in LOOK) S[k] = [0, 1, 2].map(d => [0, 1, 2].map(f => { const p = new P(15, 21); mensch(LOOK[k], d, f)(p); p.rand(INK); return [p.aus(), p.aus(true)]; }));
  S.sack = [mk(9, 8, p => p.o(4.5, 4.5, 3, 3, '#b48a57').r(3, 1, 3, 1, '#8b6539')), mk(11, 10, p => p.o(5.5, 5.5, 4, 4, '#b48a57').o(4.5, 4.5, 2, 2, '#cfa671').r(4, 1, 3, 1, '#8b6539')), mk(13, 13, p => p.o(6.5, 7, 5, 5, '#b48a57').o(5.5, 5.5, 2.5, 2.5, '#cfa671').r(5, 1, 3, 1, '#8b6539'))];

  // ---------- Funde ----------
  const holz = (p, x, y) => p.r(x, y, 11, 3, '#9a6d43').r(x, y, 11, 1, '#c2935f').r(x, y, 2, 3, '#e0bb86').r(x + 5, y + 1, 3, 1, '#7a5230');
  const met = (p, x, y) => p.o(x + 4, y + 4, 4, 4, '#8b979c').r(x + 1, y + 1, 4, 1, '#c5d0d2').o(x + 4, y + 4, 1.6, 1.6, '#4d5960').r(x + 5, y + 5, 3, 2, '#b06a3c');
  const mus = (p, x, y) => p.o(x + 4, y + 4, 4, 3.4, '#f1d9cf').r(x + 3, y + 1, 1, 6, '#d99a8f').r(x + 5, y + 1, 1, 6, '#d99a8f').r(x + 1, y + 3, 1, 3, '#d99a8f').r(x + 3, y + 7, 3, 1, '#b8786e');
  S.holz = [mk(15, 8, p => holz(p, 2, 3)), mk(16, 11, p => { holz(p, 1, 2); holz(p, 3, 6); }), mk(18, 14, p => { holz(p, 5, 2); holz(p, 1, 5); holz(p, 4, 9); })];
  S.met = [mk(11, 11, p => met(p, 1, 1)), mk(18, 13, p => { met(p, 8, 1); met(p, 1, 3); }), mk(20, 18, p => { met(p, 6, 1); met(p, 1, 7); met(p, 10, 8); })];
  S.musch = [mk(11, 10, p => mus(p, 1, 1)), mk(18, 13, p => { mus(p, 8, 1); mus(p, 1, 4); }), mk(19, 17, p => { mus(p, 5, 1); mus(p, 1, 7); mus(p, 10, 8); })];
  S.food = [mk(16, 11, p => p.o(8, 5.5, 5, 3, '#6fa3b8').r(5, 3, 6, 1, '#a9d0db').poly([[12, 5], [15, 2], [15, 10]], '#4f8197').r(4, 4, 1, 1, INK))];
  S.kiste = [mk(18, 16, p => p.r(1, 4, 16, 11, '#9b6a3c').r(1, 4, 16, 2, '#c59158').r(1, 9, 16, 1, '#6d4726').r(1, 4, 2, 11, '#76818a').r(15, 4, 2, 11, '#76818a').r(7, 7, 4, 4, '#e3b64c').r(8, 8, 2, 2, '#7b5516'))];
  S.icon = { holz: S.holz[0], met: S.met[0], musch: S.musch[0], food: S.food[0] };
  S.linse = mk(15, 17, p => p.o(7.5, 8.5, 5.5, 7, '#9fd8dc').o(6.5, 7, 3, 4.5, '#e4fbf5').r(2, 5, 11, 1, '#5fa9b4').r(2, 11, 11, 1, '#5fa9b4').r(4, 1, 7, 1, '#c99d3f').r(4, 15, 7, 1, '#c99d3f'));

  // ---------- Bauten ----------
  S.damm = [0, 1].map(st => Array.from({ length: 16 }, (_, m) => { // Bits: 1 Nord, 2 Ost, 4 Süd, 8 West
    const p = new P(16, 25), x0 = m & 8 ? 0 : 1, x1 = m & 2 ? 16 : 15, y0 = m & 1 ? 0 : 4, [a, b, c, d, e] = st ? ['#b9bfb8', '#98a09c', '#727c7e', '#535d63', '#3e474e'] : ['#d0a066', '#b28150', '#8c6038', '#6a462a', '#4e3220'];
    p.r(x0, y0, x1 - x0, 16 - y0, b); p.r(x0, 16, x1 - x0, 8, d);
    if (st) { for (let y = y0; y < 16; y += 4) for (let x = x0 - (y >> 2 & 1) * 4; x < x1; x += 8) p.r(Math.max(x, x0), y, Math.min(7, x1 - x), 3, a), p.r(Math.max(x, x0), y + 2, Math.min(7, x1 - x), 1, b); p.r(x0, 16, x1 - x0, 1, c); for (let y = 17; y < 24; y += 3) for (let x = -(y & 1) * 4; x < 16; x += 8) p.r(Math.max(x, x0), y, Math.min(7, x1 - x), 2, c); p.r(x0, 23, x1 - x0, 1, e); }
    else { for (let x = x0; x < x1; x += 4) { p.r(x, y0, Math.min(3, x1 - x), 16 - y0, a); p.r(x + 1, y0, 1, 16 - y0, b); p.r(x, 16, Math.min(3, x1 - x), 8, c); p.r(x, 16, Math.min(3, x1 - x), 1, e); } p.r(x0, y0 + 4, x1 - x0, 1, '#e8d3a0'); p.r(x0, 12, x1 - x0, 1, '#e8d3a0'); p.r(x0, 19, x1 - x0, 1, e); }
    if (!(m & 8)) p.r(0, y0, 1, 24 - y0, INK); if (!(m & 2)) p.r(15, y0, 1, 24 - y0, INK); if (!(m & 1)) p.r(0, y0 - 1, 16, 1, INK); if (!(m & 4)) p.r(0, 24, 16, 1, INK); return p.aus();
  }));
  S.steg = mk(16, 18, p => { for (let y = 1; y < 15; y += 5) p.r(0, y, 16, 4, '#b98a58').r(0, y, 16, 1, '#dcb380').r(0, y + 3, 16, 1, '#8b6239').r(2, y + 1, 1, 1, '#5b3f26').r(13, y + 1, 1, 1, '#5b3f26'); p.r(1, 15, 2, 3, '#5b3f26').r(13, 15, 2, 3, '#5b3f26'); }, null);
  S.lager = mk(20, 26, p => p.r(2, 12, 16, 12, '#a9764a').r(2, 12, 16, 1, '#d09a64').r(2, 17, 16, 1, '#7a5232').r(2, 21, 16, 1, '#7a5232').poly([[0, 12], [4, 3], [16, 3], [20, 12]], (x, y) => x % 4 < 2 ? '#3f7f86' : '#f0e2c2').r(1, 11, 18, 1, '#2b5b61').r(7, 16, 6, 8, '#5b3b23').r(8, 17, 4, 7, '#3a2415'));
  S.werk = mk(20, 28, p => p.r(14, 1, 3, 8, '#8a6a58').r(2, 13, 16, 13, '#8f9aa0').r(2, 13, 16, 1, '#c1cacb').r(6, 13, 1, 13, '#717c84').r(12, 13, 1, 13, '#717c84').poly([[0, 13], [3, 6], [17, 6], [20, 13]], '#b4472f').r(1, 11, 18, 2, '#8b3323').r(3, 7, 13, 1, '#d8694c').r(4, 17, 5, 5, '#ffd27a').r(6, 17, 1, 5, '#6b4a2f').r(11, 18, 5, 8, '#50372a').r(12, 15, 3, 1, '#f0e2c2'));
  S.garten = [0, 1].map(k => mk(16, 18, p => { p.r(0, 3, 16, 14, '#5d4030').r(0, 3, 16, 1, '#8c5f3c').r(0, 16, 16, 1, '#3f2a1e'); for (let y = 5; y < 15; y += 4) { p.r(1, y + 2, 14, 1, '#442d20'); for (let x = 2; x < 15; x += 4) p.r(x, y - k, 2, 2 + k, '#6fb04a').r(x - 1, y - 1, 1, 1, '#97d264').r(x + 2, y - 1, 1, 1, '#97d264').r(x, y - 1 - k, 1, 1, (x + y) % 3 ? '#97d264' : '#e8643f'); } }, null));
  S.reuse = mk(17, 15, p => { p.o(8.5, 8, 7, 5, '#a98250'); for (let x = 2; x < 16; x += 3) p.r(x, 4, 1, 9, '#7b5a31'); p.r(2, 6, 13, 1, '#cda66d').r(2, 10, 13, 1, '#7b5a31').o(12.5, 8, 2, 3, '#3a2a1c').r(3, 1, 3, 3, '#d5452f'); });
  S.pumpe = [0, 1].map(k => mk(18, 24, p => p.r(5, 9, 8, 13, '#4f8a7b').r(5, 9, 2, 13, '#79b7a4').r(11, 9, 2, 13, '#36665b').r(4, 20, 10, 3, '#36665b').r(6, 6, 6, 3, '#8b979c').r(12, 12, 4, 3, '#8b979c').r(15, 14, 2, 3, '#6b767c').l(9, 6, k ? 2 : 1, k ? 8 : 2, '#c5d0d2', 2).r(k ? 1 : 1, k ? 8 : 1, 2, 3, '#d5452f')));
  S.laterne = mk(13, 28, p => p.r(5, 11, 3, 16, '#5b4433').r(5, 11, 1, 16, '#86664b').r(3, 25, 7, 2, '#5b4433').r(3, 3, 7, 8, '#ffd873').r(5, 4, 3, 5, '#fff6cf').r(3, 3, 1, 8, '#3a4149').r(9, 3, 1, 8, '#3a4149').r(2, 10, 9, 1, '#3a4149').r(2, 2, 9, 1, '#3a4149').r(4, 1, 5, 1, '#3a4149'));

  // ---------- Pflanzen ----------
  S.kiefer = mk(22, 34, p => { p.r(10, 24, 3, 9, '#6a4a34').r(10, 24, 1, 9, '#8c6647'); for (let i = 0; i < 4; i++) { const y = 26 - i * 6, w = 10 - i * 2; p.poly([[11.5 - w, y], [11.5, y - 9], [11.5 + w, y]], '#2f6b4b').poly([[11.5 - w + 1, y - 1], [10, y - 8], [10, y - 1]], '#4b8f5f').r(12 - w, y - 1, w * 2 - 1, 1, '#1f4d3a'); } });
  S.busch = mk(18, 15, p => p.o(6, 9, 5, 5, '#3f7d46').o(12, 9, 5, 5, '#357040').o(9, 6, 5, 5, '#5a9a52').o(7, 5, 2.5, 2.5, '#86bf68').r(11, 9, 2, 2, '#e8643f').r(5, 10, 2, 2, '#e8643f'));
  S.gras = mk(14, 13, p => { for (const [x, h, d] of [[3, 7, -2], [5, 10, -1], [7, 11, 0], [9, 9, 2], [10, 6, 3]]) p.l(7, 12, x + d, 12 - h, x & 2 ? '#c6b45e' : '#8fa04a'); }, null);

  // ---------- Krabbe ----------
  S.krabbe = [0, 1].map(k => mk(17, 12, p => p.o(8.5, 7, 4.5, 3, '#d8562f').r(6, 5, 4, 1, '#f58a5b').r(6, 2, 1, 3, '#d8562f').r(10, 2, 1, 3, '#d8562f').r(6, 1, 1, 1, '#fff').r(10, 1, 1, 1, '#fff').r(1, 3 - k, 3, 3, '#e8703f').r(13, 2 + k, 3, 3, '#e8703f').r(3, 6, 1, 2, '#b0411f').r(13, 6, 1, 2, '#b0411f').r(3 - k, 9, 2, 1, '#b0411f').r(4, 10 - k, 1, 1, '#b0411f').r(12 + k, 9, 2, 1, '#b0411f').r(12, 10 - k, 1, 1, '#b0411f')));
  S.moewe = [0, 1, 2].map(k => mk(18, 11, p => p.r(7, 5, 5, 3, '#fbf7ea').r(12, 5, 2, 2, '#fbf7ea').r(14, 6, 1, 1, '#f0a030').l(7, 5, 2, k === 0 ? 1 : k === 1 ? 5 : 8, '#dfe3e0', 2).l(10, 5, 14, k === 0 ? 1 : k === 1 ? 3 : 8, '#b8c2c4').r(1, k === 0 ? 1 : k === 1 ? 5 : 8, 2, 1, '#38424b')));

  // ---------- Wracks ----------
  const rumpf = (p, x0, x1, top, bot, a, b, c) => p.poly([[x0, top], [x1, top - 5], [x1 - 9, bot], [x0 + 9, bot]], (x, y) => y > bot - 5 ? c : (y - top) % 6 === 0 ? c : (x * 7 + y * 13) % 29 < 2 ? c : y < top + 4 ? a : b);
  S.kutter = mk(66, 52, p => { rumpf(p, 2, 63, 28, 50, '#d9dccb', '#3d7f86', '#285a61'); p.r(4, 28, 52, 2, '#f3ead2').r(18, 14, 18, 14, '#e9e0c6').r(18, 14, 18, 2, '#b4472f').r(20, 18, 6, 5, '#31485a').r(28, 18, 6, 5, '#31485a').r(20, 18, 2, 2, '#8fb3bf').l(44, 27, 50, 4, '#6b4a2f', 2).l(50, 5, 60, 22, '#6b4a2f').poly([[30, 36], [42, 34], [40, 44], [32, 45]], '#1c2730').r(8, 34, 9, 2, '#f3ead2').r(10, 47, 34, 3, '#6b5a49'); });
  S.segler = mk(66, 62, p => { rumpf(p, 3, 60, 40, 60, '#c98a55', '#8b5a37', '#5f3b24'); p.r(5, 40, 50, 2, '#e8b67c').l(30, 40, 38, 3, '#7a5232', 2).poly([[39, 6], [58, 30], [36, 34]], (x, y) => (x + y) % 11 === 0 ? '#cbbd9e' : '#efe5cb').poly([[44, 20], [50, 26], [43, 30]], '#8fa0a0').l(30, 14, 8, 38, '#4e3a2a').poly([[14, 48], [24, 46], [23, 55], [16, 56]], '#22160f').r(20, 34, 10, 6, '#a56d42'); });
  S.frachter = mk(92, 66, p => { rumpf(p, 2, 88, 38, 64, '#a84631', '#7a3527', '#4d2820'); p.r(4, 38, 74, 2, '#d27a58').r(10, 14, 22, 24, '#d9d3bd').r(10, 14, 22, 2, '#f7f0da').r(12, 18, 4, 4, '#2d4152').r(18, 18, 4, 4, '#2d4152').r(24, 18, 4, 4, '#2d4152').r(12, 27, 18, 1, '#b3ab93').r(16, 3, 8, 11, '#2d4152').r(16, 6, 8, 3, '#e3b64c').r(40, 28, 12, 9, '#3d7f86').r(53, 30, 11, 7, '#e0a03c').r(41, 29, 1, 7, '#285a61').r(45, 29, 1, 7, '#285a61').l(70, 34, 74, 8, '#59636a', 2).l(74, 10, 58, 28, '#59636a').poly([[44, 46], [60, 43], [56, 57], [46, 58]], '#1a1418').r(66, 42, 12, 1, '#c96b4d').r(20, 60, 40, 4, '#5e4a3c'); });
  for (let k = 0; k < 6; k++) S['turm' + k] = turm(k);
  S.kochfeuer = [0, 1].map(k => mk(12, 13, p => p.r(1, 10, 10, 2, '#6a4a34').poly([[2, 10], [6 - k, 1], [10, 10]], '#f0872e').poly([[4, 10], [6 + k, 5], [8, 10]], '#ffe07a')));
  S.gross = {}; for (const n in S.icon) S.gross[n] = S.icon[n];
}

// Leuchtturm in sechs Bauzuständen, unten mittig verankert
function turm(k) {
  const p = new P(64, 124), r = rng(5), hs = [16, 32, 50, 68, 78, 78][k], by = 118, w = y => 17 - (by - y) / 78 * 5.5;
  const rot = ['#7d261c', '#a83526', '#cf4631', '#e0604a', '#b93b29'], wei = ['#a39a86', '#cbc1a8', '#ede3ca', '#fff8e6', '#d5cbb2'], st = ['#5a5a58', '#76766f', '#94948a', '#aeaea2', '#83837b'];
  p.o(32, by - 1, 24, 6, '#7a7a72').o(32, by - 2, 22, 5, '#a2a297');
  for (let y = by - hs; y < by; y++) {
    const ww = w(y), up = by - y, stufe = k < 5 && up > hs - 5 ? (r() * 3 | 0) : 0; if (stufe === 2 && up > hs - 3) continue;
    for (let x = Math.round(32 - ww); x < 32 + ww; x++) { const n = (x + .5 - 32) / ww, i = n < -.75 ? 1 : n < -.35 ? 2 : n < .05 ? 3 : n < .55 ? 2 : n < .82 ? 4 : 0, pal = up < 13 ? st : ((up - 13) / 13 | 0) % 2 ? wei : rot; p.set(x, y, (up % 6 === 0 && (x + (up / 6 | 0) * 4) % 8 < 1) || (up < 13 && up % 5 === 0) ? pal[Math.max(0, i - 2)] : pal[i]); }
  }
  p.r(27, by - 15, 10, 15, '#3b2619').r(28, by - 14, 8, 14, '#7b4f2f').r(31, by - 14, 1, 14, '#5b3820').r(34, by - 7, 1, 2, '#e3b64c').r(26, by - 16, 12, 1, '#d8d0bb');
  const fen = (y, an) => p.r(29, y, 6, 8, '#2b3745').r(30, y + 1, 4, 6, an ? '#ffd873' : '#50677a').r(31, y + 1, 1, 6, '#2b3745');
  if (k >= 1) fen(by - 28, k >= 3); if (k >= 2) p.r(26, by - 47, 12, 10, '#2b3745').o(32, by - 41, 3.5, 3.5, '#d9a83c').r(28, by - 39, 8, 1, '#a97a22').r(31, by - 37, 2, 1, '#6d4d14'); if (k >= 3) fen(by - 62, true);
  if (k >= 4) { const y = by - 80; p.r(17, y, 30, 3, '#3a4650').r(17, y, 30, 1, '#6b7a84'); for (let x = 17; x < 47; x += 4) p.r(x, y - 7, 1, 7, '#3a4650'); p.r(17, y - 7, 30, 1, '#6b7a84'); p.r(24, y - 17, 16, 17, k === 5 ? '#ffe89a' : '#4b6474').r(26, y - 15, 5, 13, k === 5 ? '#fffbe0' : '#6d8a99'); for (const x of [24, 31, 39]) p.r(x, y - 17, 1, 17, '#2b3745'); p.poly([[21, y - 17], [32, y - 27], [43, y - 17]], '#a83526').poly([[23, y - 17], [32, y - 26], [32, y - 17]], '#cf4631').r(31, y - 32, 2, 6, '#3a4650').r(30, y - 32, 4, 2, '#e3b64c'); }
  else if (k > 0 || true) { const t = by - hs; p.l(12, by - 2, 12, t - 6, '#8b6239', 2).l(50, by - 2, 50, t - 6, '#8b6239', 2); for (let y = by - 14; y > t - 6; y -= 13) p.r(10, y, 8 + (by - y) * .06, 2, '#b98a58').r(46, y, 8, 2, '#b98a58'); p.l(12, by - 4, 17, Math.max(t, by - 28), '#6d4a2c'); }
  p.rand(INK); return p.aus();
}
export function iconURL(c, z = 4) { const k = canvas(c.width * z, c.height * z), g = k.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, k.width, k.height); return k.toDataURL(); }
