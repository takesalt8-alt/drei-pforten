// Zeichnet die Welt in kleiner Auflösung und vergrößert sie in ganzen Pixeln.
import { TS, W, H, PW, PH, BOX, TURM, TAGE, BAU, lowOf } from './daten.js';
import { clamp, lerp, smooth, canvas, bayer, dist } from './util.js';
import { G, TX, TY, grund, depthAt, tileAt, naechste, forecast, kann, up } from './spiel.js';
import { S } from './figuren.js';
import { paintWater } from './wasser.js';
import { save } from './speicher.js';

let cv, cx, low, g, lc, lg, nc, ng, SC = 3, vw = 300, vh = 200, cw = 0, ch = 0; export const cam = { x: TX, y: TY, ox: 0, oy: 0 };
export const view = () => ({ SC, vw, vh, dpr: cw / innerWidth });
export function setup(c) {
  cv = c; cx = cv.getContext('2d', { alpha: false }); low = canvas(8, 8); g = low.getContext('2d', { alpha: false }); lc = canvas(8, 8); lg = lc.getContext('2d'); nc = canvas(8, 8); ng = nc.getContext('2d'); glows(); addEventListener('resize', resize); resize();
}
export function resize() {
  const d = Math.min(devicePixelRatio || 1, 3), w = innerWidth, h = innerHeight; cw = cv.width = Math.round(w * d); ch = cv.height = Math.round(h * d); SC = Math.max(1, Math.round(Math.min(cw, ch) / 206)); if (Math.max(cw, ch) / SC > 520) SC = Math.ceil(Math.max(cw, ch) / 520);
  vw = Math.ceil(cw / SC) + 2; vh = Math.ceil(ch / SC) + 2; for (const c of [low, lc, nc]) { c.width = vw; c.height = vh; } g.imageSmoothingEnabled = false;
}
export const zuWelt = (x, y) => { const d = cw / innerWidth; return { x: cam.ix + (x * d) / SC + cam.fx, y: cam.iy + (y * d) / SC + cam.fy }; };

const GL = {}; function glows() { for (const [n, c] of [['warm', [255, 190, 96]], ['hell', [255, 226, 160]], ['blitz', [255, 244, 205]], ['loch', [255, 255, 255]]]) { const R = 64, k = canvas(R * 2, R * 2), q = k.getContext('2d'), im = q.createImageData(R * 2, R * 2); for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) { const d = Math.hypot(x - R + .5, y - R + .5) / R, v = d >= 1 ? 0 : Math.pow(1 - d, 1.35), s = Math.floor(v * 8 + bayer(x, y)) / 8, i = (y * R * 2 + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = clamp(s, 0, 1) * 255; } q.putImageData(im, 0, 0); GL[n] = k; } }
const glow = (q, n, x, y, r, a) => { q.globalAlpha = clamp(a, 0, 1); q.drawImage(GL[n], x - r | 0, y - r | 0, r * 2 | 0, r * 2 | 0); q.globalAlpha = 1; };

