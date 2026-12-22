// Sämtliche Geräusche und die Musik werden hier im Gerät berechnet. Keine fremden Aufnahmen.
import { clamp, clamp01, rand, TAU } from './util.js';
const SR = 32000;
let ctx = null, master, sfxBus, musBus, rev, revGain, uiBus; const buf = {};
export const audio = { ready: false, music: .7, sfx: .9, lx: 0, ly: 0, lz: 0, lyaw: 0, muffled: 0 };

/* ---------- Klangbausteine ---------- */
const gen = (dur, f) => { const n = (dur * SR) | 0, a = new Float32Array(n); f(a, n); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i])); const fo = Math.min(n, 200); for (let i = 0; i < fo; i++) a[n - 1 - i] *= i / fo; if (m > 0) for (let i = 0; i < n; i++) a[i] /= m; return a; };
const nz = () => Math.random() * 2 - 1;
const addNoise = (a, amp, dec, lp, o = {}) => { let y = 0, y2 = 0, h = 0; const st = (o.at || 0) * SR | 0, ha = o.hp || 0; for (let i = st; i < a.length; i++) { const t = (i - st) / SR, l = (o.lp1 !== undefined ? o.lp1 + (lp - o.lp1) * Math.exp(-t * (o.lk || 12)) : lp), k = 1 - Math.exp(-TAU * l / SR); y += (nz() - y) * k; y2 += (y - y2) * k; let v = y2; if (ha) { h += (v - h) * (1 - Math.exp(-TAU * ha / SR)); v -= h; } const at = o.atk ? Math.min(1, t / o.atk) : 1; a[i] += v * amp * at * Math.exp(-t * dec); } };
const addTone = (a, amp, f0, f1, k, dec, o = {}) => { let p = 0; const st = (o.at || 0) * SR | 0; for (let i = st; i < a.length; i++) { const t = (i - st) / SR; let f = f1 + (f0 - f1) * Math.exp(-t * k); if (o.vib) f *= 1 + Math.sin(t * TAU * o.vib) * (o.vd || .05); if (o.fm) f += Math.sin(t * TAU * o.fm) * (o.fmd || 100); p += f / SR; const s = o.w === 'saw' ? (p % 1) * 2 - 1 : o.w === 'sq' ? (p % 1 < (o.pw || .5) ? 1 : -1) : o.w === 'tri' ? Math.abs((p % 1) * 4 - 2) - 1 : Math.sin(p * TAU); const at = o.atk ? Math.min(1, t / o.atk) : Math.min(1, t * 900); const rel = o.dur ? clamp01((o.dur - t) * 60) : 1; a[i] += s * amp * at * rel * Math.exp(-t * dec); } };
const metal = (a, amp, base, dec, o = {}) => { const m = o.m || [1, 1.483, 2.17, 2.76, 3.61, 4.93]; m.forEach((r, i) => addTone(a, amp / (1 + i * .55), base * r * rand(.985, 1.015), base * r, 1, dec * (1 + i * .45), { at: o.at })); };
const drive = (a, g) => { for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * g); };
const lowp = (a, f) => { const k = 1 - Math.exp(-TAU * f / SR); let y = 0, z = 0; for (let i = 0; i < a.length; i++) { y += (a[i] - y) * k; z += (y - z) * k; a[i] = z; } };
const click = (a, at, f, amp = 1) => { addNoise(a, amp, 260, 7000, { at, hp: 900 }); addTone(a, amp * .6, f, f * .8, 40, 130, { at }); };

