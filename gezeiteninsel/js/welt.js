// Insel und Meeresboden: Höhen je Pixel und Feld, dazu das gemalte Gelände.
import { TS, W, H, PW, PH, CX, CY, BOX, TURM, WRACKS } from './daten.js';
import { noise2, rng, smooth, clamp, lerp, bayer, hex, abgr, canvas } from './util.js';

const ramp = cs => cs.map(c => abgr(...hex(c)));
const SAND = ramp(['#b98a55', '#cf9f66', '#dfb57b', '#ebc992', '#f3d9a9']);
const GRUND = ramp(['#3d4a4a', '#4b5651', '#5d6456', '#74725b', '#8b8062', '#a18d69', '#b59a70', '#c6a676']);
const WIESE = ramp(['#4a7a3c', '#5b8f45', '#70a34f', '#89b75d', '#a3c96d']);
const HUEGEL = ramp(['#386a42', '#45804b', '#559456', '#6aa963', '#86bd74']);
const FELS = ramp(['#4a352e', '#624639', '#7d5b47', '#98745a', '#b59174']);
const SUMPF = ramp(['#6b5540', '#7d6449', '#8f7452', '#a5885f']);
const FH = 11; // Höhe der gemalten Felskante

export function makeWorld(seed) {
  const nI = noise2(4711), nS = noise2(seed ^ 0x51ed), nC = noise2(seed ^ 0xbeef), nT = noise2(99), r = rng(seed ^ 0x77);
  const Hp = new Float32Array(PW * PH), hc = new Float32Array(W * H), lo = new Float32Array(W * H), lvl = new Uint8Array(W * H);
  const eAt = (x, y) => { const dx = (x / TS - CX) / 12, dy = (y / TS - CY) / 8, e = Math.hypot(dx, dy); return e + (nI(x / 74, y / 74) - .5) * .3 * smooth(.3, .8, e) + (nI(x / 23 + 50, y / 23) - .5) * .05; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = eAt(x * TS + 8, y * TS + 8); lvl[y * W + x] = e < .43 ? 3 : e < .75 ? 2 : e < 1 ? 1 : 0; }
  for (let y = TURM.y - 1; y <= TURM.y + 2; y++) for (let x = TURM.x - 1; x <= TURM.x + 2; x++) lvl[y * W + x] = 3;

  // Treibsand auf dem trockenen Meeresboden
  const qs = [];
  for (let n = 0; n < 200 && qs.length < 10; n++) { const a = r() * 6.283, e = lerp(1.35, 2.6, r()), q = { x: (CX + Math.cos(a) * e * 12) * TS, y: (CY + Math.sin(a) * e * 8) * TS, r: 20 + r() * 20 }; if (qs.every(o => Math.hypot(o.x - q.x, o.y - q.y) > 95)) qs.push(q); }

  const sea = (x, y, e) => {
    const k = smooth(1, 1.5, e), base = 9 - (e - 1) * 22 + (nS(x / 62, y / 62) - .5) * 9 * k + (nS(x / 21 + 9, y / 21) - .5) * 2.4 * k;
    const c = Math.abs(nC(x / 150, y / 120) - .5), rinne = c < .036 ? (1 - c / .036) * 7 * smooth(1.2, 1.55, e) : 0;
    return Math.min(base, 9.5) - rinne;
  };
  const px0 = (BOX.x0 - 3) * TS, py0 = (BOX.y0 - 3) * TS, px1 = (BOX.x1 + 4) * TS, py1 = (BOX.y1 + 4) * TS, bw = px1 - px0, bh = py1 - py0;
  const lp = new Uint8Array(bw * bh); // Geländestufe je Pixel, mit leicht ausgefranstem Rand
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const X = x + px0, Y = y + py0, a = X + (nT(X / 7, Y / 7) - .5) * 9 | 0, b = Y + (nT(X / 7 + 40, Y / 7) - .5) * 7 | 0; lp[y * bw + x] = lvl[(b >> 4) * W + (a >> 4)]; }

  const ter = canvas(PW, PH), tx = ter.getContext('2d'), img = tx.createImageData(PW, PH), D = new Uint32Array(img.data.buffer);
  const shade = (rp, v, x, y) => rp[clamp(v * rp.length + bayer(x, y) - .5 | 0, 0, rp.length - 1)];
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const i = y * PW + x, e = eAt(x, y), inB = x >= px0 && x < px1 && y >= py0 && y < py1, bi = (y - py0) * bw + x - px0, l = inB ? lp[bi] : 0;
    let h, c; const g = nT(x / 9, y / 9), f = nT(x / 2.3 + 7, y / 2.3);
    if (l >= 2) {
      h = l === 3 ? 28 + clamp((.43 - e) / .43, 0, 1) * 2 : 17 + clamp((.75 - e) / .32, 0, 1) * 5;
      const rand = inB && y > py0 + 3 && lp[bi - 2 * bw] < l || lp[bi - 2] < l || lp[bi + 2] < l || lp[bi + 2 * bw] < l;
      c = shade(l === 3 ? HUEGEL : WIESE, .2 + g * .42 + f * .22 + (rand ? .22 : 0), x, y);
    } else {
      h = e < 1 ? Math.min(9 + (1 - e) * 22, 14.8) : sea(x, y, e);
      if (h > 6.5) c = shade(SAND, clamp((h - 6) / 12, 0, .55) + g * .28 + f * .14 + (Math.sin(y * .75 + g * 16 + x * .06) > .8 ? -.14 : 0), x, y);
      else c = shade(GRUND, clamp((h + 34) / 41, 0, 1) * .84 + f * .1 + (Math.sin(y * .85 + nT(x / 34, y / 34) * 26 + x * .1) > .62 ? -.1 : 0) + (g - .5) * .16, x, y);
    }
    if (inB && l < 3) { // Felskante unter einer höheren Stufe
      let k = 0, top = 0; for (let j = 1; j <= FH; j++) { const u = lp[bi - j * bw]; if (u > l && u >= 2) { k = j; top = u; break; } }
      if (k) { const v = nT(x / 3, y / 11); c = k === 1 ? FELS[0] : k === FH ? shade(FELS, .1, x, y) : shade(FELS, .75 - k / FH * .55 + v * .4 - .1, x, y); if (nT(x / 2.2 + 90, 3) > .8) c = FELS[0]; h = Math.max(h, lerp(top === 3 ? 28 : 17, h, k / FH)); }
      else if (l >= 1) for (let j = FH + 1; j < FH + 5; j++) if (lp[bi - j * bw] > Math.max(l, 1) && bayer(x, y) > (j - FH) * .2) { c = l === 2 ? WIESE[0] : SAND[0]; break; }
    }
    Hp[i] = h; D[i] = c;
  }
  for (const q of qs) for (let y = q.y - q.r | 0; y < q.y + q.r; y++) for (let x = q.x - q.r * 1.3 | 0; x < q.x + q.r * 1.3; x++) {
    const d = Math.hypot((x - q.x) / 1.25, y - q.y) + (nT(x / 6, y / 6) - .5) * 9; if (d > q.r - 2 || x < 0 || y < 0 || x >= PW || y >= PH) continue;
    const ang = Math.atan2(y - q.y, x - q.x); D[y * PW + x] = d > q.r - 4 ? SUMPF[3] : shade(SUMPF, .35 + Math.sin(d * .75 + ang * 2) * .35, x, y);
  }
  tx.putImageData(img, 0, 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, at = (a, b) => Hp[(y * TS + b) * PW + x * TS + a]; hc[i] = lvl[i] >= 2 ? eH(lvl[i], eAt(x * TS + 8, y * TS + 8)) : at(8, 8);
    lo[i] = lvl[i] >= 2 ? hc[i] : Math.min(at(1, 1), at(14, 1), at(1, 14), at(14, 14), at(8, 8));
  }
  for (let i = 0; i < W * H; i++) if (i < W || i >= W * (H - 1) || i % W === 0 || i % W === W - 1) lo[i] = hc[i] = -99;
  stamps(tx, Hp, lvl, qs, rng(seed ^ 0x1234));

  // Wracks auf passende Tiefe setzen, entlang ihrer Himmelsrichtung
  const wr = WRACKS.map(w => {
    const a = (w.w + (r() - .5) * 26) * Math.PI / 180; let best = null, bd = 99;
    for (let e = 1.3; e < 3; e += .02) { const x = (CX + Math.cos(a) * e * 12) * TS, y = (CY + Math.sin(a) * e * 8) * TS; if (x < 60 || y < 50 || x > PW - 60 || y > PH - 40) break; const d = Math.abs(Hp[(y | 0) * PW + (x | 0)] - w.h) + (qs.some(q => Math.hypot(q.x - x, q.y - y) < q.r + 45) ? 3 : 0); if (d < bd) { bd = d; best = { x, y }; } }
    return { ...w, x: best.x | 0, y: best.y | 0 };
  });
  // Büsche und Kiefern, immer an denselben Stellen
  const deko = [], rd = rng(8);
  for (let y = BOX.y0; y <= BOX.y1; y++) for (let x = BOX.x0; x <= BOX.x1; x++) {
    const l = lvl[y * W + x]; if (Math.abs(x - 39.5) < 2.6 && y > 26 && y < 33) continue;
    const p = rd(), s = rd(); if (l === 2 && p < .17) deko.push({ x, y, t: s < .4 ? 'kiefer' : s < .75 ? 'busch' : 'gras' }); else if (l === 3 && p < .12) deko.push({ x, y, t: s < .5 ? 'busch' : 'gras' }); else if (l === 1 && p < .13) deko.push({ x, y, t: 'gras' });
  }
  return { seed, H: Hp, hc, lo, lvl, qs, ter, wr, deko };
}
const eH = (l, e) => l === 3 ? 28 + clamp((.43 - e) / .43, 0, 1) * 2 : 17 + clamp((.75 - e) / .32, 0, 1) * 5;