const AMB = [[0, 255, 246, 228], [.5, 255, 234, 200], [1, 255, 205, 160], [1.5, 236, 158, 138], [2, 150, 122, 160], [2.4, 92, 112, 178], [3, 84, 106, 176], [3.5, 178, 160, 196]];
function ambient() {
  let s; if (G.phase === 'ebbe') s = G.dq ? G.dq : clamp(G.t / G.D.ebbe, 0, 1); else if (G.phase === 'warn') s = 1 + G.t / G.D.warn; else { const u = G.t / G.D.flut; s = u > .86 ? 3 + (u - .86) * 3.4 : 2 + Math.min(.9, G.t / 14); }
  let i = 0; while (i < AMB.length - 2 && AMB[i + 1][0] < s) i++; const a = AMB[i], b = AMB[i + 1], f = clamp((s - a[0]) / (b[0] - a[0]), 0, 1), k = 1 - G.sturm * .24, n = G.nebel * .1; return [1, 2, 3].map(j => clamp(lerp(a[j], b[j], f) * (k - n) * (j === 1 && G.sturm ? 1 - G.sturm * .1 : 1), 0, 255) | 0);
}
const schatten = (x, y, w, h = w * .4) => { g.fillStyle = 'rgba(24,20,40,.28)'; g.fillRect(x - w / 2 + 1 | 0, y - h / 2 | 0, w - 2 | 0, h | 0); g.fillRect(x - w / 2 | 0, y - h / 2 + 1 | 0, w | 0, Math.max(1, h - 2) | 0); };
function figur(s, dir, f, x, y, dep, z = 0) { const c = s[dir === 3 ? 2 : dir][f][dir === 3 ? 1 : 0], cut = clamp(dep * 2.3 | 0, 0, 10); if (!cut) schatten(x, y, 11, 5); g.drawImage(c, 0, 0, 15, 21 - cut, x - 7 | 0, y - 20 + cut - z | 0, 15, 21 - cut); if (cut) { g.fillStyle = 'rgba(240,252,250,.8)'; const w = 11 + (G.time * 4 | 0) % 2 * 2; g.fillRect(x - w / 2 | 0, y | 0, w, 1); } }