const R = { // Rezepte: Name -> [Varianten, Funktion]
  pistole: [3, () => gen(.42, a => { addNoise(a, 2.6, 62, 9000, { lp1: 900 }); addTone(a, 1.5, 420, 70, 45, 26); addNoise(a, .55, 11, 1500); metal(a, .16, 1500, 40); drive(a, 2.2); })],
  schrot: [2, () => gen(.95, a => { addNoise(a, 4, 24, 7500, { lp1: 420, lk: 16 }); addTone(a, 2.4, 260, 42, 24, 12); addNoise(a, 1.1, 5, 700); addNoise(a, 1.2, 90, 9000, { at: .012 }); drive(a, 2.8); })],
  gewehr: [4, () => gen(.26, a => { addNoise(a, 2.4, 70, 7500, { lp1: 1100 }); addTone(a, 1.3, 330, 95, 60, 34); metal(a, .3, 880, 55); addNoise(a, .3, 16, 1300); drive(a, 2.4); })],
  rail: [2, () => gen(1.7, a => { addNoise(a, 2, 45, 11000); addTone(a, 1.6, 2600, 55, 16, 4.5, { w: 'saw' }); addTone(a, .9, 5200, 180, 11, 5, { fm: 90, fmd: 600 }); addTone(a, 1.7, 130, 34, 12, 5); metal(a, .24, 620, 3.4); drive(a, 1.9); })],
  raillade: [1, () => gen(.55, a => { addTone(a, .8, 180, 2100, 3.4, 0, { w: 'saw', atk: .3 }); addTone(a, .6, 90, 1050, 3.4, 0, { atk: .3 }); lowp(a, 2600); })],
  werfer: [2, () => gen(.6, a => { addTone(a, 2, 190, 55, 20, 9); addNoise(a, 1.4, 22, 1300); addNoise(a, .5, 60, 6000); metal(a, .2, 420, 18); drive(a, 1.7); })],
  explosion: [3, () => gen(2, a => { addNoise(a, 4, 5.5, 2600, { lp1: 180, lk: 5 }); addTone(a, 2.6, 110, 26, 7, 3.6); addNoise(a, 1.6, 40, 9000); for (let i = 0; i < 9; i++) addNoise(a, rand(.2, .7), 60, 4000, { at: rand(.1, .9) }); drive(a, 2.6); })],
  explklein: [2, () => gen(.9, a => { addNoise(a, 3, 11, 3500, { lp1: 260, lk: 10 }); addTone(a, 1.7, 170, 40, 14, 8); drive(a, 2.2); })],
  treffer: [4, () => gen(.22, a => { metal(a, .8, rand(700, 1050), 30); addNoise(a, .9, 90, 8000, { hp: 1200 }); })],
  krit: [2, () => gen(.34, a => { metal(a, .8, 1750, 17); addTone(a, .7, 2600, 2500, 1, 20); addNoise(a, .7, 100, 9000, { hp: 2000 }); })],
  schildtreffer: [3, () => gen(.36, a => { metal(a, 1, rand(230, 300), 15); addNoise(a, .7, 70, 3000); addTone(a, .3, 90, 70, 5, 14, { w: 'sq' }); })],
  kill: [3, () => gen(1, a => { metal(a, .8, rand(260, 380), 9); addNoise(a, 1.8, 14, 4200, { lp1: 500 }); addTone(a, .9, 700, 60, 9, 7, { w: 'saw' }); for (let i = 0; i < 6; i++) metal(a, .28, rand(600, 1800), 32, { at: rand(.06, .55) }); drive(a, 1.7); })],
  klirr: [4, () => gen(.2, a => { metal(a, .7, rand(900, 2100), 38); addNoise(a, .3, 120, 7000, { hp: 1500 }); })],
  wand: [4, () => gen(.16, a => { addNoise(a, 1, 60, 5000, { hp: 500 }); metal(a, .3, rand(1200, 2200), 48); })],
  nachladenA: [1, () => gen(.22, a => { click(a, 0, 900); click(a, .07, 500, .8); addNoise(a, .3, 26, 2200, { at: .06, atk: .02 }); })],
  nachladenB: [1, () => gen(.24, a => { click(a, 0, 420, 1.1); metal(a, .3, 760, 40); click(a, .09, 1100, .6); })],
  nachladenC: [1, () => gen(.28, a => { click(a, 0, 700); addNoise(a, .5, 30, 3600, { at: .02, atk: .03 }); click(a, .12, 1000, 1.2); })],
  pumpe: [1, () => gen(.38, a => { click(a, 0, 380, 1.2); addNoise(a, .5, 22, 2600, { atk: .03 }); click(a, .17, 520, 1.3); metal(a, .25, 520, 36, { at: .17 }); })],
  patrone: [2, () => gen(.16, a => { click(a, 0, 640, .9); click(a, .05, 980, .6); })],
  leer: [1, () => gen(.09, a => click(a, 0, 1300))],
  wechsel: [1, () => gen(.2, a => { addNoise(a, .7, 18, 2500, { atk: .04, hp: 300 }); click(a, .1, 700, .8); })],
  ads: [1, () => gen(.1, a => addNoise(a, .7, 40, 3000, { atk: .015, hp: 500 }))],
  schritt: [4, () => gen(.17, a => { addTone(a, .9, rand(95, 125), 52, 30, 34); addNoise(a, .55, 50, 1400); metal(a, .12, rand(320, 460), 42); })],
  dash: [2, () => gen(.42, a => { addNoise(a, 1.6, 8, 3400, { lp1: 500, lk: 9, atk: .03, hp: 180 }); addTone(a, .35, 420, 120, 9, 9, { w: 'saw' }); lowp(a, 4200); })],
  aua: [3, () => gen(.4, a => { addTone(a, 1.3, 210, 62, 16, 10); addNoise(a, 1.4, 26, 1800); metal(a, .25, 330, 22); drive(a, 2); })],
  schildweg: [1, () => gen(.8, a => { addTone(a, 1, 1400, 160, 6, 5, { w: 'saw' }); for (let i = 0; i < 9; i++) metal(a, .2, rand(1800, 4200), 28, { at: rand(0, .3) }); lowp(a, 5000); })],
  schildan: [1, () => gen(.8, a => { addTone(a, .7, 300, 940, 5, 3, { atk: .1 }); addTone(a, .4, 602, 1880, 5, 4, { atk: .1 }); })],
  herz: [1, () => gen(.5, a => { addTone(a, 1, 72, 40, 20, 16); addTone(a, .8, 66, 38, 20, 18, { at: .2 }); })],
  schrott: [3, () => gen(.26, a => { const b = rand(1500, 2100); metal(a, .5, b, 26); metal(a, .5, b * 1.5, 26, { at: .05 }); })],
  munition: [1, () => gen(.3, a => { click(a, 0, 520); click(a, .08, 760); metal(a, .3, 980, 26, { at: .08 }); })],
  heilung: [1, () => gen(.7, a => { [523, 659, 784, 1046].forEach((f, i) => addTone(a, .5, f, f, 1, 7, { at: i * .06 })); })],
  kauf: [1, () => gen(.9, a => { click(a, 0, 400, 1.3); metal(a, .5, 620, 14, { at: .04 }); [440, 554, 659, 880].forEach((f, i) => addTone(a, .4, f, f, 1, 6, { at: .12 + i * .07, w: 'tri' })); })],
  tick: [1, () => gen(.06, a => { addTone(a, 1, 1500, 900, 60, 90); addNoise(a, .3, 200, 6000); })],
  ok: [1, () => gen(.2, a => { addTone(a, .8, 620, 620, 1, 26, { w: 'tri' }); addTone(a, .8, 930, 930, 1, 22, { at: .05, w: 'tri' }); })],
  zurueck: [1, () => gen(.18, a => { addTone(a, .8, 620, 620, 1, 30, { w: 'tri' }); addTone(a, .8, 415, 415, 1, 24, { at: .05, w: 'tri' }); })],
  nein: [1, () => gen(.24, a => { addTone(a, .8, 170, 150, 5, 12, { w: 'sq', dur: .1 }); addTone(a, .8, 140, 130, 5, 12, { at: .11, w: 'sq' }); lowp(a, 1400); })],
  ziel: [1, () => gen(1, a => { [392, 587, 784].forEach((f, i) => { addTone(a, .5, f, f, 1, 4.5, { at: i * .09, w: 'tri' }); addTone(a, .2, f * 2, f * 2, 1, 7, { at: i * .09 }); }); })],
  geheim: [1, () => gen(1.4, a => { [660, 784, 988, 1318, 1568].forEach((f, i) => addTone(a, .4, f, f, 1, 4, { at: i * .1, vib: 6, vd: .004 })); })],
  speicher: [1, () => gen(.6, a => { addTone(a, .5, 440, 440, 1, 9, { w: 'tri' }); addTone(a, .5, 660, 660, 1, 7, { at: .1, w: 'tri' }); })],
  funk: [1, () => gen(.22, a => { addNoise(a, .7, 14, 3600, { hp: 900 }); addTone(a, .4, 1250, 1250, 1, 30); })],
  tuer: [1, () => gen(.75, a => { addNoise(a, .9, 4, 1500, { atk: .08, lp1: 500, hp: 120 }); addTone(a, .5, 75, 130, 4, 3, { w: 'saw', atk: .06 }); click(a, .52, 220, 1.6); lowp(a, 2600); })],
  riegel: [1, () => gen(.6, a => { click(a, 0, 180, 1.6); metal(a, .6, 240, 14); click(a, .2, 260, 1.4); drive(a, 1.5); })],
  schalter: [1, () => gen(.9, a => { click(a, 0, 260, 1.4); addTone(a, .7, 60, 220, 3, 2, { w: 'saw', at: .1, atk: .2 }); addTone(a, .4, 880, 880, 1, 9, { at: .3 }); lowp(a, 3000); })],
  alarm: [1, () => gen(1.1, a => { addTone(a, .8, 520, 760, 3, .5, { w: 'sq', dur: .5 }); addTone(a, .8, 520, 760, 3, .5, { w: 'sq', at: .55, dur: .5 }); lowp(a, 1900); })],
  dampf: [1, () => gen(1.1, a => addNoise(a, 1, 1.8, 6500, { hp: 1200, atk: .05 }))],
  blitz: [2, () => gen(.5, a => { for (let i = 0; i < 16; i++) addNoise(a, rand(.4, 1), 120, 9000, { at: rand(0, .35), hp: 700 }); addTone(a, .4, 100, 100, 1, 3, { w: 'sq' }); })],
  granatpin: [1, () => gen(.2, a => { metal(a, .5, 2300, 24); click(a, .06, 900); })],
  granathop: [2, () => gen(.16, a => { metal(a, .8, rand(480, 620), 36); addNoise(a, .5, 80, 3000); })],
  // Gegner
  g_schrapper: [2, () => gen(.5, a => { addTone(a, .8, 140, 330, 9, 3, { w: 'saw', fm: 46, fmd: 90 }); addNoise(a, .3, 8, 3800, { hp: 600 }); lowp(a, 3000); })],
  saege: [2, () => gen(.45, a => { addTone(a, .9, 520, 760, 8, 4, { w: 'saw', fm: 120, fmd: 160 }); addNoise(a, .8, 9, 7000, { hp: 1500 }); drive(a, 1.6); })],
  g_nieter: [2, () => gen(.35, a => { addTone(a, .7, 380, 300, 4, 5, { w: 'sq', pw: .3, dur: .1 }); addTone(a, .7, 560, 520, 4, 5, { w: 'sq', pw: .3, at: .13, dur: .14 }); lowp(a, 2400); })],
  niete: [3, () => gen(.3, a => { addTone(a, 1.1, 900, 170, 28, 15, { w: 'saw' }); addNoise(a, 1.1, 48, 5000); metal(a, .25, 640, 28); lowp(a, 4600); })],
  g_surrer: [2, () => gen(.4, a => { addTone(a, .7, 900, 1500, 9, 5, { vib: 28, vd: .12 }); })],
  puls: [3, () => gen(.26, a => { addTone(a, 1, 1900, 380, 20, 14); addTone(a, .5, 2850, 600, 20, 18, { w: 'sq' }); lowp(a, 5000); })],
  g_bollwerk: [2, () => gen(.6, a => { addTone(a, 1, 95, 78, 4, 4, { w: 'saw', fm: 21, fmd: 26 }); metal(a, .4, 190, 10); lowp(a, 1500); })],
  stoss: [2, () => gen(.5, a => { addTone(a, 1.6, 150, 44, 16, 9); metal(a, .7, 180, 11); addNoise(a, 1, 26, 2200); drive(a, 1.8); })],
  g_zuender: [1, () => gen(.3, a => { addTone(a, .7, 1000, 1700, 6, 4, { w: 'sq', pw: .25 }); lowp(a, 3600); })],
  piep: [1, () => gen(.09, a => { addTone(a, 1, 1750, 1750, 1, 14, { w: 'sq', pw: .35 }); lowp(a, 5200); })],
  g_koloss: [1, () => gen(1.2, a => { addTone(a, 1.2, 70, 46, 2, 1.8, { w: 'saw', fm: 13, fmd: 14 }); addTone(a, .6, 141, 92, 2, 2, { w: 'saw' }); metal(a, .3, 120, 5); lowp(a, 900); drive(a, 1.8); })],
  stampf: [3, () => gen(.45, a => { addTone(a, 1.6, 85, 34, 16, 11); addNoise(a, .7, 22, 600); metal(a, .18, 210, 18); })],
  moerser: [2, () => gen(.7, a => { addTone(a, 1.8, 140, 40, 13, 7); addNoise(a, 1.2, 16, 900); drive(a, 1.7); })],
  anlauf: [1, () => gen(.9, a => { addTone(a, .8, 110, 420, 2.4, 0, { w: 'saw', atk: .5, vib: 17, vd: .04 }); lowp(a, 1600); })],
  boss1: [1, () => gen(2.4, a => { addTone(a, 1.2, 58, 38, 1, .9, { w: 'saw', fm: 9, fmd: 11, atk: .15 }); addTone(a, .9, 117, 70, 1, 1, { w: 'saw', vib: 5, vd: .06, atk: .15 }); addNoise(a, .5, 1.6, 900, { atk: .2 }); metal(a, .3, 150, 3); drive(a, 2); lowp(a, 1500); })],
  boss2: [1, () => gen(2.8, a => { for (const f of [110, 131, 165, 220]) addTone(a, .5, f * 1.03, f, 1, .8, { w: 'saw', vib: 4.5, vd: .02, atk: .3 }); addTone(a, .6, 55, 52, 1, .6, { atk: .1 }); addTone(a, .3, 1760, 440, .8, 1.2, { fm: 60, fmd: 200, atk: .3 }); drive(a, 1.6); lowp(a, 2600); })],
  strahl: [1, () => gen(1.6, a => { addTone(a, .8, 220, 216, 1, .3, { w: 'saw', fm: 55, fmd: 60, atk: .08 }); addTone(a, .5, 1320, 1290, 1, .4, { fm: 33, fmd: 120, atk: .08 }); addNoise(a, .3, .6, 5000, { hp: 1400 }); lowp(a, 4200); })],
  // Musik-Instrumente
  m_kick: [1, () => gen(.4, a => { addTone(a, 1.6, 170, 44, 32, 11); addNoise(a, .5, 160, 4000); drive(a, 1.6); })],
  m_snare: [1, () => gen(.35, a => { addNoise(a, 1.5, 20, 7000, { hp: 700 }); addTone(a, .8, 240, 170, 20, 22); drive(a, 1.4); })],
  m_hat: [1, () => gen(.09, a => addNoise(a, 1, 60, 14000, { hp: 6000 }))],
  m_metal: [1, () => gen(.6, a => { metal(a, .8, 310, 10); addNoise(a, .4, 60, 4000); })],
  m_tom: [1, () => gen(.5, a => { addTone(a, 1.4, 130, 62, 12, 9); addNoise(a, .3, 40, 1500); })],
  m_bass: [1, () => gen(.55, a => { addTone(a, .9, 55, 55, 1, 4, { w: 'saw' }); addTone(a, .7, 55.3, 55.3, 1, 4, { w: 'sq' }); let y = 0, z = 0; for (let i = 0; i < a.length; i++) { const f = 180 + 1500 * Math.exp(-i / SR * 13), k = 1 - Math.exp(-TAU * f / SR); y += (a[i] - y) * k; z += (y - z) * k; a[i] = z; } drive(a, 2.4); })],
  m_pad: [1, () => gen(6.5, a => { for (const d of [.994, 1, 1.006, 2.003]) { let p = Math.random(); const f = 220 * d; for (let i = 0; i < a.length; i++) { p += f / SR; a[i] += ((p % 1) * 2 - 1) * (d > 2 ? .3 : 1); } } let y = 0, z = 0; const n = a.length; for (let i = 0; i < n; i++) { const t = i / n, f = 350 + 700 * Math.sin(t * Math.PI), k = 1 - Math.exp(-TAU * f / SR); y += (a[i] - y) * k; z += (y - z) * k; a[i] = z * Math.min(1, t * 4) * Math.min(1, (1 - t) * 3.2); } })],
  m_pluck: [1, () => gen(1, a => { addTone(a, .8, 440, 440, 1, 5, { w: 'tri' }); addTone(a, .35, 881, 881, 1, 9); addTone(a, .2, 1322, 1320, 1, 14, { w: 'sq' }); })],
  m_arp: [1, () => gen(.35, a => { addTone(a, .7, 440, 440, 1, 11, { w: 'saw' }); addTone(a, .6, 443, 443, 1, 12, { w: 'sq', pw: .3 }); lowp(a, 2600); })],
  m_lead: [1, () => gen(1.3, a => { addTone(a, .7, 440, 440, 1, 1.4, { w: 'saw', vib: 5.2, vd: .008, atk: .02 }); addTone(a, .5, 442.4, 442.4, 1, 1.5, { w: 'saw', atk: .02 }); addTone(a, .4, 220, 220, 1, 1.6, { w: 'sq', atk: .02 }); lowp(a, 2400); drive(a, 1.5); })],
  m_drone: [1, () => gen(8, a => { const n = a.length; for (const [f, g] of [[55, 1], [55.4, .8], [110.3, .35], [82.5, .3]]) { for (let i = 0; i < n; i++) { const t = i / SR; a[i] += Math.sin(t * f * TAU + Math.sin(t * .7) * 1.5) * g; } } let y = 0; for (let i = 0; i < n; i++) { y += (nz() - y) * .03; a[i] = (a[i] + y * 1.4) * Math.min(1, i / n * 5) * Math.min(1, (1 - i / n) * 5); } })]
};
// Sprachlaute für den Funk
for (const [who, f0, sh] of [['ilka', 205, 1], ['vesta', 118, .9], ['halden', 140, 1]]) R['v_' + who] = [6, i => gen(.11, a => {
  const V = [[700, 1200], [400, 2000], [320, 2300], [500, 900], [350, 800], [600, 1700]][i], f = f0 * rand(.9, 1.15); let p = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0; const bp = (x, F, s) => { const w = TAU * F * sh / SR, q = .97; const y = x + 2 * q * Math.cos(w) * s[0] - q * q * s[1]; s[1] = s[0]; s[0] = y; return y; }; const s1 = [b1, b2], s2 = [c1, c2];
  for (let k = 0; k < a.length; k++) { const t = k / a.length; p += f * (1 + .06 * Math.sin(t * 3)) / SR; const x = (p % 1) * 2 - 1; let v = bp(x, V[0], s1) + bp(x, V[1], s2) * .6; if (who === 'vesta') v *= 1 + .7 * Math.sin(k / SR * TAU * 58); a[k] = v * Math.sin(Math.PI * t) ** .6; } if (who !== 'vesta') { let h = 0; for (let k = 0; k < a.length; k++) { h += (a[k] - h) * .06; a[k] -= h; } drive(a, .06); }
})];
export const soundNames = Object.keys(R);

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18; master = ctx.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); musBus = ctx.createGain(); uiBus = ctx.createGain(); audio.lp = ctx.createBiquadFilter(); audio.lp.type = 'lowpass'; audio.lp.frequency.value = 18000; sfxBus.connect(audio.lp); musBus.connect(audio.lp); audio.lp.connect(master); uiBus.connect(master);
    rev = ctx.createConvolver(); const n = ctx.sampleRate * 1.7 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (nz() - y) * (.55 - .42 * t); d[i] = y * Math.pow(1 - t, 2.6) * (i < 300 ? i / 300 : 1); } } rev.buffer = ir; revGain = ctx.createGain(); revGain.gain.value = .55; rev.connect(revGain); revGain.connect(audio.lp);
    volumes(); toBuffers(); audio.ctx = ctx;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
