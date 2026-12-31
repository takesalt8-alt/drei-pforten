// Ablauf und Regeln. Zeichnen passiert in bild.js, Menüs in menue.js.
import { TS, W, H, PW, PH, BOX, TURM, TAGE, ROH, peakOf, lowOf, floodLen, FOGDAYS, STUFEN, BAU, STARK, TURMBAU, LEUTE, PLUS } from './daten.js';
import { clamp, lerp, smooth, dist, rng, pick } from './util.js';
import { makeWorld } from './welt.js';
import { N, NB, stepWater, floodAll, forecast } from './wasser.js';
import { S } from './figuren.js';
import { ton } from './ton.js';

export const TX = 640, TY = 482, TUER = { x: 640, y: 494 };
export const G = {
  run: null, land: null, wet: new Uint8Array(N), slow: new Uint8Array(N), wetPrev: new Uint8Array(N), con: new Uint8Array(N), queue: new Int32Array(N), wa: new Float32Array(N), fw: new Uint8Array(N),
  at: new Array(N).fill(null), phase: 'ebbe', t: 0, L: -20, time: 0, items: [], krabben: [], npc: [], parts: [], floats: [], pl: null, act: null, bau: null, night: 0, nebel: 0, sturm: 0, shake: 0, fade: 0, speed: 1, on: {}, inp: { mx: 0, my: 0, use: false },
  barrier(i, fc) { const b = this.at[i]; return b && b.t === 'damm' && (fc || !b.leck) ? this.land.hc[i] + (b.s ? 12 : 6) : this.land.lo[i]; },
  leakAt(i) { const b = this.at[i]; return !!(b && b.t === 'damm' && b.leck); },
  pumpAt(i) { const x = i % W, y = i / W | 0; for (const b of this.run.bauten) if (b.t === 'pumpe' && Math.abs(b.x - x) < 5 && Math.abs(b.y - y) < 5) return true; return false; }
};
export const up = id => G.run.plus[id] || 0;
export const stufe = () => STUFEN[G.run.stufe];
export const hat = t => G.run.bauten.some(b => b.t === t);
export const platz = () => 40 + 30 * G.run.bauten.filter(b => b.t === 'lager').length;
export const trage = () => 10 + 4 * up('rucksack');
export const ladung = () => { const l = G.pl.lad; return l.holz + l.musch + l.met; };
export const kosten = t => { const k = { ...BAU[t].k }; if (hat('werk')) for (const r in k) if (t !== 'damm' && t !== 'steg') k[r] = Math.max(1, Math.ceil(k[r] * .75)); if (t === 'damm' && up('sparsam')) k.holz = 1; return k; };
export const kann = k => Object.keys(k).every(r => G.run.vorrat[r] >= k[r]);
export const fehlt = k => Object.keys(k).filter(r => G.run.vorrat[r] < k[r]).map(r => `${k[r] - G.run.vorrat[r]} ${ROH[r]}`).join(', ');
const zahle = k => { for (const r in k) G.run.vorrat[r] -= k[r]; };
const toast = (s, a) => G.on.toast && G.on.toast(s, a);
export const float = (x, y, s, c = '#fff6dc') => { G.floats.push({ x, y, s, c, t: 0 }); };
export function puff(x, y, n, c, v = 30, g = 60) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * (.3 + Math.random()); G.parts.push({ x, y, z: 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .6, vz: 20 + Math.random() * 40, g: g * 2.4, c: Array.isArray(c) ? pick(c) : c, t: .5 + Math.random() * .4 }); } if (G.parts.length > 260) G.parts.splice(0, G.parts.length - 260); }
export const tileAt = (x, y) => clamp(y >> 4, 0, H - 1) * W + clamp(x >> 4, 0, W - 1);
export const depthAt = (x, y) => { x = clamp(x | 0, 0, PW - 1); y = clamp(y | 0, 0, PH - 1); return G.wa[tileAt(x, y)] > .5 ? Math.max(0, G.L - G.land.H[y * PW + x]) : 0; };

// ---------- Lauf anlegen, laden ----------
export function neuerLauf(stufe, endlos) { return { v: 1, seed: Math.random() * 1e9 | 0, stufe, endlos: !!endlos, tag: 1, vorrat: { holz: 6, musch: 0, met: 0, food: 3 }, turm: 0, linse: false, leute: [], plus: {}, bauten: [], weg: [], hunger: false, gewonnen: false, stat: { funde: 0, verlust: 0, weg: 0, lecks: 0, krabben: 0 }, tipps: 0 }; }
export function setRun(run) {
  if (!G.land || G.land.seed !== run.seed) G.land = makeWorld(run.seed); G.run = run; G.at.fill(null); for (const b of run.bauten) G.at[b.y * W + b.x] = b;
  G.land.deko.forEach(d => d.weg = run.weg.includes(d.y * W + d.x)); G.foot = 100; G.npc = []; run.leute.forEach(addNpc); G.bau = null; G.floats = []; G.parts = [];
}
function addNpc(id) { const h = heim(id); G.npc.push({ id, x: h.x, y: h.y, dir: 0, f: 0, geht: false }); }
const heim = id => id === 'zimmermann' ? { x: 602, y: 500 } : id === 'funkerin' ? { x: 676, y: 494 } : { x: 700, y: 540 };