const moewen = Array.from({ length: 5 }, (_, i) => ({ x: 300 + i * 170, y: 200 + i * 90, a: i, f: i }));
let blitzT = 0, blitzN = 6;
export function render(dt, opt = {}) {
  if (!G.land) { cx.fillStyle = '#17323f'; cx.fillRect(0, 0, cw, ch); return; }
  const p = G.pl, ruhe = save.set.ruhig, t = G.time;
  const zx = opt.x ?? (p ? p.x + p.vx * .28 : TX), zy = opt.y ?? (p ? p.y - 8 + p.vy * .22 : TY), k = opt.fest ? 1 : Math.min(1, dt * 5); if (p && p.weg > .85 && p.weg < .95) { cam.x = zx; cam.y = zy; }
  cam.x = lerp(cam.x, zx, k); cam.y = lerp(cam.y, zy, k); const sh = ruhe ? 0 : G.shake + G.sturm * (G.phase === 'flut' ? .5 : 0);
  const X = clamp(cam.x - vw / 2, 0, PW - vw) + (Math.random() - .5) * sh, Y = clamp(cam.y - vh / 2, 0, PH - vh) + (Math.random() - .5) * sh, ix = cam.ix = Math.floor(X), iy = cam.iy = Math.floor(Y); cam.fx = X - ix; cam.fy = Y - iy;
  const inS = (x, y, r = 50) => x > ix - r && x < ix + vw + r && y > iy - r && y < iy + vh + r + 40;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#1a4066'; g.fillRect(0, 0, vw, vh); g.drawImage(G.land.ter, -ix, -iy);

  // Was unter der Wasseroberfläche liegt
  for (const q of G.land.qs) if (inS(q.x, q.y)) for (let j = 0; j < 3; j++) { const u = (t * .5 + j * .37 + q.r) % 1; g.fillStyle = u > .8 ? '#c9ac80' : '#4f3e2f'; const a = j * 2.4 + q.x; g.fillRect(q.x - ix + Math.cos(a) * q.r * .6 | 0, q.y - iy + Math.sin(a) * q.r * .45 | 0, u > .8 ? 3 : 2, u > .8 ? 1 : 2); }
  for (const b of G.run ? G.run.bauten : []) if (b.t === 'garten') g.drawImage(S.garten[(t * 1.5 + b.x | 0) & 1], b.x * 16 - ix, b.y * 16 - 2 - iy);
  for (const i of G.items) if (inS(i.x, i.y)) { const c = i.a === 'kiste' ? S.kiste[0] : S[i.a][Math.min(3, i.n) - 1], h = i.b < .35 ? Math.sin(i.b / .35 * 3.14) * 9 : 0; if (!(i.treib && depthAt(i.x, i.y) > .9)) { schatten(i.x - ix, i.y + 1 - iy, c.width - 3, 4); g.drawImage(c, i.x - c.width / 2 - ix | 0, i.y - c.height + 2 - h - iy | 0); } if (i.a === 'kiste' || i.n > 2) { const f = (t * 1.3 + i.x) % 3; if (f < .25) { g.fillStyle = '#fffbe6'; const a = i.x + 3 - ix | 0, b = i.y - c.height + 3 - iy | 0; g.fillRect(a - 2, b, 5, 1); g.fillRect(a, b - 2, 1, 5); } } }

  // Lichter sammeln, sie spiegeln sich im Wasser
  const L = [], flick = 1 + Math.sin(t * 9) * .03; L.push({ x: 600, y: 488, r: 46, n: 'warm' }, { x: TX, y: TY - 6, r: 34, n: 'warm' }); if (G.run) for (const b of G.run.bauten) { if (b.t === 'laterne') L.push({ x: b.x * 16 + 8, y: b.y * 16 - 4, r: 78, n: 'warm' }); if (b.t === 'werk') L.push({ x: b.x * 16 + 5, y: b.y * 16 + 8, r: 26, n: 'warm' }); }
  if (p && !(p.weg > 0)) L.push({ x: p.x, y: p.y - 8, r: 58, n: 'hell' }); if (G.run && G.run.turm >= 5) L.push({ x: TX, y: TY - 89, r: 110, n: 'hell' }); else if (G.run && G.run.turm >= 3) L.push({ x: TX, y: TY - 50, r: 40, n: 'warm' });
  const fc = G.bau && G.run ? (() => { const n = naechste(); if (G.fcL !== n.L || !G.fcT || t - G.fcT > .3) { forecast(G, n.L, G.fw); G.fcL = n.L; G.fcT = t; } return { L: n.L, f: G.fw }; })() : null;
  paintWater(g, vw, vh, ix, iy, G, G.L, t, clamp(G.night * 1.1, 0, 1), G.sturm, L.filter(l => l.n === 'warm'), fc);

  for (const i of G.items) if (i.treib && inS(i.x, i.y) && depthAt(i.x, i.y) > .9) { const c = S[i.a][Math.min(3, i.n) - 1], w = Math.sin(t * 2.4 + i.b) * 1.4, x = i.x - ix | 0, y = i.y + w - iy | 0; g.drawImage(c, 0, 0, c.width, c.height - 3, x - (c.width >> 1), y - c.height + 3, c.width, c.height - 3); g.fillStyle = 'rgba(240,252,250,.85)'; g.fillRect(x - (c.width >> 1) - 1, y, c.width + 2, 1); }
  // Stege liegen über dem Wasser
  const bs = G.run ? G.run.bauten : []; for (const b of bs) if (b.t === 'steg' && inS(b.x * 16, b.y * 16)) g.drawImage(S.steg, b.x * 16 - ix, b.y * 16 - 2 - iy);
  if (G.bau) { g.fillStyle = 'rgba(255,246,220,.13)'; for (let x = BOX.x0; x <= BOX.x1 + 1; x++) g.fillRect(x * 16 - ix, BOX.y0 * 16 - iy, 1, 256); for (let y = BOX.y0; y <= BOX.y1 + 1; y++) g.fillRect(BOX.x0 * 16 - ix, y * 16 - iy, 384, 1); }

  // Alles, was steht, von hinten nach vorn
  const Z = []; const add = (y, f) => Z.push({ y, f });
  add(TY - 4, () => { const c = S['turm' + (G.run ? G.run.turm : opt.turm ?? 5)], hinter = p && p.y < TY - 8 && p.y > TY - 110 && Math.abs(p.x - TX) < 26; if (hinter) g.globalAlpha = .45; g.drawImage(c, TX - 32 - ix, TY - 118 - iy); g.globalAlpha = 1; });
  add(494, () => g.drawImage(S.kochfeuer[(t * 7 | 0) & 1], 594 - ix, 482 - iy));
  for (const d of G.land.deko) if (!d.weg && inS(d.x * 16, d.y * 16)) add(d.y * 16 + 14, () => { const c = S[d.t], w = Math.sin(t * (1.2 + G.sturm * 4) + d.x) * (d.t === 'gras' ? 1 : .6) * (1 + G.sturm), dep = depthAt(d.x * 16 + 8, d.y * 16 + 12), cut = clamp(dep * 2 | 0, 0, c.height - 3), x = d.x * 16 + 8 - c.width / 2 - ix | 0, y = d.y * 16 + 15 - c.height - iy; const h = c.height * .5 | 0; g.drawImage(c, 0, 0, c.width, h, x + Math.round(w), y + cut, c.width, h); if (c.height - h - cut > 0) g.drawImage(c, 0, h, c.width, c.height - h - cut, x, y + h + cut, c.width, c.height - h - cut); });
  for (const w of G.land.wr) if (inS(w.x, w.y, 80)) add(w.y - 2, () => { const c = S[w.art], dep = depthAt(w.x, w.y), cut = dep * 2 | 0; if (cut >= c.height - 2) return; const x = w.x - c.width / 2 - ix | 0; if (!cut) schatten(w.x - ix, w.y - 1 - iy, c.width * .9, 10); g.drawImage(c, 0, 0, c.width, c.height - cut, x, w.y - c.height + 3 + cut - iy | 0, c.width, c.height - cut); if (cut > 2) { g.fillStyle = 'rgba(240,252,250,.75)'; const s = clamp(c.width * .8 - cut, 8, 90); g.fillRect(w.x - s / 2 + Math.sin(t * 2) * 2 - ix | 0, w.y + 3 - iy | 0, s | 0, 1); } });
  for (const b of bs) { if (b.t === 'steg' || b.t === 'garten') continue; const x = b.x * 16 - ix, y = b.y * 16 - iy; if (x < -40 || y < -40 || x > vw + 40 || y > vh + 40) continue;
    if (b.t === 'damm') add(b.y * 16 + 9, () => { const D = (a, c) => { const q = G.at[(b.y + c) * W + b.x + a]; return q && q.t === 'damm'; }; const m = (D(0, -1) ? 1 : 0) | (D(1, 0) ? 2 : 0) | (D(0, 1) ? 4 : 0) | (D(-1, 0) ? 8 : 0); g.drawImage(S.damm[b.s ? 1 : 0][m], x, y - 8); if (b.hp < 60) { g.fillStyle = 'rgba(20,16,24,.6)'; g.fillRect(x + 4, y - 3, 1, 6); g.fillRect(x + 5, y + 1, 1, 5); g.fillRect(x + 10, y - 5, 1, 5); if (b.hp < 30) { g.fillRect(x + 8, y - 1, 1, 9); g.fillRect(x + 9, y + 4, 3, 1); } }
      if (b.leck) { const dx = Math.sign(640 - b.x * 16 - 8), dy = Math.sign(470 - b.y * 16 - 8), sx = Math.abs(640 - b.x * 16) > Math.abs(470 - b.y * 16); for (let j = 0; j < 12; j++) { const u = (t * 2.2 + j / 12) % 1; g.fillStyle = j & 1 ? '#f3fdfb' : '#8fd3d8'; g.fillRect(x + 8 + (sx ? dx * u * 20 : Math.sin(j * 9) * 5 * u) | 0, y + 4 + (sx ? Math.sin(j * 7) * 4 * u : dy * u * 16) - Math.sin(u * 3.1) * 9 + u * 5 | 0, 2, 2); } } });
    else add(b.y * 16 + 13, () => { const c = b.t === 'pumpe' ? S.pumpe[G.phase === 'flut' ? (t * 3 | 0) & 1 : 0] : S[b.t]; schatten(x + 8, y + 14, c.width - 1, 6); const cut = clamp(depthAt(b.x * 16 + 8, b.y * 16 + 12) * 1.6 | 0, 0, c.height - 6), w = b.t === 'reuse' ? 0 : cut; g.drawImage(c, 0, 0, c.width, c.height - w, x + 8 - c.width / 2 | 0, y + 16 - c.height + w, c.width, c.height - w); if (b.t === 'werk' || b.t === 'lager') rauch(x, y, b.t, t); }); }
  for (const c of G.krabben) if (inS(c.x, c.y)) add(c.y, () => { schatten(c.x - ix, c.y - iy, 12, 4); g.drawImage(S.krabbe[(c.f | 0) & 1], c.x - 8 - ix | 0, c.y - 11 - iy | 0); if (c.beute) { const s = S[c.beute.a][0]; g.drawImage(s, c.x - s.width / 2 - ix | 0, c.y - 18 - iy | 0); } });
  for (const n of G.npc) if (inS(n.x, n.y)) add(n.y, () => { figur(S[n.id], n.dir, n.f, n.x - ix | 0, n.y - iy | 0, depthAt(n.x, n.y)); if (n.arb && n.id === 'fischerin') { const x = n.x - ix | 0, y = n.y - iy | 0; g.fillStyle = '#5b3d2a'; for (let j = 0; j < 14; j++) g.fillRect(x + 5 + j, y - 10 - j * .7 | 0, 1, 1); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 19, y - 19, 1, 22 + Math.sin(t * 2) * 2 | 0); g.fillStyle = '#d5452f'; g.fillRect(x + 18, y + 3 + Math.sin(t * 2) * 2 | 0, 3, 2); } });
  if (p) add(p.y + .1, () => { if (p.weg > .9) return; const x = p.x - ix | 0, z = Math.sin(p.hop * 3.14) * 5 + (p.hoch ? 5 : 0), y = p.y - iy | 0, l = p.lad.holz + p.lad.musch + p.lad.met, sk = l ? S.sack[l < 5 ? 0 : l < 10 ? 1 : 2] : null, dep = p.sand && p.geht ? 1.6 : p.sand ? 2.2 : p.dep || 0; const sack = () => sk && g.drawImage(sk, x - sk.width / 2 + (p.dir === 2 ? -6 : p.dir === 3 ? 6 : 0) | 0, y - 9 - sk.height / 2 - z + (dep * 1.5 | 0) | 0); if (p.dir !== 1) sack(); figur(S.held, p.dir, p.prog > 0 ? 1 + ((t * 7 | 0) & 1) : p.f, x, y, dep, z); if (p.dir === 1) sack(); });
  Z.sort((a, b) => a.y - b.y); for (const z of Z) z.f();

  for (const q of G.parts) { g.fillStyle = q.c; const s = q.t > .3 ? 2 : 1; g.fillRect(q.x - ix | 0, q.y - q.z - iy | 0, s, s); }
  if (G.phase !== 'flut' && G.nebel < .4 && G.sturm < .5) for (const m of moewen) { m.a += dt * .12; m.x += Math.cos(m.a) * 26 * dt; m.y += Math.sin(m.a * 1.3) * 14 * dt; m.f += dt * 5; if (inS(m.x, m.y, 20)) { g.fillStyle = 'rgba(24,20,40,.18)'; g.fillRect(m.x - 4 - ix | 0, m.y + 44 - iy | 0, 9, 2); g.drawImage(S.moewe[[0, 1, 2, 1][(Math.sin(m.a * 5) > 0 ? m.f : 1) % 4 | 0]], m.x - 9 - ix | 0, m.y - iy | 0); } }

  // Nebel mit Löchern um Lichter
  if (G.nebel > .02) { ng.globalCompositeOperation = 'source-over'; ng.clearRect(0, 0, vw, vh); ng.fillStyle = `rgba(206,216,214,${.9 * G.nebel})`; ng.fillRect(0, 0, vw, vh); ng.globalCompositeOperation = 'destination-out'; const R = G.run && G.run.turm >= 1 ? 150 : 118; if (p) { glow(ng, 'loch', p.x - ix, p.y - 8 - iy, R + Math.sin(t) * 3, 1); glow(ng, 'loch', p.x - ix, p.y - 8 - iy, R * .7, 1); } for (const l of L) if (l.n === 'warm') glow(ng, 'loch', l.x - ix, l.y - iy, l.r * 1.4, .95); ng.globalCompositeOperation = 'source-over'; g.drawImage(nc, 0, 0); }

  // Licht
  const am = ambient(); lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1; lg.fillStyle = `rgb(${am})`; lg.fillRect(0, 0, vw, vh); lg.globalCompositeOperation = 'lighter'; const N = clamp((G.night - .1) * 1.5, 0, 1); for (const l of L) if (inS(l.x, l.y, 120)) glow(lg, l.n, l.x - ix, l.y - iy, l.r * flick, N * (l.n === 'hell' ? .42 : .8));
  const strahl = G.run ? G.run.turm >= 5 : opt.strahl; if (strahl && N > 0) for (const s of [0, 3.1416]) { const a = t * .5 + s, x = TX - ix, y = TY - 89 - iy, R = 420; lg.fillStyle = `rgba(255,232,170,${.4 * N})`; lg.beginPath(); lg.moveTo(x, y); lg.lineTo(x + Math.cos(a - .13) * R, y + Math.sin(a - .13) * R * .75); lg.lineTo(x + Math.cos(a + .13) * R, y + Math.sin(a + .13) * R * .75); lg.fill(); }
  if (p && p.blitz > 0) glow(lg, 'blitz', p.x - ix, p.y - 8 - iy, p.blitzR * 1.25, p.blitz);
  if (G.sturm > .6 && G.phase === 'flut' && !ruhe) { blitzN -= dt; if (blitzN < 0) { blitzN = 5 + Math.random() * 8; blitzT = .35; G.on.donner && G.on.donner(); } } if (blitzT > 0) { blitzT -= dt; lg.fillStyle = `rgba(170,190,230,${blitzT * 1.4})`; lg.fillRect(0, 0, vw, vh); }
  g.globalCompositeOperation = 'multiply'; g.drawImage(lc, 0, 0); g.globalCompositeOperation = 'lighter'; if (N > 0) for (const l of L) if (l.n === 'warm' && inS(l.x, l.y)) glow(g, 'warm', l.x - ix, l.y - iy, l.r * .34, .32 * N); if (p && p.blitz > 0) glow(g, 'blitz', p.x - ix, p.y - 8 - iy, p.blitzR, p.blitz * .4); g.globalCompositeOperation = 'source-over';
  if (G.sturm > .45) { g.fillStyle = 'rgba(200,220,235,.34)'; const n = (G.sturm - .4) * 190 | 0; for (let i = 0; i < n; i++) { const x = (i * 97.3 + t * -170 - ix * .9) % vw, y = (i * 53.7 + t * 420 - iy * .9) % vh; g.fillRect((x + vw) % vw | 0, (y + vh) % vh | 0, 1, 5); } }

  // Bauvorschau unter dem Finger
  if (G.bau && G.bau.t && G.ziel) { const { x, y } = G.ziel, ok = !grund(G.bau.t, x, y), X = x * 16 - ix, Y = y * 16 - iy; g.globalAlpha = .7; const c = G.bau.t === 'damm' ? S.damm[0][0] : G.bau.t === 'garten' ? S.garten[0] : G.bau.t === 'pumpe' ? S.pumpe[0] : S[G.bau.t]; if (c) g.drawImage(c, X + 8 - c.width / 2 | 0, Y + 16 - c.height); g.globalAlpha = 1; g.strokeStyle = ok ? '#fff6dc' : '#ff6a4d'; g.strokeRect(X + .5, Y + .5, 15, 15); }

  cx.imageSmoothingEnabled = false; cx.drawImage(low, -cam.fx * SC, -cam.fy * SC, vw * SC, vh * SC); oben(p, t);
  if (G.fade > 0 || p && p.weg > 0) { const a = p && p.weg > 0 ? 1 - Math.abs(p.weg - .9) / .9 : G.fade; cx.fillStyle = `rgba(13,30,42,${clamp(a * 1.6, 0, 1)})`; cx.fillRect(0, 0, cw, ch); }
}
function rauch(x, y, a, t) { if (a !== 'werk') return; for (let j = 0; j < 4; j++) { const u = (t * .35 + j / 4) % 1; g.fillStyle = `rgba(230,228,220,${.5 * (1 - u)})`; const s = 2 + u * 3 | 0; g.fillRect(x + 13 + Math.sin(u * 5 + j) * 3 + u * 5 | 0, y - 12 - u * 20 | 0, s, s); } }