const raw = {};
// Vorab rechnen (während des Ladebalkens), Umwandlung sobald der Ton erlaubt ist
export async function prepare(onp) { let i = 0, t0 = performance.now(); for (const k of soundNames) { const [n, f] = R[k]; raw[k] = Array.from({ length: n }, (_, j) => f(j)); i++; if (performance.now() - t0 > 24) { onp?.(i / soundNames.length); await new Promise(r => setTimeout(r)); t0 = performance.now(); } } audio.ready = true; toBuffers(); }
function toBuffers() { if (!ctx || !audio.ready) return; for (const k in raw) { if (buf[k]) continue; buf[k] = raw[k].map(a => { const b = ctx.createBuffer(1, a.length, SR); b.getChannelData(0).set(a); return b; }); delete raw[k]; } }
export function volumes() { if (!ctx) return; const t = ctx.currentTime; sfxBus.gain.setTargetAtTime(audio.sfx, t, .03); uiBus.gain.setTargetAtTime(audio.sfx * .8, t, .03); musBus.gain.setTargetAtTime(audio.music * .75, t, .05); }
export function suspend() { ctx?.suspend().catch(() => {}); }
export function resume() { ctx?.resume().catch(() => {}); }
export function muffle(v) { if (!ctx || audio.muffled === v) return; audio.muffled = v; audio.lp.frequency.setTargetAtTime(v ? 520 : 18000, ctx.currentTime, .08); }
let voices = 0; const last = {};
// v Lautstärke, r Tonhöhe, pos [x,y,z], send Hall
export function play(name, v = 1, r = 1, pos = null, send = .12, bus = null) {
  if (!ctx || ctx.state !== 'running' || !buf[name]) return null; const now = ctx.currentTime; if (voices > 34 && v < .8) return null; if (last[name] && now - last[name] < .018) return null; last[name] = now;
  let g = v, pan = 0, lp = 0; if (pos) { const dx = pos[0] - audio.lx, dz = pos[2] - audio.lz, d = Math.hypot(dx, dz, pos[1] - audio.ly); g *= 1 / (1 + d * d * .012); if (g < .012) return null; const c = Math.cos(audio.lyaw), s = Math.sin(audio.lyaw); pan = d > .5 ? clamp((dx * c - dz * s) / d, -1, 1) * .75 : 0; lp = d; }
  const b = buf[name], src = ctx.createBufferSource(); src.buffer = b[(Math.random() * b.length) | 0]; src.playbackRate.value = r; const G = ctx.createGain(); G.gain.value = g; let node = src;
  if (lp > 9) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = clamp(12000 - lp * 330, 1200, 12000); node.connect(f); node = f; } node.connect(G); let out = G; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; G.connect(p); out = p; } out.connect(bus || sfxBus); if (send) { const s = ctx.createGain(); s.gain.value = send * (1 + lp * .05); out.connect(s); s.connect(rev); }
  voices++; src.onended = () => { voices--; G.disconnect(); }; src.start(); return { src, G };
}
export const ui = (n, v = .5, r = 1) => play(n, v, r, null, .05, uiBus);
export const voice = who => play('v_' + who, .34, rand(.92, 1.1), null, .05, uiBus);