// ---------- Tagesablauf ----------
export const dauer = () => ({ ebbe: stufe().ebbe + 10 * up('frueh'), warn: 20 + (G.run.turm >= 2 ? 10 : 0), flut: floodLen(G.run.tag) });
export function pegel(ph, t) {
  const d = dauer(), low = lowOf(G.run.tag), mid = low * .52, p = peakOf(G.run.tag);
  if (ph === 'ebbe') return t < 9 ? lerp(5, low, smooth(0, 9, t)) : lerp(low, mid, smooth(d.ebbe * .5, d.ebbe, t));
  if (ph === 'warn') return lerp(mid, 6, Math.pow(t / d.warn, 1.15));
  const e = d.flut; return t < e * .32 ? lerp(6, p, smooth(-e * .1, e * .32, t)) : t < e * .76 ? p : lerp(p, 5, smooth(e * .76, e, t));
}
// Nächste Flut, die noch kommt. Nach dem Höhepunkt zählt schon die von morgen.
export function naechste() { const m = G.phase === 'flut' && G.t > dauer().flut * .4 || G.phase === 'abend'; return { L: peakOf(G.run.tag + (m ? 1 : 0)), morgen: m }; }
export function startTag() {
  const r = G.run; G.phase = 'ebbe'; G.t = 0; G.speed = 1; G.L = pegel('ebbe', 0); G.pl = { x: TUER.x, y: TUER.y + 4, vx: 0, vy: 0, dir: 0, f: 0, ft: 0, z: 0, hop: 0, lad: { holz: 0, musch: 0, met: 0 }, lcd: 0, blitz: 0, prog: 0, key: '', stufe: 3 };
  G.foot = 100; G.heute = { funde: 0, verlust: 0, start: r.bauten.length }; floodAll(G, G.L); G.items = []; G.krabben = []; G.sturm = r.tag === TAGE ? .25 : 0; G.fade = 1; G.fadeC = 0; streue(); G.on.save && G.on.save(); G.on.tag && G.on.tag();
}
function streue() {
  const r = G.run, d = r.tag, low = lowOf(d), ld = G.land, R = Math.random, n = Math.round((38 + d * 1.3) * (1 + .2 * up('nase')));
  const put = (hmin, hmax, art, menge) => { for (let k = 0; k < 60; k++) { const x = 24 + R() * (PW - 48), y = 24 + R() * (PH - 48), h = ld.H[(y | 0) * PW + (x | 0)]; if (h < hmin || h > hmax || ld.lvl[tileAt(x, y)] > 1 || ld.wr.some(w => dist(w.x, w.y - 8, x, y) < 34) || ld.qs.some(q => dist(q.x, q.y, x, y) < q.r && R() < .6) || G.items.some(i => dist(i.x, i.y, x, y) < 13)) continue; G.items.push({ x, y, a: art, n: menge, b: R() * 6 }); return; } };
  for (let i = 0; i < n; i++) { const u = Math.pow(R(), .8), h = lerp(7, low + 2, u), p = R(), a = u < .4 ? (p < .56 ? 'holz' : p < .94 ? 'musch' : 'met') : (p < .42 ? 'holz' : p < .74 ? 'musch' : 'met'); put(h - 2.5, h + 2.5, a, u < .35 ? 1 : u < .7 ? (R() < .35 ? 2 : 1) : (R() < .3 ? 3 : 2)); }
  for (let i = 0; i < 2 + (r.leute.includes('funkerin') ? 2 : 0) + (d > 5 ? 1 : 0); i++) put(low + 2, low * .5, 'kiste', 1);
  const nk = Math.round((1.4 + d * .55) * stufe().krabben); for (let i = 0; i < nk; i++) neueKrabbe(false); if (d >= 3) for (let i = 0; i < Math.round((d > 6 ? 2 : 1) * stufe().krabben); i++) neueKrabbe(true);
}
function neueKrabbe(raub) { for (let k = 0; k < 50; k++) { const x = 40 + Math.random() * (PW - 80), y = 40 + Math.random() * (PH - 80), h = G.land.H[(y | 0) * PW + (x | 0)]; if (h < 2 && h > lowOf(G.run.tag) + 3) { G.krabben.push({ x, y, hx: x, hy: y, raub, warte: raub ? 25 + Math.random() * 40 : 0, m: 'ruhe', t: Math.random() * 3, tx: x, ty: y, f: 0, beute: null }); return; } } }