// Schrift und Wegweiser in voller Auflösung
function oben(p, t) {
  const d = cw / innerWidth, px = x => (x - cam.ix - cam.fx) * SC, py = y => (y - cam.iy - cam.fy) * SC; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const text = (s, x, y, f, c) => { cx.font = `${Math.round(f * 1.22 * d)}px "Jersey 15", monospace`; cx.lineWidth = 3.5 * d; cx.lineJoin = 'round'; cx.strokeStyle = 'rgba(20,28,40,.85)'; cx.strokeText(s, x, y); cx.fillStyle = c; cx.fillText(s, x, y); };
  if (G.run) {
    const ziele = []; if (p && !G.leise) { ziele.push({ x: TX, y: TY - 30, c: '#cf4631', i: 'turm' }); if (G.run.turm >= 1 && G.phase === 'ebbe') { for (const w of G.land.wr) if (w.tag !== G.run.tag && w.h > lowOf(G.run.tag) + .4) ziele.push({ x: w.x, y: w.y - 14, c: '#3d7f86', i: 'wrack' }); for (const k of G.items) if (k.a === 'kiste') ziele.push({ x: k.x, y: k.y, c: '#c59158', i: 'kiste' }); } for (const b of G.run.bauten) if (b.leck) ziele.push({ x: b.x * 16 + 8, y: b.y * 16, c: '#ff5a3c', i: 'leck' }); }
    for (const z of ziele) { const X = px(z.x), Y = py(z.y), m = 34 * d, ob = 74 * d, un = ch - 40 * d, im = X > m * .6 && X < cw - m * .6 && Y > 50 * d && Y < ch - 20 * d; if (im) { if (z.i === 'leck') { const h = Math.sin(t * 9) * 3 * d; text('Leck!', X, Y - 26 * d + h, 17, '#ff8d6b'); } continue; }
      const mx = cw / 2, my = ch / 2, a = Math.atan2(Y - my, X - mx), s = Math.min(Math.abs((cw / 2 - m) / Math.cos(a)), Math.abs((Math.sin(a) < 0 ? my - ob : un - my) / Math.sin(a))), x = mx + Math.cos(a) * s, y = my + Math.sin(a) * s, r = (z.i === 'kiste' ? 9 : 13) * d; cx.save(); cx.translate(x, y); cx.fillStyle = 'rgba(20,34,46,.82)'; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill(); cx.rotate(a); cx.fillStyle = z.c; cx.beginPath(); cx.moveTo(r + 8 * d, 0); cx.lineTo(r + 1 * d, -6 * d); cx.lineTo(r + 1 * d, 6 * d); cx.fill(); cx.rotate(-a); cx.fillStyle = '#fff6dc'; const u = r / 13; const R = (a, b, c, e, f) => { cx.fillStyle = f; cx.fillRect(a * u, b * u, c * u, e * u); };
      if (z.i === 'turm') { R(-3, -7, 6, 14, '#fff6dc'); R(-3, -3, 6, 4, z.c); R(-3, 4, 6, 3, z.c); R(-4, -9, 8, 2, '#ffd873'); } else if (z.i === 'wrack') { R(-7, 1, 14, 5, '#fff6dc'); R(-1, -8, 2, 9, '#fff6dc'); R(1, -7, 5, 5, '#8fd3d8'); } else if (z.i === 'kiste') { R(-7, -5, 14, 10, z.c); R(-2, -2, 4, 4, '#ffe07a'); } else { R(-2, -7, 4, 8, '#ff8d6b'); R(-2, 3, 4, 4, '#ff8d6b'); } cx.restore(); }
    for (const f of G.floats) { cx.globalAlpha = clamp((1.4 - f.t) * 2.2, 0, 1); text(f.s, px(f.x), py(f.y - smooth(0, 1, f.t) * 16), 15, f.c); } cx.globalAlpha = 1;
  }
}
