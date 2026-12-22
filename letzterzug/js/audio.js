// Sämtliche Geräusche werden live erzeugt (Web Audio). Räumlich über Panner, Hall über eine berechnete Impulsantwort.
import { sight } from './map.js';
import { clamp, rng } from './util.js';
let C = null, master, dry, wet, nz, nzL, L = {}, vol = .8, occl = () => 1; const now = () => C.currentTime;
export const ready = () => !!C && C.state === 'running';
export function init(v) {
  vol = v; if (C) { C.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; C = new X(); C.resume();
  master = C.createGain(); master.gain.value = vol; const cp = C.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.attack.value = .004; cp.release.value = .2; master.connect(cp).connect(C.destination);
  dry = C.createGain(); dry.connect(master); wet = C.createGain(); wet.gain.value = .5; const cv = C.createConvolver(), n = C.sampleRate * 2.6 | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .55 - .5 * t; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.pow(1 - t, 3.2) * (i < 900 ? i / 900 : 1); } } cv.buffer = b; wet.connect(cv).connect(master);
  const N = C.sampleRate * 3; nz = C.createBuffer(1, N, C.sampleRate); nzL = C.createBuffer(1, N, C.sampleRate); const a = nz.getChannelData(0), q = nzL.getChannelData(0); let l = 0; for (let i = 0; i < N; i++) { a[i] = Math.random() * 2 - 1; l = (l + .02 * a[i]) / 1.02; q[i] = l * 3.5; }
  beds();
}
export const setVol = v => { vol = v; if (C) master.gain.setTargetAtTime(v, now(), .05); };
export const suspend = on => { if (C) on ? C.suspend() : C.resume(); };
const G = (v = 0, to = dry) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
const Fl = (t, f, q, to) => { const b = C.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
function noise(to, t, dur, low, rate = 1) { const s = C.createBufferSource(); s.buffer = low ? nzL : nz; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(t, Math.random() * 2.5); if (dur) s.stop(t + dur); return s; }
function osc(to, type, f, t, dur) { const o = C.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); if (dur) o.stop(t + dur); return o; }
function env(to, t, a, pk, d, end = .0001) { const g = G(0, to); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); return g; }
let lx = 0, ly = 0, lz = 0;
function place(x, y, z, v = 1, rev = .5, ref = 2.4) { // Ausgang mit Richtung, Dämpfung durch Wände und Hallanteil
  const p = C.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.15; p.maxDistance = 90; const s = (a, k) => p[a] ? p[a].value = k : 0; if (p.positionX) { s('positionX', x); s('positionY', y); s('positionZ', z); } else p.setPosition(x, y, z);
  const cl = sight(lx, lz, x, z), g = C.createGain(); g.gain.value = v * (cl ? 1 : .62); const f = Fl('lowpass', cl ? 14000 : 900, .3, g); g.connect(p); p.connect(dry); const r = G(rev * (cl ? .7 : 1), wet); p.connect(r); setTimeout(() => { p.disconnect(); r.disconnect(); }, 9000); return f;
}
const flat = (v = 1, rev = .35) => { const g = G(v); const r = G(rev, wet); g.connect(r); return g; };
export function listen(x, y, z, yaw, pitch) { lx = x; ly = y; lz = z; if (!C) return; const l = C.listener, fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch); if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(x, y, z); l.setOrientation(fx, fy, fz, 0, 1, 0); } }
function beds() {
  const t = now(); L.drone = G(.0); const f = Fl('lowpass', 150, 2, L.drone); for (const q of [38.9, 41.2, 58.3]) osc(f, 'sawtooth', q, t); const lf = C.createOscillator(), lg = C.createGain(); lf.frequency.value = .06; lg.gain.value = 60; lf.connect(lg).connect(f.frequency); lf.start();
  L.air = G(0); const af = Fl('bandpass', 210, .8, L.air); noise(af, t, 0, true); const w = C.createOscillator(), wg = C.createGain(); w.frequency.value = .11; wg.gain.value = 90; w.connect(wg).connect(af.frequency); w.start();
  L.tense = G(0); L.tense.connect(G(.8, wet)); const tf = Fl('lowpass', 1700, 1, L.tense); for (const q of [311, 329.4, 348.6, 622.5, 661]) { const o = osc(tf, 'sawtooth', q, t); const v = C.createOscillator(), vg = C.createGain(); v.frequency.value = 4 + Math.random() * 3; vg.gain.value = 3.5; v.connect(vg).connect(o.frequency); v.start(); }
  L.chase = G(0); const cf = Fl('lowpass', 900, 3, L.chase); for (const q of [55, 58.4, 82.6]) osc(cf, 'sawtooth', q, t); const tr = C.createGain(); tr.gain.value = 1; const sq = C.createOscillator(), sg = C.createGain(); sq.type = 'sawtooth'; sq.frequency.value = 5.2; sg.gain.value = 500; sq.connect(sg).connect(cf.frequency); sq.start();
  L.hum = G(0); osc(L.hum, 'sawtooth', 100, t); osc(G(.3, L.hum), 'square', 200, t); L.train = G(0); L.train.connect(G(.5, wet)); const tl = Fl('lowpass', 260, 1, L.train); noise(tl, t, 0, true, .8); const tg = Fl('bandpass', 720, 5, L.train); noise(G(.25, tg), t, 0, false, .6); L.trainF = tg.frequency;
}
const ramp = (g, v, k = .4) => g && g.gain.setTargetAtTime(v, now(), k);
let beat = 0, pulse = 0;
export function mood({ on, tense, chase, zone, train = 0, trainV = 0 }, dt) {
  if (!ready()) return; ramp(L.drone, on ? .075 + tense * .05 : 0, 1); ramp(L.air, on ? (zone === 'tunnel' || zone === 'cross' ? .8 : zone === 'track' || zone === 'hall' ? .42 : .16) : 0, 1.2); ramp(L.tense, tense * tense * .021, .7); ramp(L.chase, chase * .11, chase ? .15 : 1.2); ramp(L.train, train * .85, .3); if (L.trainF) L.trainF.setTargetAtTime(300 + trainV * 60, now(), .2);
  const r = zone === 'hall' || zone === 'track' || zone === 'tunnel' || zone === 'mezz' ? .75 : .32; wet.gain.setTargetAtTime(r, now(), .5);
  const s = Math.max(tense, chase); if (s > .12) { beat -= dt; if (beat <= 0) { beat = 1.02 - s * .56; const t = now(); for (const [o, v] of [[0, 1], [.16, .7]]) { const g = env(dry, t + o, .01, .5 * v * (.35 + s * .65), .17); const q = osc(g, 'sine', 62, t + o, .3); q.frequency.exponentialRampToValueAtTime(34, t + o + .18); } } }
  if (chase > .5) { pulse -= dt; if (pulse <= 0) { pulse = .36; const t = now(), g = env(dry, t, .005, .28, .24), q = osc(g, 'triangle', 92, t, .3); q.frequency.exponentialRampToValueAtTime(40, t + .2); } }
}
export function step(surf, v) { if (!ready()) return; const t = now(), o = flat(v * .42, .3), S = { stone: [1900, .05, .5], lino: [900, .06, .5], gravel: [3000, .14, .9], wet: [2400, .15, .8], metal: [1300, .09, .7] }[surf] || [1500, .06, .5]; const g = env(o, t, .003, S[2], S[1]); noise(Fl('bandpass', S[0] * (.85 + Math.random() * .3), .8, g), t, .3); const h = env(o, t, .003, .7, .07); const q = osc(h, 'sine', 95, t, .12); q.frequency.exponentialRampToValueAtTime(45, t + .08); if (surf === 'gravel') for (let i = 0; i < 4; i++) { const k = t + .02 + Math.random() * .12; noise(Fl('bandpass', 2500 + Math.random() * 3000, 5, env(o, k, .001, .5, .02)), k, .05); } if (surf === 'metal') osc(env(o, t, .002, .12, .3), 'sine', 410 + Math.random() * 60, t, .4); if (surf === 'wet') plop(o, t + .03, .4); }
function plop(o, t, v) { const g = env(o, t, .004, v, .09), q = osc(g, 'sine', 420 + Math.random() * 300, t, .14); q.frequency.exponentialRampToValueAtTime(1200 + Math.random() * 500, t + .07); }
function voice(o, t, dur, f0, f1, amp, rough) { const g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + dur * .15); g.gain.linearRampToValueAtTime(amp * .8, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); const sh = C.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 5); sh.curve = c; sh.connect(g); for (const [f, q] of [[520, 6], [1150, 7], [2700, 6]]) { const b = Fl('bandpass', f, q, sh); for (const d of [1, 1.503, .498]) { const s = osc(b, 'sawtooth', f0 * d, t, dur + .05); s.frequency.linearRampToValueAtTime(f1 * d, t + dur); const m = C.createOscillator(), mg = C.createGain(); m.type = 'square'; m.frequency.value = rough + Math.random() * 9; mg.gain.value = f0 * .3; m.connect(mg).connect(s.frequency); m.start(t); m.stop(t + dur + .1); } } noise(Fl('bandpass', 1900, .8, G(amp * .7, g)), t, dur); }
export function monster(k, x, y, z, v = 1) {
  if (!ready()) return; const t = now();
  if (k === 'step') { const o = place(x, y, z, 2.3 * v, .8, 3); const g = env(o, t, .006, .9, .16); noise(Fl('lowpass', 500, 1, g), t, .3); noise(Fl('bandpass', 2100, 1.2, env(o, t + .03, .02, .35, .16)), t, .4); plop(o, t + .06, .28); if (Math.random() < .5) plop(o, t + .19, .16); }
  if (k === 'breath') { const o = place(x, y, z, 1.7, .6, 3); for (const [d, l, f] of [[0, 1, 700], [1.15, 1.3, 430]]) { const g = G(0, o); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.7, t + d + l * .5); g.gain.linearRampToValueAtTime(0, t + d + l); noise(Fl('bandpass', f, 2.2, g), t + d, l); const w = G(.5, g); const m = osc(w.gain, 'sine', 17, t + d, l); } }
  if (k === 'pant') { const o = place(x, y, z, 2.2, .6, 3); voice(o, t, .5, 74, 58, .16, 30); noise(Fl('bandpass', 850, 1.6, env(o, t + .5, .2, .7, .25)), t + .5, .6); }
  if (k === 'growl') voice(place(x, y, z, 2.4, 1, 4), t, 1.7, 62, 47, .22, 21);
  if (k === 'scream') { const o = place(x, y, z, 3.2, 1.2, 6); voice(o, t, 1.5, 230, 390, .3, 47); voice(o, t + .1, 1.7, 96, 71, .28, 33); }
}
export function at(k, x, y, z, v = 1) {
  if (!ready()) return; const t = now(), P = (g = 1, r = .6, ref = 2.4) => place(x, y, z, v * g, r, ref);
  const thud = (o, d, f, amp, len = .18) => { const g = env(o, t + d, .003, amp, len), q = osc(g, 'sine', f, t + d, len + .1); q.frequency.exponentialRampToValueAtTime(f * .5, t + d + len); noise(Fl('lowpass', f * 9, .7, env(o, t + d, .002, amp * .8, len * .4)), t + d, len); };
  if (k === 'knock') { const o = P(2.6, 1.3, 5); [0, .62, 1.24].forEach(d => { thud(o, d, 128, 1.1, .2); osc(env(o, t + d, .002, .16, .5), 'sine', 311, t + d, .7); }); }
  if (k === 'door') { const o = P(1, .7), g = env(o, t, .15, .11, 1), q = osc(Fl('bandpass', 900, 5, g), 'sawtooth', 70 + Math.random() * 25, t, 1.3); for (let i = 0; i < 9; i++) q.frequency.linearRampToValueAtTime(60 + Math.random() * 75, t + i * .13); thud(o, 0, 180, .4, .06); }
  if (k === 'slam') { const o = P(3, 1.4, 6); thud(o, 0, 85, 1.5, .35); osc(env(o, t, .002, .25, .8), 'triangle', 233, t, 1); noise(Fl('bandpass', 1500, 1, env(o, t, .002, .8, .15)), t, .3); }
  if (k === 'shut') { const o = P(1.2, .8); thud(o, 0, 110, .8, .16); }
  if (k === 'locker') { const o = P(.8, .5); for (const d of [0, .07]) { thud(o, d, 210, .5, .07); for (const f of [523, 811, 1290]) osc(env(o, t + d, .002, .07, .22), 'sine', f * (1 + Math.random() * .03), t + d, .3); } }
  if (k === 'rattle') { const o = P(2, .7); for (let i = 0; i < 9; i++) { const d = i * .085 + Math.random() * .03; noise(Fl('bandpass', 1700 + Math.random() * 900, 3, env(o, t + d, .002, .8, .05)), t + d, .1); osc(env(o, t + d, .002, .12, .1), 'sine', 640 + Math.random() * 500, t + d, .2); } }
  if (k === 'drip') { const o = P(.5, 1.4); plop(o, t, .5); }
  if (k === 'spark') { const o = P(1.1, .6); for (let i = 0; i < 6; i++) { const d = Math.random() * .3; noise(Fl('highpass', 2600, 1, env(o, t + d, .001, .5, .03)), t + d, .05); } osc(env(o, t, .002, .16, .3), 'sawtooth', 100, t, .35); }
  if (k === 'hit') { const o = P(3, 1, 5); thud(o, 0, 95, 1.6, .25); noise(Fl('bandpass', 3000, .7, env(o, t, .001, .8, .1)), t, .2); osc(env(o, t, .002, .2, .9), 'sine', 176, t, 1); }
  if (k === 'drag') { const o = P(1, .8), g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .15); g.gain.linearRampToValueAtTime(0, t + 1.1); noise(Fl('bandpass', 420, 2.5, g), t, 1.2, false, .5); }
  if (k === 'ring') { const o = P(1.6, .7, 3); for (const d of [0, 1.6, 3.2]) for (const f of [1180, 1420]) { const g = G(0, o); g.gain.setValueAtTime(.1, t + d); g.gain.setValueAtTime(0, t + d + .9); const m = G(0, g); m.gain.value = .5; osc(m.gain, 'square', 21, t + d, .9); osc(m, 'triangle', f, t + d, .9); } }
  if (k === 'gate') { const o = P(2.4, 1, 6); const g = G(0, o); g.gain.setValueAtTime(.0, t); g.gain.linearRampToValueAtTime(.5, t + .2); g.gain.setValueAtTime(.5, t + 2.4); g.gain.linearRampToValueAtTime(0, t + 2.8); osc(Fl('lowpass', 700, 2, g), 'sawtooth', 57, t, 3); noise(Fl('bandpass', 1300, 2, G(.5, g)), t, 3); for (let i = 0; i < 16; i++) thud(o, i * .16, 170, .3, .05); }
  if (k === 'bulk') { const o = P(5, 1.6, 12), g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + 1); g.gain.linearRampToValueAtTime(0, t + 5); osc(Fl('lowpass', 330, 5, g), 'sawtooth', 31, t, 5); noise(Fl('bandpass', 240, 3, g), t, 5, true); thud(o, 5, 48, 1.8, .8); }
}
export function ui(k) {
  if (!ready()) return; const t = now(), o = flat(1, .15);
  if (k === 'lamp') { noise(Fl('bandpass', 2700, 2, env(o, t, .001, .35, .025)), t, .05); osc(env(o, t, .001, .1, .03), 'square', 190, t, .05); }
  if (k === 'pick') { for (const [d, f] of [[0, 1900], [.05, 2500]]) osc(env(o, t + d, .002, .09, .18), 'sine', f, t + d, .25); noise(Fl('bandpass', 1200, 1, env(o, t, .003, .2, .06)), t, .1); }
  if (k === 'paper') for (let i = 0; i < 5; i++) { const d = i * .04 + Math.random() * .03; noise(Fl('highpass', 2500 + Math.random() * 2500, .7, env(o, t + d, .01, .14, .05)), t + d, .1); }
  if (k === 'fuse') { const g = env(o, t, .002, .6, .08); osc(g, 'sine', 160, t, .12); noise(Fl('bandpass', 2100, 1.5, env(o, t, .001, .5, .04)), t, .1); osc(env(o, t + .06, .01, .12, .5), 'sawtooth', 100, t + .06, .6); }
  if (k === 'lever') { for (const [d, f] of [[0, 120], [.22, 75]]) { osc(env(o, t + d, .002, .9, .25), 'sine', f, t + d, .35); noise(Fl('bandpass', 1100, 1, env(o, t + d, .002, .6, .08)), t + d, .15); } }
  if (k === 'down') { const g = env(o, t, .01, .5, 2.2), q = osc(Fl('lowpass', 800, 1, g), 'sawtooth', 110, t, 2.4); q.frequency.exponentialRampToValueAtTime(18, t + 2.1); osc(env(o, t, .002, 1, .4), 'sine', 60, t, .5); }
  if (k === 'up') { const g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 3.2); const q = osc(Fl('lowpass', 900, 1, g), 'sawtooth', 20, t, 3.3); q.frequency.exponentialRampToValueAtTime(100, t + 1.8); }
  if (k === 'sting') { for (const f of [87, 92.5, 185, 196, 741, 787]) osc(Fl('lowpass', 2600, 1, env(o, t, .01, .09, 1.8)), 'sawtooth', f, t, 2); osc(env(o, t, .003, 1, .5), 'sine', 52, t, .6); }
  if (k === 'soft') for (const f of [146.8, 155.6, 220, 311.1]) { const g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 4); osc(Fl('lowpass', 1200, 1, g), 'sawtooth', f, t, 4.1); }
  if (k === 'flash') { noise(Fl('highpass', 1000, .5, env(o, t, .001, .5, .05)), t, .1); const g = env(o, t + .05, .3, .05, 1.2), q = osc(g, 'sine', 4000, t + .05, 1.6); q.frequency.linearRampToValueAtTime(9000, t + 1.5); }
  if (k === 'click') noise(Fl('bandpass', 1700, 2, env(o, t, .001, .25, .02)), t, .04);
  if (k === 'gasp') { const g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .35); g.gain.linearRampToValueAtTime(0, t + .45); noise(Fl('bandpass', 1500, 1.4, g), t, .5); }
  if (k === 'exh') { const g = G(0, o); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .15); g.gain.linearRampToValueAtTime(0, t + .6); noise(Fl('bandpass', 900, 1.2, g), t, .7); }
}
export function announce(x, y, z, len, low = 1) { // Gong und unverständliche Lautsprecherstimme
  if (!ready()) return; const t = now(), o = place(x, y, z, 1.5, 1.5, 14), band = Fl('bandpass', 1250, .7, o); [[0, 587], [.42, 440]].forEach(([d, f]) => { for (const [m, a] of [[1, .4], [2.01, .12], [3.02, .06]]) osc(env(band, t + d, .005, a, 1.1), 'sine', f * m * low, t + d, 1.3); });
  const g = G(.5, band), n = Math.round(len * 5); let k = t + 1.4; for (let i = 0; i < n; i++) { const d = .11 + Math.random() * .12, gap = Math.random() < .2 ? .16 : .02, f0 = (108 + Math.sin(i * .9) * 14 + Math.random() * 10) * low, v = [[700, 1200], [400, 1900], [320, 800], [530, 1700], [350, 2200]][Math.random() * 5 | 0], e = G(0, g); e.gain.setValueAtTime(0, k); e.gain.linearRampToValueAtTime(1, k + .03); e.gain.setValueAtTime(1, k + d * .7); e.gain.linearRampToValueAtTime(0, k + d); for (const f of v) osc(Fl('bandpass', f, 8, e), 'sawtooth', f0, k, d + .02); if (Math.random() < .4) noise(Fl('highpass', 3500, 1, env(g, k, .01, .16, .06)), k, .1); k += d + gap; } noise(Fl('bandpass', 1900, .6, G(.035, band)), t + 1.2, k - t - .9);
}
export const hum = v => ramp(L.hum, v * .012, .1);