// ---------- Bauen ----------
export function grund(t, x, y) { // null heißt: geht
  const i = y * W + x, ld = G.land, b = G.at[i], in_ = x >= BOX.x0 && x <= BOX.x1 && y >= BOX.y0 && y <= BOX.y1;
  if (t === 'weg') return b ? null : 'Hier steht nichts.';
  if (x >= TURM.x && x < TURM.x + 2 && y >= TURM.y && y < TURM.y + 2 || t !== 'damm' && t !== 'steg' && x >= TURM.x && x < TURM.x + 2 && y === TURM.y + 2) return 'Da steht der Leuchtturm.';
  if (b) { if (t === 'damm' && b.t === 'damm') { if (b.s) return 'Mehr Damm geht nicht.'; if (!hat('werk')) return 'Für Steindämme brauchst du die Werkstatt.'; return kann(STARK) ? null : 'Es fehlt: ' + fehlt(STARK); } return 'Hier steht schon etwas.'; }
  if (ld.lo[i] === -99) return 'Zu weit draußen.'; if (G.wet[i]) return 'Hier steht Wasser.';
  if (t !== 'steg') { if (!in_) return 'Das geht nur auf der Insel.'; if (t === 'garten' && ld.lvl[i] !== 2) return 'Ein Garten braucht Wiese.'; if (t === 'reuse' && (ld.lvl[i] > 1 || ld.hc[i] < 3)) return 'Die Reuse gehört an den Strand.'; if (t !== 'reuse' && ld.hc[i] < (t === 'damm' ? 4 : 9)) return 'Der Boden ist hier zu weich.'; }
  else if (ld.wr.some(w => Math.abs(w.x - x * 16 - 8) < 34 && Math.abs(w.y - y * 16 - 14) < 14)) return 'Da liegt ein Wrack.';
  if (BAU[t].eins && hat(t)) return 'Eine Werkstatt reicht.'; if (BAU[t].braucht && !hat(BAU[t].braucht)) return 'Dafür brauchst du zuerst die Werkstatt.';
  const k = kosten(t); return kann(k) ? null : 'Es fehlt: ' + fehlt(k);
}
export function baue(t, x, y, still) {
  const g = grund(t, x, y); if (g) { if (!still) { toast(g); ton('nein'); } return false; } const i = y * W + x, X = x * 16 + 8, Y = y * 16 + 10, b = G.at[i];
  if (t === 'weg') { const f = b.neu === G.run.tag ? 1 : .5, k = b.k; const back = []; for (const r in k) { const n = Math.floor(k[r] * f * (b.hp / BAU[b.t].hp > .5 ? 1 : .5)); if (n) { G.run.vorrat[r] = Math.min(platz(), G.run.vorrat[r] + n); back.push('+' + n + ' ' + ROH[r]); } } entferne(b); float(X, Y - 8, back.join(' ') || 'weg'); puff(X, Y, 8, ['#a87b4a', '#6d4a2c']); ton('abriss'); return true; }
  if (b) { zahle(STARK); b.s = true; b.hp = BAU.damm.hp; b.leck = false; for (const r in STARK) b.k[r] = (b.k[r] || 0) + STARK[r]; puff(X, Y, 8, ['#b9bfb8', '#727c7e']); ton('hammer'); return true; }
  const k = kosten(t); zahle(k); const n = { t, x, y, hp: BAU[t].hp, k, neu: G.run.tag }; G.run.bauten.push(n); G.at[i] = n; G.gebaut = (G.gebaut || 0) + 1;
  const d = G.land.deko.find(d => !d.weg && d.x === x && d.y === y); if (d) { d.weg = true; G.run.weg.push(i); if (d.t !== 'gras') { G.run.vorrat.holz = Math.min(platz(), G.run.vorrat.holz + 1); float(X, Y - 14, '+1 Holz'); } }
  puff(X, Y + 4, 7, ['#d9c08e', '#b48a57']); ton('hammer'); return true;
}
function entferne(b) { G.at[b.y * W + b.x] = null; const l = G.run.bauten, i = l.indexOf(b); if (i >= 0) l.splice(i, 1); }
function zerstoert(b) {
  entferne(b); const X = b.x * 16 + 8, Y = b.y * 16 + 8; puff(X, Y, 16, ['#a87b4a', '#6d4a2c', '#e6f6f2'], 50); G.heute.verlust++; G.run.stat.verlust++; ton('bruch'); G.shake = Math.max(G.shake, 4);
  if (b.t === 'lager') { for (const r in G.run.vorrat) G.run.vorrat[r] = Math.min(platz(), Math.ceil(G.run.vorrat[r] * .8)); toast('Ein Lager ist weggespült. Ein Teil der Vorräte auch.', true); } else toast(`${BAU[b.t].name} weggespült.`, true);
}