/* ---------- Musik ---------- */
const st = n => Math.pow(2, n / 12);
const SONGS = {
  menu: { bpm: 76, root: 2, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], pl: [0, -1, 7, -1, 12, -1, 10, 7, -1, 3, -1, 7, -1, -1, 5, -1], k: 'x.......x.......', s: '........x.......', h: '..x...x...x...x.', b: 'x.....x...x.....', a: '................' },
  dock: { bpm: 104, root: 0, prog: [[0, 3, 7], [0, 3, 8], [-4, 0, 3], [-2, 2, 5]], pl: [0, -1, -1, 7, -1, -1, 3, -1, -1, 10, -1, -1, 7, -1, 5, -1], k: 'x..x..x.x..x..x.', s: '....x.......x..x', h: 'x.xxx.xxx.xxx.xx', b: 'x.xx..x.x.xx..x.', a: 'x..x..x.x..x.x..', m: '..x.......x..x..' },
  bio: { bpm: 96, root: 5, prog: [[0, 3, 7, 10], [-2, 2, 5, 9], [-5, -2, 2, 5], [-4, 0, 3, 7]], pl: [12, -1, 7, 10, -1, 14, -1, 7, 12, -1, 15, -1, 14, 10, -1, -1], k: 'x.....x..x..x...', s: '....x..x....x...', h: '.xx..xx..xx..xx.', b: 'x..x..x...x.x...', a: 'x.x.xx.x.x.xx.x.', m: '...x.....x....x.' },
  core: { bpm: 122, root: -2, prog: [[0, 3, 7], [1, 5, 8], [0, 3, 6], [-4, 0, 3]], pl: [0, -1, 1, -1, -1, 6, -1, -1, 0, -1, 3, -1, 1, -1, -1, -1], k: 'x...x...x...x..x', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx', b: 'x.xxx.xxx.xxx.xx', a: 'xx.xx.xx.xx.xx.x', m: 'x..x..x..x..x.x.' },
  boss1: { bpm: 132, root: 3, prog: [[0, 3, 7], [1, 5, 8], [-2, 1, 5], [0, 3, 7]], pl: [0, 3, -1, 7, -1, 8, -1, 7, 0, 3, -1, 7, 10, -1, 8, -1], k: 'x.x...x.x.x...x.', s: '....x.......x.x.', h: 'xxxxxxxxxxxxxxxx', b: 'x.xxx.xxx.xxx.xx', a: 'x.xx.xx.x.xx.xxx', m: '..x..x....x..x..', lead: [0, -1, -1, 3, -1, -1, 1, -1, 0, -1, -1, -1, -5, -1, -1, -1, 0, -1, -1, 3, -1, -1, 7, -1, 8, -1, 7, -1, 3, -1, -1, -1] },
  boss2: { bpm: 144, root: 0, prog: [[0, 3, 7], [-4, 0, 3], [1, 5, 8], [-1, 2, 6]], pl: [12, -1, 7, 3, 12, -1, 8, 3, 12, -1, 7, 3, 13, -1, 8, 5], k: 'x..x..x.x..x..x.', s: '....x..x....x...', h: 'x.xxx.xxx.xxx.xx', b: 'xxxxxxxxxxxxxxxx', a: 'xxxxxxxxxxxxxxxx', m: 'x.....x.....x...', lead: [12, -1, -1, -1, 10, -1, 8, -1, 7, -1, -1, -1, -1, -1, 8, -1, 7, -1, -1, -1, 3, -1, 5, -1, 6, -1, -1, -1, 7, -1, -1, -1] },
  ende: { bpm: 84, root: 5, prog: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [-5, -1, 2]], pl: [0, 4, 7, 12, -1, 7, 4, -1, 14, 12, -1, 7, -1, 4, 7, -1], k: 'x.......x.......', s: '........x.......', h: '..x...x...x...x.', b: 'x.....x...x...x.', a: '................' }
};
export const music = {
  name: null, want: 0, inten: 0, step: 0, next: 0, layers: null,
  start(name) { if (this.name === name) return; this.name = name; this.step = 0; this.next = 0; if (ctx) this.setup(); },
  stop() { this.name = null; },
  setup() { if (this.layers) for (const l of this.layers) { l.gain.setTargetAtTime(0, ctx.currentTime, .4); const q = l; setTimeout(() => q.disconnect(), 3000); } this.layers = [0, 1, 2, 3].map(i => { const g = ctx.createGain(); g.gain.value = i ? 0 : .0001; g.connect(musBus); return g; }); this.rs = ctx.createGain(); this.rs.gain.value = .4; this.rs.connect(rev); this.layers[0].connect(this.rs); this.inten = 0; },
  note(n, layer, t, v, r = 1) { const b = buf[n]; if (!b) return; const s = ctx.createBufferSource(); s.buffer = b[0]; s.playbackRate.value = r; const g = ctx.createGain(); g.gain.value = v; s.connect(g); g.connect(this.layers[layer]); s.start(t); s.onended = () => g.disconnect(); },
  // Intensität 0 ruhig, 1 Spannung, 2 Kampf, 3 Boss
  update(dt) {
    if (!ctx || ctx.state !== 'running' || !audio.ready) return; if (!this.name) { if (this.layers) for (const l of this.layers) l.gain.setTargetAtTime(0, ctx.currentTime, .5); return; } if (!this.layers) this.setup();
    this.inten += (this.want - this.inten) * (1 - Math.exp(-dt * (this.want > this.inten ? 2.2 : .45))); const I = this.inten, t = ctx.currentTime; const G = [1 - .3 * clamp01(I - 1), clamp01(I * 1.1), clamp01(I - 1), clamp01(I - 2)]; this.layers.forEach((l, i) => l.gain.setTargetAtTime(G[i], t, .12));
    const S = SONGS[this.name], sd = 60 / S.bpm / 4; if (!this.next || this.next < t - .3) this.next = t + .06;
    while (this.next < t + .22) { this.play16(S, this.step, this.next, sd); this.step++; this.next += sd; }
  },
  play16(S, s, t, sd) {
    const i = s & 15, bar = (s >> 4), ch = S.prog[(bar >> 1) % S.prog.length], R0 = st(S.root), hum = () => rand(.85, 1);
    if (s % 32 === 0) { for (const n of ch) this.note('m_pad', 0, t, .17, R0 * st(n)); this.note('m_drone', 0, t, .34, R0 * st(ch[0])); }
    const p = S.pl[i]; if (p >= 0 && (bar % 4 !== 3 || i < 8)) { const n = ch[0] + p; const v = .13 * hum(); this.note('m_pluck', 0, t, v, R0 * st(n)); if ((bar & 1) && i % 4 === 0) this.note('m_pluck', 0, t + sd * 3, v * .5, R0 * st(n + 12)); }
    if (S.h[i] === 'x') this.note('m_hat', 1, t, (i % 4 === 2 ? .22 : .11) * hum(), rand(.96, 1.05)); if (S.b[i] === 'x') this.note('m_bass', 1, t, .42 * hum(), R0 * st(ch[0]) * (i % 8 === 6 ? 2 : 1)); if (S.m && S.m[i] === 'x') this.note('m_metal', 1, t, .1, rand(.9, 1.1));
    const fill = bar % 8 === 7 && i >= 12; if (S.k[i] === 'x') this.note('m_kick', 2, t, .75); if (S.s[i] === 'x' || fill) this.note('m_snare', 2, t, fill ? .3 + (i - 12) * .06 : .42); if (S.a[i] === 'x') this.note('m_arp', 2, t, .13 * hum(), R0 * st(ch[(s + bar) % ch.length] + (i % 3 === 0 ? 12 : 0))); if (bar % 4 === 3 && i % 6 === 4) this.note('m_tom', 2, t, .4, rand(.8, 1.2));
    if (S.lead) { const l = S.lead[s % 32]; if (l !== -1 && l !== undefined) this.note('m_lead', 3, t, .2, R0 * st(l + ch[0] * .0)); }
  }
};
