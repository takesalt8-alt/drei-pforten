// Das Meer. Oben die Logik je Feld, unten das Malen je Pixel.
import { TS, W, H, PW, PH, BOX } from './daten.js';
import { tileNoise, hex, clamp, lerp, bayer, canvas } from './util.js';

export const N = W * H, NB = [-1, 1, -W, W];
// seaTop liefert die Höhe, die das Wasser an einem Feld überwinden muss.
export function stepWater(G, L) {
  const { wet, slow, land } = G, lo = land.lo, prev = G.wetPrev; prev.set(wet);
  const con = G.con; con.fill(0); const q = G.queue; let a = 0, b = 0;
  for (let i = 0; i < N; i++) if (lo[i] === -99) { wet[i] = 1; con[i] = 1; q[b++] = i; }
  while (a < b) { const i = q[a++]; for (const d of NB) { const j = i + d; if (j < 0 || j >= N || con[j] || !prev[j]) continue; con[j] = 1; q[b++] = j; } }
  for (let i = W; i < N - W; i++) {
    if (lo[i] === -99) continue; const bar = G.barrier(i);
    if (prev[i]) {
      if (L <= lo[i]) wet[i] = 0; else if (!con[i]) { if (Math.random() < (G.pumpAt(i) ? .3 : .025)) wet[i] = 0; } else if (slow[i] && G.pumpAt(i) && Math.random() < .16) wet[i] = 0;
      if (bar >= L && G.at[i] && G.at[i].t === 'damm') wet[i] = 0;
      if (wet[i] && slow[i]) for (const d of NB) { const j = i + d; if (con[j] && !slow[j] && !G.leakAt(j)) { slow[i] = 0; break; } }
      continue;
    }
    if (L <= bar) continue; let s = -1; for (const d of NB) { const j = i + d; if (prev[j] && con[j]) { const sl = slow[j] || G.leakAt(j) ? 1 : 0; s = s < 0 ? sl : Math.min(s, sl); } }
    if (s < 0) continue; if (Math.random() < (s ? .03 : .7)) { wet[i] = 1; slow[i] = s; }
  }
}
export function floodAll(G, L) { const { wet, slow, land } = G, q = []; wet.fill(0); slow.fill(0); for (let i = 0; i < N; i++) if (land.lo[i] === -99) { wet[i] = 1; q.push(i); } while (q.length) { const i = q.pop(); for (const d of NB) { const j = i + d; if (j < 0 || j >= N || wet[j] || L <= G.barrier(j)) continue; wet[j] = 1; q.push(j); } } for (let i = 0; i < N; i++) G.wa[i] = wet[i]; }
// Welche Felder stehen beim Pegel L unter Wasser, wenn die Dämme halten?
export function forecast(G, L, out) { const q = []; out.fill(0); for (let i = 0; i < N; i++) if (G.land.lo[i] === -99) { out[i] = 1; q.push(i); } while (q.length) { const i = q.pop(); for (const d of NB) { const j = i + d; if (j < 0 || j >= N || out[j] || L <= G.barrier(j, true)) continue; out[j] = 1; q.push(j); } } return out; }