// ---------- Aktionen am großen Knopf ----------
function suche() {
  const p = G.pl, r = G.run, tempo = Math.pow(.65, up('haende')); let best = null, bd = 99;
  if (G.phase !== 'ebbe' || true) for (const b of r.bauten) { const d = dist(b.x * 16 + 8, b.y * 16 + 8, p.x, p.y - 3), max = BAU[b.t].hp; if (d > 27) continue; const pr = b.leck ? 0 : b.hp < max * .75 ? 30 : 99; if (pr < 99 && pr + d < bd) { bd = pr + d; best = { key: 'r' + b.x + '_' + b.y, art: 'flicken', b, x: b.x * 16 + 8, y: b.y * 16, label: b.leck ? 'Leck stopfen' : 'Reparieren', dauer: (b.leck ? 1 : .9) * tempo, ok: true }; } }
  if (best && best.b.leck) return best;
  for (const w of G.land.wr) if (dist(w.x, w.y, p.x, p.y) < S[w.art].width * .5 + 12 && Math.abs(w.y - p.y) < 34) { const leer = w.tag === r.tag; return { key: 'w' + w.id, art: 'wrack', w, x: w.x, y: w.y - 46, label: leer ? 'Heute leer' : 'Durch­suchen', titel: w.name, dauer: 2.6 * tempo, ok: !leer }; }
  if (dist(TX, TY, p.x, p.y) < 36 && r.turm < 5 && !(best && bd < 45)) { const s = TURMBAU[r.turm], f = fehlt(s.k), l = s.linse && !r.linse; return { key: 't' + r.turm, art: 'turm', x: TX, y: TY - 30, label: s.name, sub: f || l ? 'Fehlt: ' + [f, l ? 'Linse' : ''].filter(Boolean).join(', ') : '', dauer: 2.4 * tempo, ok: !f && !l }; }
  return best;
}
function fertig(a) {
  const r = G.run, p = G.pl;
  if (a.art === 'flicken') { a.b.leck = false; a.b.hp = BAU[a.b.t].hp; puff(a.x, a.y + 8, 6, ['#d9c08e', '#fff']); ton('hammer'); }
  if (a.art === 'turm') { zahle(TURMBAU[r.turm].k); r.turm++; puff(TX, TY - 20, 26, ['#fff6dc', '#cf4631', '#d9c08e'], 60); ton('fanfare'); G.shake = 3; G.on.turm && G.on.turm(r.turm); }
  if (a.art === 'wrack') {
    const w = a.w; w.tag = r.tag; ton('fund'); puff(p.x, p.y - 6, 10, ['#fff6dc', '#e3b64c']); const drop = (art, n) => G.items.push({ x: p.x + (Math.random() - .5) * 46, y: p.y + 6 + Math.random() * 16, a: art, n, b: Math.random() * 6 });
    if (w.id === 'linse' ? !r.linse : !r.leute.includes(w.id)) { if (w.id === 'linse') { r.linse = true; G.on.fund && G.on.fund('linse'); } else { r.leute.push(w.id); G.npc.push({ id: w.id, x: w.x + 20, y: w.y + 8, dir: 0, f: 0, geht: true }); G.on.fund && G.on.fund(w.id); } } else float(w.x, w.y - 40, 'Noch was gefunden');
    drop('met', w.h < -20.5 ? 3 : 2); drop('holz', 2); drop('musch', 2);
  }
}
export function lampe() { const p = G.pl; if (!p || p.lcd > 0) return; const R = up('lampe') ? 92 : 62; p.lcd = up('lampe') ? 2.2 : 3.6; p.blitz = 1; p.blitzR = R; ton('licht'); for (const k of G.krabben) if (dist(k.x, k.y, p.x, p.y) < R) verscheuche(k); }
function verscheuche(k) { if (k.beute) { G.items.push({ x: k.x, y: k.y + 2, a: k.beute.a, n: k.beute.n, b: 0 }); k.beute = null; } if (k.m !== 'flucht') { G.run.stat.krabben++; float(k.x, k.y - 8, '!'); } k.m = 'flucht'; k.t = 5; k.raub = false; }

