// Alle Geräusche und die Musik entstehen im Browser.
import { save } from './save.js';
import { clamp } from './util.js';
let A, out, fx, mus, nb, wind, carve, rum, beat = 0, next = 0, root = 0, drive = 0;
const loop = (type, f, q) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(fx); s.start(0, Math.random() * 2); return { b, g }; };
export function unlock() {
  if (A) { if (A.state != 'running') A.resume().catch(() => { }); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X();
  out = A.createDynamicsCompressor(); out.connect(A.destination); fx = A.createGain(); mus = A.createGain(); fx.connect(out); mus.connect(out); volume();
  nb = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  wind = loop('bandpass', 500, .7); carve = loop('bandpass', 2600, .6); rum = loop('lowpass', 110, .8); next = A.currentTime + .1;
}
export const volume = () => { if (A) { fx.gain.value = save.set.ton; mus.gain.value = save.set.musik * .5; } };
export const quiet = q => { if (A) q ? A.suspend() : A.resume().catch(() => { }); };
const tone = (f, t, d, v, type = 'sine', f2 = f, to = fx) => { if (!A) return; const o = A.createOscillator(), g = A.createGain(), n = A.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, n); if (f2 != f) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .006); g.gain.exponentialRampToValueAtTime(.0008, n + d); o.connect(g).connect(to); o.start(n); o.stop(n + d + .05); };
const hiss = (t, d, v, f, type = 'lowpass', to = fx) => { if (!A) return; const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), n = A.currentTime + t; s.buffer = nb; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + d); s.connect(b).connect(g).connect(to); s.start(n, Math.random() * 2, d + .05); };
const bell = (t, f, v) => { tone(f, t, .35, v, 'square', f * .995); tone(f * 1.48, t, .28, v * .8, 'square'); hiss(t, .03, v, 5000, 'highpass'); };
export const play = {
  gate: n => { const f = 520 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(n, 7)] / 12); tone(f, 0, .22, .13, 'triangle'); tone(f * 2, .02, .16, .05); },
  miss: () => { tone(190, 0, .3, .16, 'sawtooth', 120); }, pole: () => { hiss(0, .07, .5, 1800, 'bandpass'); tone(240, 0, .09, .2, 'triangle', 130); },
  jump: () => hiss(0, .22, .25, 1400, 'bandpass'), flip: () => hiss(0, .5, .14, 900, 'bandpass'), land: h => { hiss(0, .28, .25 + h * .5, 420); tone(95, 0, .2, .2 + h * .3, 'sine', 45); },
  crash: () => { hiss(0, .9, .8, 700); tone(130, 0, .3, .5, 'triangle', 40); hiss(.25, .4, .4, 500); hiss(.6, .5, .3, 400); }, man: () => { hiss(0, .3, .6, 1200); tone(700, .02, .12, .12, 'triangle', 1400); tone(1050, .1, .2, .1, 'triangle', 1500); },
  trick: b => { const n = b > 1.4 ? 5 : b > .7 ? 4 : 3; for (let i = 0; i < n; i++) tone(523 * Math.pow(2, [0, 4, 7, 12, 16][i] / 12), i * .06, .3, .11, 'triangle'); }, near: () => { hiss(0, .18, .25, 2400, 'bandpass'); tone(880, .02, .14, .07, 'triangle'); },
  beep: l => tone(l ? 1046 : 523, 0, l ? .6 : .18, .16, 'square'), net: () => hiss(0, .25, .4, 900, 'bandpass'), click: () => tone(420, 0, .06, .09, 'triangle', 620),
  finish: () => { for (let i = 0; i < 26; i++) bell(i * .13 + Math.random() * .08, [540, 660, 790, 480][i % 4], .035 * (1 - i / 34)); for (let i = 0; i < 7; i++) hiss(i * .3, .8, .16, 1500, 'bandpass'); }, medal: i => [0, 4, 7, 12].forEach((n, k) => tone(392 * Math.pow(2, n / 12), k * .11, .5, .13, 'triangle')), buried: () => { hiss(0, 2.4, 1, 260); tone(60, 0, 2, .5, 'sine', 30); }
};
// je Bild: Fahrtwind, Kanten, Grollen, Musik
export function run(v, load, air, rumble, mood, on) {
  if (!A || A.state != 'running') return; const t = A.currentTime, S = (p, x) => p.setTargetAtTime(x, t, .06);
  S(wind.g.gain, on ? clamp(v / 34) ** 2 * (air ? .5 : .32) + .015 : .012); S(wind.b.frequency, 300 + v * 34 + (air ? 250 : 0)); S(carve.g.gain, on && !air ? clamp(v / 22) * (.035 + clamp(load) * .3) : 0); S(carve.b.frequency, 1700 + v * 45 + load * 500); S(rum.g.gain, rumble * 1.1);
  root = mood; drive = on ? 1 : 0;
  while (next < t + .15) { step(next - t); next += 60 / (drive ? 124 : 96) / 4; }
}
const CHORD = [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 10]];
function step(t) {
  const q = beat++ % 64, c = CHORD[q >> 4], f = n => 220 * Math.pow(2, (n + root) / 12), i = q % 16; if (save.set.musik < .01) return;
  if (i % (drive ? 4 : 8) == 0) tone(f(c[0]) / 4, t, .4, .32, 'triangle', f(c[0]) / 4, mus); if (drive && i % 8 == 6) tone(f(c[0]) / 2, t, .16, .18, 'triangle', f(c[0]) / 2, mus);
  const a = [0, 2, 1, 3, 2, 1, 3, 2][(i + (q >> 5)) % 8]; if (drive || i % 2 == 0) tone(f(c[a]) * (i % 6 == 4 ? 2 : 1), t, .28, i % 4 ? .07 : .11, 'triangle', f(c[a]) * (i % 6 == 4 ? 2 : 1), mus);
  if (i == 0) c.forEach(n => tone(f(n), t, 1.7, .035, 'sine', f(n), mus)); if (drive) { if (i % 4 == 0) tone(110, t, .13, .34, 'sine', 42, mus); if (i % 8 == 4) hiss(t, .12, .16, 1900, 'bandpass', mus); if (i % 2) hiss(t, .035, .06, 7000, 'highpass', mus); }
}