// ---------- Bild ----------
const NZ = 128, n1 = tileNoise(NZ, 6, 20, 3), n2 = tileNoise(NZ, 9, 26, 8), nf = tileNoise(NZ, 22, 30, 5);
const STEP = 24, TAG = ['#a8dcc6', '#7fcabb', '#58b3ae', '#3b9aa0', '#2a7f8e', '#1f677c', '#17526a'], NACHT = ['#9fd0d6', '#76b4c6', '#5299b6', '#3b7fa4', '#2d678f', '#22527a', '#1a4066'];
const tab = new Uint32Array(STEP * 3); let wc, wg, im, D, tabKey = -1;
function table(k) {
  if (Math.abs(k - tabKey) < .02) return; tabKey = k;
  for (let i = 0; i < STEP; i++) { const u = i / (STEP - 1) * 6, a = u | 0, f = u - a, b = Math.min(a + 1, 6), c = [0, 1, 2].map(j => lerp(lerp(hex(TAG[a])[j], hex(TAG[b])[j], f), lerp(hex(NACHT[a])[j], hex(NACHT[b])[j], f), k)); const al = 120 + Math.min(1, i / 9) * 122; for (let m = 0; m < 3; m++) { const s = m === 1 ? 34 : m === 2 ? -15 : 0; tab[m * STEP + i] = ((al << 24) | (clamp(c[2] + s, 0, 255) << 16) | (clamp(c[1] + s, 0, 255) << 8) | clamp(c[0] + s, 0, 255)) >>> 0; } }
}
const FOAM = 0xf0f0fbff >>> 0, FOAM2 = 0xb4e4f0e6 >>> 0, NASS = 0x40304058 >>> 0, NASS2 = 0x26304058 >>> 0;
export function paintWater(g, vw, vh, cx, cy, G, L, t, night, storm, lights, fc) {
  if (!wc || wc.width !== vw || wc.height !== vh) { wc = canvas(vw, vh); wg = wc.getContext('2d'); im = wg.createImageData(vw, vh); D = new Uint32Array(im.data.buffer); }
  D.fill(0); table(night); const Hp = G.land.H, wa = G.wa, sw = Math.sin(t * 1.3) * .35, sp = 1 + storm * 1.6;
  const ax = t * 5 * sp | 0, ay = t * 2.4 * sp | 0, bx = -t * 3.6 * sp | 0, by = t * 3.4 * sp | 0, fx = t * 4 | 0;
  for (let y = 0; y < vh; y++) {
    const Y = y + cy; if (Y < 0 || Y >= PH) continue; const v = Y - 8, ty = clamp(v >> 4, 0, H - 2), fy = v < 0 ? 0 : (v & 15) / 16, r0 = ty * W, r1 = r0 + W;
    let x = 0; while (x < vw) {
      const X = x + cx, u = X - 8, tx = clamp(u >> 4, 0, W - 2), k0 = u < 0 ? 0 : u & 15, end = Math.min(vw, x + 16 - (u & 15));
      const a = wa[r0 + tx] + (wa[r1 + tx] - wa[r0 + tx]) * fy, b = wa[r0 + tx + 1] + (wa[r1 + tx + 1] - wa[r0 + tx + 1]) * fy, voll = a > .995 && b > .995, leer = a < .01 && b < .01;
      for (let k = k0; x < end; x++, k++) {
        const XX = x + cx; if (XX < 0 || XX >= PW) continue; const h = Hp[Y * PW + XX], d = L - h + sw; if (d < -1.6) continue;
        const nn = nf[((Y + (fx >> 1)) & 127) << 7 | (XX + fx) & 127];
        if (d <= 0) { if (!leer || h < 9) D[y * vw + x] = d > -.7 ? NASS : bayer(XX, Y) < 1 + d / 1.6 ? NASS2 : 0; continue; }
        let rand = 9; if (!voll) { if (leer) continue; const w = a + (b - a) * k / 16 + (nn - .5) * .34; if (w < .5) continue; rand = (w - .5) * 9; }
        const da = Math.min(d, rand * 2);
        if (d < .16 + nn * .5 || rand < .5 + nn * .9) { D[y * vw + x] = nn > .36 ? FOAM : FOAM2; continue; }
        const e = n1[((Y + ay) & 127) << 7 | (XX + ax) & 127] + n2[((Y + by) & 127) << 7 | (XX + bx) & 127];
        if (da < 2.4 && nn > .74 || storm && e > 1.5 - storm * .1) { D[y * vw + x] = FOAM2; continue; }
        const q = clamp(da * .82 + bayer(XX, Y) * 1.6 | 0, 0, STEP - 1); D[y * vw + x] = tab[(e > 1.3 ? STEP : e < .68 ? STEP * 2 : 0) + q];
      }
    }
  }
  wg.putImageData(im, 0, 0);
  if (lights.length && night > .15) { // Laternen spiegeln sich als zitternde Streifen
    wg.globalCompositeOperation = 'source-atop';
    for (const l of lights) { const lx = l.x - cx, ly = l.y - cy, n = l.r * .55 | 0; if (lx < -20 || lx > vw + 20 || ly > vh || ly + n < 0) continue; for (let j = 4; j < n; j += 2) { const w = 2 + (1 - j / n) * 7 * (.6 + .4 * Math.sin(t * 5 + j)), o = Math.sin(t * 3.1 + j * .55) * (1 + j * .06); wg.fillStyle = `rgba(255,206,110,${(.75 * (1 - j / n) * night).toFixed(2)})`; wg.fillRect(lx + o - w / 2 | 0, ly + j | 0, w | 0, 1); } }
    wg.globalCompositeOperation = 'source-over';
  }
  g.drawImage(wc, 0, 0);
  if (fc) vorschau(g, vw, vh, cx, cy, G, fc, t);
}
// Baumodus: Schraffur, wo die Flut hinkommt, und die rote Linie als Grenze
function vorschau(g, vw, vh, cx, cy, G, fc, t) {
  const L = fc.L, F = fc.f, Hp = G.land.H; D.fill(0); const X0 = (BOX.x0 - 2) * TS, X1 = (BOX.x1 + 3) * TS, Y0 = (BOX.y0 - 2) * TS, Y1 = (BOX.y1 + 3) * TS, s = t * 6 | 0;
  const nass = (X, Y) => { const u = X - 8, v = Y - 8, tx = u >> 4, ty = v >> 4, a = (u & 15) / 16, b = (v & 15) / 16, i = ty * W + tx; return lerp(lerp(F[i], F[i + 1], a), lerp(F[i + W], F[i + W + 1], a), b) > .5 && Hp[Y * PW + X] < L; };
  const xa = Math.max(0, X0 - cx), xb = Math.min(vw, X1 - cx); let up = new Uint8Array(vw);
  for (let y = Math.max(0, Y0 - cy); y < Math.min(vh, Y1 - cy); y++) { let left = -1; for (let x = xa; x < xb; x++) { const w = nass(x + cx, y + cy) ? 1 : 0, i = y * vw + x; if (left >= 0 && (w !== left || y > Y0 - cy && w !== up[x])) { D[i] = 0xff2f45e0; if (y + 1 < vh) D[i + vw] = 0xff2f45e0; } else if (w && ((x + cx + y + cy + s) & 7) < 2 && !D[i]) D[i] = 0x78e8c070; left = w; up[x] = w; } }
  wg.putImageData(im, 0, 0); g.drawImage(wc, 0, 0);
}