// ---------- Ein Zeitschritt ----------
let acc = 0, leckT = 0;
export function update(dt) {
  if (!G.run || !G.pl) return; const r = G.run, p = G.pl, d = dauer(), dT = dt * (G.bau ? .35 : 1); G.time += dt;
  if (G.phase !== 'abend') { G.t += dT; if (G.t >= d[G.phase]) weiter(); }
  if (G.phase === 'abend') return; G.L = pegel(G.phase, G.t);
  acc += dt; while (acc > 1 / 12) { acc -= 1 / 12; stepWater(G, G.L); } const k = Math.min(1, dt * 7); for (let i = 0; i < N; i++) { const w = G.wet[i], a = G.wa[i]; if (a !== w) G.wa[i] = Math.abs(w - a) < .01 ? w : a + (w - a) * k; }
  const u = G.t / d[G.phase]; G.night = G.phase === 'ebbe' ? smooth(.45, 1, u) * .25 : G.phase === 'warn' ? .25 + u * .4 : u > .88 ? 1 - (u - .88) * 4 : Math.min(1, .65 + G.t / 24);
  const sz = r.tag === TAGE || r.tag > TAGE ? 1 : r.tag >= 8 ? .35 : 0; G.sturm = lerp(G.sturm, G.phase === 'flut' ? sz : G.phase === 'warn' ? sz * .7 : sz * .3, Math.min(1, dt * .4)); G.nebel = lerp(G.nebel, FOGDAYS(r.tag) && r.turm < 5 && G.phase !== 'flut' ? 1 : 0, Math.min(1, dt * .7));
  spieler(dt); schaden(dT); krabben(dt); leute(dt);
  for (const i of G.items) i.b += dt; if (G.phase !== 'ebbe') treibgut(dt);
  for (const q of G.parts) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= q.g * dt; if (q.z < 0) { q.z = 0; q.vx *= .5; q.vy *= .5; } } G.parts = G.parts.filter(q => q.t > 0); for (const f of G.floats) f.t += dt; G.floats = G.floats.filter(f => f.t < 1.4);
  G.shake = Math.max(0, G.shake - dt * 14); if (G.fade > 0 && !G.fadeHalt) G.fade = Math.max(0, G.fade - dt * 1.3);
}
// Bei Flut schwemmt das Meer Sachen an. Sie treiben auf die Insel zu und bleiben am Ufer liegen.
let treibT = 0;
function treibgut(dt) {
  for (const i of G.items) if (i.treib) { const d = depthAt(i.x, i.y); if (d > .9) { const a = Math.atan2(470 - i.y, 640 - i.x) + Math.sin(G.time * .7 + i.b) * .5; i.x += Math.cos(a) * 17 * dt; i.y += Math.sin(a) * 17 * dt; } }
  G.items = G.items.filter(i => i.treib || depthAt(i.x, i.y) < 3); if (G.phase !== 'flut' || G.t > dauer().flut * .72) return;
  treibT -= dt; if (treibT > 0) return; treibT = 3.2 + Math.random() * 2.4; const a = Math.random() * 6.283; for (let e = .6; e < 1.6; e += .04) { const x = 640 + Math.cos(a) * e * 192, y = 480 + Math.sin(a) * e * 128; if (depthAt(x, y) > 4) { const p = Math.random(), f = e + .22; G.items.push({ x: 640 + Math.cos(a) * f * 192, y: 480 + Math.sin(a) * f * 128, a: p < .62 ? 'holz' : p < .86 ? 'musch' : 'met', n: Math.random() < .3 ? 2 : 1, b: 1, treib: true }); break; } }
}
function weiter() {
  G.t = 0; const r = G.run; if (G.phase === 'ebbe') { G.phase = 'warn'; G.speed = 1; ton('glocke'); G.on.warn && G.on.warn(); }
  else if (G.phase === 'warn') { G.phase = 'flut'; G.krabben = G.krabben.filter(k => !k.raub); G.on.flut && G.on.flut(); }
  else { G.phase = 'abend'; G.speed = 1; G.bau = null; abend(); }
}
function abend() {
  const r = G.run, b = { essen: [], verlust: G.heute.verlust, funde: G.heute.funde };
  ablegen(1e9); const ga = r.bauten.filter(q => q.t === 'garten').length * (2 + up('daumen')), re = r.bauten.filter(q => q.t === 'reuse' && G.land.hc[q.y * W + q.x] < peakOf(r.tag)).length, fi = r.leute.includes('fischerin') ? 2 : 0, esser = 1 + r.leute.length;
  if (ga) b.essen.push(['Gärten', ga]); if (re) b.essen.push(['Reusen', re]); if (fi) b.essen.push(['Fischerin', fi]); b.essen.push([esser === 1 ? 'Du isst' : esser + ' essen', -esser]);
  const f = r.vorrat.food + ga + re + fi - esser; r.hunger = f < 0; r.satt = f >= 9; if (r.satt) b.essen.push(['Festmahl, morgen läufst du schneller', -4]); r.vorrat.food = clamp(f - (r.satt ? 4 : 0), 0, platz()); b.hunger = r.hunger; const tg = up('treibgut') * 5; if (tg) { r.vorrat.holz = Math.min(platz(), r.vorrat.holz + tg); b.treibgut = tg; }
  for (const q of r.bauten) { q.leck = false; if (q.t === 'steg') q.hp -= 12; } r.bauten.filter(q => q.hp <= 0).forEach(q => { entferne(q); b.verlust++; });
  if (r.tag === TAGE && !r.endlos && !r.gewonnen) return r.turm >= 5 ? (r.gewonnen = true, G.on.sieg(b)) : G.on.ende('dunkel');
  G.on.abend(b);
}
export function wahl() { const frei = PLUS.filter(p => up(p.id) < p.max && !(p.id === 'daumen' && !hat('garten'))), out = []; while (out.length < 3 && frei.length) out.push(frei.splice(Math.random() * frei.length | 0, 1)[0]); return out; }
export function naechsterTag(id) { if (id) G.run.plus[id] = up(id) + 1; G.run.tag++; startTag(); }
export function punkte(r) { const v = r.vorrat; return r.tag * 100 + r.turm * 150 + r.leute.length * 200 + (r.gewonnen ? 1000 : 0) + v.holz + v.musch * 2 + v.met * 3 + v.food * 3 + r.bauten.length * 5 - r.stat.weg * 50; }
export const sterne = r => r.gewonnen ? 1 + (r.leute.length === 3 ? 1 : 0) + (r.stat.weg === 0 ? 1 : 0) : 0;