// Kleinkram auf dem Boden: Steine, Tang, Muscheln, Blumen
function stamps(g, Hp, lvl, qs, r) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  for (let n = 0; n < 1500; n++) {
    const x = 8 + r() * (PW - 16) | 0, y = 8 + r() * (PH - 16) | 0, h = Hp[y * PW + x], l = lvl[(y >> 4) * W + (x >> 4)], k = r(); if (qs.some(q => Math.hypot(q.x - x, q.y - y) < q.r + 6)) continue;
    if (l >= 2) {
      if (k < .55) { const c = l === 3 ? '#9fd083' : '#bcdc7c'; R(x, y, 1, 3, c); R(x + 2, y + 1, 1, 2, c); R(x - 2, y + 1, 1, 2, c); }
      else if (k < .8) { const c = ['#f6efe0', '#f2c84b', '#e88f86'][r() * 3 | 0]; R(x, y, 2, 2, c); R(x, y + 2, 1, 2, '#3c6b38'); }
    } else if (l === 1) { if (k < .3) { R(x, y, 2, 1, '#fff3d6'); R(x, y + 1, 2, 1, '#a57a4c'); } else if (k < .4) { R(x, y, 4, 2, '#a3a094'); R(x, y, 3, 1, '#c5c2b3'); R(x, y + 2, 4, 1, '#8e6b45'); } }
    else if (h > -40) {
      if (k < .22) { const w = 3 + r() * 7 | 0; R(x, y + 2, w, 2, '#4c5250'); R(x, y, w, 2, '#7c827b'); R(x + 1, y - 1, w - 2, 1, '#989d92'); R(x, y + 4, w, 1, 'rgba(20,25,30,.3)'); }
      else if (k < .52) { const c = h < -14 ? ['#2f5a4a', '#3d7258'] : ['#4f6b3a', '#6b8546']; for (let j = 0; j < 4; j++) { const a = x + j * 2, b = r() * 5 | 0; R(a, y - b, 1, 4 + b, c[j & 1]); R(a + (j & 1 ? 1 : -1), y - b, 1, 2, c[1]); } }
      else if (k < .62) { R(x, y - 2, 1, 5, '#d8765a'); R(x - 2, y, 5, 1, '#d8765a'); R(x, y, 1, 1, '#f3b08c'); }
      else if (k < .8) { R(x, y, 2, 1, '#e9d9c0'); R(x, y + 1, 1, 1, '#8c7659'); }
    }
  }
}