function ablegen(max) {
  const p = G.pl, v = G.run.vorrat, m = platz(); let any = [], voll = false; for (const r of ['holz', 'musch', 'met']) { const n = Math.min(p.lad[r], max); if (!n) continue; const ein = Math.min(n, Math.max(0, m - v[r])); v[r] += ein; p.lad[r] = 0; if (ein) any.push('+' + ein + ' ' + ROH[r]); if (ein < n) voll = true; }
  if (any.length || voll) { any.forEach((s, i) => float(p.x, p.y - 22 - i * 9, s)); if (voll) toast('Das Lager ist voll. Der Rest liegt bei den Krabben.'); ton('ablegen'); G.abgelegt = true; }
}
function spieler(dt) {
  const p = G.pl, r = G.run, I = G.inp, i = tileAt(p.x, p.y), b = G.at[i], hoch = b && (b.t === 'steg' || b.t === 'damm'), dep = Math.max(0, depthAt(p.x, p.y) - (hoch ? 8 : 0)); p.dep = dep; p.hoch = hoch;
  const imSand = !hoch && G.land.qs.some(q => ((p.x - q.x) / 1.25) ** 2 + (p.y - q.y) ** 2 < (q.r - 3) ** 2); p.sand = imSand;
  let v = 68 * (1 + .1 * up('stiefel')) * (r.turm >= 3 ? 1.15 : 1) * (r.hunger ? .85 : r.satt ? 1.1 : 1); if (b && b.t === 'steg') v *= 1.35; else if (b && b.t === 'damm') v *= .8; if (imSand) v *= up('sand') ? .85 : .34; if (dep > .4) v *= dep > 2 ? .5 : .68;
  if (p.weg > 0) { p.weg -= dt; if (p.weg <= .9 && !p.da) { p.da = true; p.x = TUER.x; p.y = TUER.y + 4; p.dir = 0; } if (p.weg <= 0) p.da = false; G.act = null; return; }
  const m = Math.hypot(I.mx, I.my), mm = Math.max(1, m), tx = I.mx / mm * v, ty = I.my / mm * v; p.vx = lerp(p.vx, tx, Math.min(1, dt * 12)); p.vy = lerp(p.vy, ty, Math.min(1, dt * 12));
  let nx = clamp(p.x + p.vx * dt, 14, PW - 14), ny = clamp(p.y + p.vy * dt, 24, PH - 10);
  const weg = (cx, cy, rx, ry) => { const dx = (nx - cx) / rx, dy = (ny - cy) / ry, e = Math.hypot(dx, dy); if (e < 1) { const s = 1 / (e || .01); nx = cx + dx * s * rx; ny = cy + dy * s * ry; } };
  weg(TX, TY - 6, 25, 11); for (const w of G.land.wr) weg(w.x, w.y - 7, S[w.art].width * .43, 11); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const q = G.at[i + y * W + x]; if (q && (q.t === 'lager' || q.t === 'werk' || q.t === 'pumpe')) weg(q.x * 16 + 8, q.y * 16 + 11, 12, 9); else if (q && q.t === 'laterne') weg(q.x * 16 + 8, q.y * 16 + 14, 5, 4); }
  const st = Math.max(1, G.land.lvl[tileAt(nx, ny)]) + (G.at[tileAt(nx, ny)] && G.at[tileAt(nx, ny)].t === 'damm' ? .5 : 0); if (st !== p.stufe) { if (p.hop <= 0) p.hop = 1; p.stufe = st; } p.hop = Math.max(0, p.hop - dt * 4.2);
  const mv = Math.hypot(nx - p.x, ny - p.y) / dt; p.x = nx; p.y = ny; p.geht = mv > 6; G.weg = (G.weg || 0) + mv * dt;
  if (m > .15) p.dir = Math.abs(I.mx) > Math.abs(I.my) * 1.1 ? (I.mx < 0 ? 3 : 2) : I.my < 0 ? 1 : 0; if (p.geht) { p.ft += dt * mv / 8.5; const f = p.ft % 4 | 0; if (f !== p.fl && (f & 1)) { ton(dep > .4 ? 'platsch' : hoch ? 'brett' : 'schritt'); if (dep > .4) puff(p.x, p.y, 3, ['#e6f6f2', '#a8dcc6'], 18); } p.fl = f; p.f = [1, 0, 2, 0][f]; } else p.f = 0;
  p.schutz = Math.max(0, (p.schutz || 0) - dt); if (dep > 4 && !p.schutz) { p.schutz = 7; const teil = up('weste') ? .75 : .5; let vor = ladung(); for (const q in p.lad) p.lad[q] = Math.floor(p.lad[q] * teil); r.stat.weg++; p.weg = 1.8; puff(p.x, p.y, 20, ['#e6f6f2', '#7fcabb'], 50); ton('weg'); toast(vor ? `Die Flut hat dich erwischt. ${vor - ladung()} Teile sind weg.` : 'Die Flut hat dich erwischt und ausgespuckt.', true); return; }
  // Aufsammeln, wenn noch Platz ist
  const cap = trage(); for (const it of G.items) { if (it.b < .35 || dist(it.x, it.y - 2, p.x, p.y - 2) > 15 || !it.treib && depthAt(it.x, it.y) > 2.5) continue;
    if (it.a === 'kiste') { it.weg = true; ton('fund'); puff(it.x, it.y, 10, ['#9b6a3c', '#e3b64c']); const A = ['met', 'holz', 'musch']; for (let k = 0; k < 3; k++) G.items.push({ x: it.x + (k - 1) * 17, y: it.y + 6 + (k & 1) * 6, a: A[k], n: 2, b: 0 }); if (Math.random() < .35) { r.vorrat.food += 1; float(it.x, it.y - 14, '+1 Essen'); } continue; }
    const frei = cap - ladung(); if (frei <= 0) { if (!p.vollT || G.time - p.vollT > 4) { p.vollT = G.time; float(p.x, p.y - 24, 'Rucksack voll', '#ffb38a'); ton('nein'); } continue; }
    const n = Math.min(frei, it.n + (it.a === 'met' && up('magnet') ? 1 : 0)); p.lad[it.a] += n; it.n -= n; if (it.n <= 0) it.weg = true; r.stat.funde += n; G.heute.funde += n; float(it.x, it.y - 10, '+' + n + ' ' + ROH[it.a]); ton('nimm'); puff(it.x, it.y, 3, '#fff6dc', 14); }
  G.items = G.items.filter(i => !i.weg);
  if (ladung() && (dist(TX, TY, p.x, p.y) < 32 || r.bauten.some(q => q.t === 'lager' && dist(q.x * 16 + 8, q.y * 16 + 10, p.x, p.y) < 23))) ablegen(1e9);
  p.lcd = Math.max(0, p.lcd - dt); p.blitz = Math.max(0, p.blitz - dt * 1.6);
  const a = G.act = G.bau ? null : suche(); if (a && a.ok && I.use) { if (p.key !== a.key) { p.key = a.key; p.prog = 0; } p.prog += dt / a.dauer; p.arb = (p.arb || 0) + dt; if (p.arb > .32) { p.arb = 0; ton(a.art === 'wrack' ? 'wuehl' : 'klopf'); puff(a.x + (Math.random() - .5) * 14, a.y + 12, 3, ['#d9c08e', '#fff6dc'], 24); } if (p.prog >= 1) { p.prog = 0; fertig(a); } } else p.prog = Math.max(0, p.prog - dt * 2); if (!a) p.prog = 0;
}
function schaden(dt) {
  const r = G.run, L = G.L, st = stufe().dmg, T = r.tag, hz = Math.pow(.7, up('harz')) * (r.turm >= 4 ? .67 : 1), tot = [];
  for (const b of r.bauten) {
    const i = b.y * W + b.x; if (b.t === 'damm') {
      let an = false; for (const d of NB) if (G.wet[i + d] && !G.slow[i + d]) an = true; if (!an || L <= G.land.lo[i] + .3) continue;
      b.hp -= dt * st * (.3 + .12 * Math.min(T, 16)) * (.5 + clamp((L - G.land.hc[i]) / 8, 0, 1.4)) * hz * (b.s ? .5 : 1) * (T >= TAGE ? 1.15 : 1) + (b.leck ? dt * 2.6 : 0);
      if (!b.leck && G.phase === 'flut' && Math.random() < dt * .003 * (1 + T / 5) * (1 + (100 - b.hp) / 35) * st * hz) { b.leck = true; r.stat.lecks++; ton('leck'); G.speed = 1; G.on.leck && G.on.leck(b); }
      if (Math.random() < dt * (.5 + G.sturm * 2)) puff(b.x * 16 + 8, b.y * 16 + 4, 4, ['#f3fdfb', '#a8dcc6'], 26);
    } else if (G.wet[i] && L - G.land.hc[i] > .3) b.hp -= dt * ({ garten: 30, steg: .25, reuse: .5 }[b.t] || 6 * st);
    if (b.hp <= 0) tot.push(b);
  }
  tot.forEach(zerstoert);
  let nass = false; for (let y = TURM.y; y < TURM.y + 2; y++) for (let x = TURM.x; x < TURM.x + 2; x++) if (G.wet[y * W + x]) nass = true; G.nass = nass;
  if (nass) { if (G.foot === 100) { toast('Das Wasser ist am Turm. Lecks stopfen, schnell!', true); ton('glocke'); } G.foot -= dt * 6.5 * (r.turm >= 4 ? .85 : 1); if (G.foot <= 0) { G.foot = 0; G.phase = 'abend'; G.on.ende('flut'); } }
  else if (G.foot < 100) G.foot = Math.min(99, G.foot + dt * 2);
}
function krabben(dt) {
  const p = G.pl, r = G.run, licht = r.bauten.filter(b => b.t === 'laterne'), lager = r.bauten.filter(b => b.t === 'lager');
  for (const k of G.krabben) {
    if (r.turm >= 5 && k.m !== 'flucht') { k.m = 'flucht'; k.t = 6; } k.t -= dt; k.cd = Math.max(0, (k.cd || 0) - dt); let v = 0; const dp = dist(k.x, k.y, p.x, p.y);
    if (k.m === 'ruhe') {
      if (k.raub && G.t > k.warte && G.phase === 'ebbe') { const z = lager.length ? pick(lager) : null; k.m = 'raub'; k.zx = z ? z.x * 16 + 8 : TX + 20; k.zy = z ? z.y * 16 + 22 : TY + 8; }
      else if (dp < 74 && ladung() > 0 && !k.cd && !(p.weg > 0)) { k.m = 'jagd'; k.t = 6; float(k.x, k.y - 10, '?', '#ffb38a'); }
      else { if (k.t <= 0) { k.t = 1.5 + Math.random() * 3; k.tx = k.hx + (Math.random() - .5) * 70; k.ty = k.hy + (Math.random() - .5) * 50; } v = 16; }
    }
    if (k.m === 'jagd') { k.tx = p.x; k.ty = p.y; v = 55; if (k.t <= 0 || dp > 120 || !ladung()) { k.m = 'ruhe'; k.cd = 4; k.hx = k.x; k.hy = k.y; } else if (dp < 10) { const a = Object.keys(p.lad).filter(q => p.lad[q]); if (a.length) { const q = pick(a), n = Math.min(2, p.lad[q]); p.lad[q] -= n; k.beute = { a: q, n }; k.m = 'flucht'; k.t = 9; float(p.x, p.y - 24, `−${n} ${ROH[q]}`, '#ff8d6b'); ton('zwick'); G.on.krabbe && G.on.krabbe(); } } }
    if (k.m === 'raub') { k.tx = k.zx; k.ty = k.zy; v = 34; if (dist(k.x, k.y, k.zx, k.zy) < 6) { const a = ['holz', 'musch', 'met'].filter(q => r.vorrat[q] > 0); if (a.length) { const q = pick(a), n = Math.min(3, r.vorrat[q]); r.vorrat[q] -= n; k.beute = { a: q, n }; float(k.x, k.y - 12, `−${n} ${ROH[q]}`, '#ff8d6b'); toast(`Eine Krabbe klaut ${n} ${ROH[q]} aus dem Lager. Licht hilft.`, true); ton('zwick'); } k.m = 'flucht'; k.t = 20; k.raub = false; } if (G.phase !== 'ebbe') { k.m = 'flucht'; k.t = 9; } }
    if (k.m === 'flucht') { v = k.beute ? 48 : 70; const w = Math.atan2(k.y - (k.beute ? 480 : p.y), k.x - (k.beute ? 640 : p.x)); k.tx = k.x + Math.cos(w) * 40; k.ty = k.y + Math.sin(w) * 40; if (k.t <= 0 || k.x < 30 || k.y < 30 || k.x > PW - 30 || k.y > PH - 30) k.tot = true; }
    for (const l of licht) { const lx = l.x * 16 + 8, ly = l.y * 16 + 8; if (dist(lx, ly, k.x, k.y) < 62 && k.m !== 'flucht') verscheuche(k); }
    const a = Math.atan2(k.ty - k.y, k.tx - k.x), d = dist(k.x, k.y, k.tx, k.ty); if (d > 3 && v) { k.x += Math.cos(a) * v * dt; k.y += Math.sin(a) * v * dt; k.f += dt * v / 7; }
    if (depthAt(k.x, k.y) > 1.5) k.tot = true;
  }
  G.krabben = G.krabben.filter(k => !k.tot);
}
function leute(dt) {
  const r = G.run; for (const n of G.npc) {
    let z = heim(n.id); n.arb = false;
    if (n.id === 'fischerin') { const o = [[700, 578], [706, 540], [690, 506], [664, 498]]; z = { x: o[3][0], y: o[3][1] }; for (const [x, y] of o) if (depthAt(x, y + 6) < .1 && G.land.hc[tileAt(x, y)] > G.L + .8) { z = { x, y }; break; } }
    if (n.id === 'zimmermann' && (G.phase === 'flut' || G.phase === 'warn')) { let b = null, s = 1e9; for (const q of r.bauten) if (q.t === 'damm' && (q.leck || q.hp < 62)) { const v = (q.leck ? 0 : 200 + q.hp) + dist(q.x * 16, q.y * 16, n.x, n.y); if (v < s) { s = v; b = q; } } if (b) { const a = Math.atan2(b.y * 16 + 8 - 480, b.x * 16 + 8 - 640); z = { x: b.x * 16 + 8 - Math.cos(a) * 13, y: b.y * 16 + 12 - Math.sin(a) * 13, b }; } }
    const d = dist(n.x, n.y, z.x, z.y); n.geht = d > 3; if (n.geht) { const v = Math.min(d, (d > 200 ? 95 : 48) * dt), a = Math.atan2(z.y - n.y, z.x - n.x); n.x += Math.cos(a) * v; n.y += Math.sin(a) * v; n.dir = Math.abs(Math.cos(a)) > .7 ? (Math.cos(a) < 0 ? 3 : 2) : Math.sin(a) < 0 ? 1 : 0; n.ft = (n.ft || 0) + dt * 6; n.f = [1, 0, 2, 0][n.ft % 4 | 0]; }
    else { n.f = 0; n.dir = 0; if (z.b) { n.arb = true; n.w = (n.w || 0) + dt; n.f = (n.w * 5 | 0) & 1; if (n.w > 2.4) { n.w = 0; z.b.leck = false; z.b.hp = BAU.damm.hp; puff(z.b.x * 16 + 8, z.b.y * 16 + 6, 5, ['#d9c08e']); ton('hammer'); } } else if (n.id === 'fischerin') n.arb = true; }
  }
}
export { LEUTE, forecast };
