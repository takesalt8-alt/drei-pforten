// Geräusche, Meeresrauschen und Musik, alles aus Web Audio.
import { save } from './speicher.js';
import { clamp } from './util.js';
let A = null, M, F, meer, meerF, NO, echo, next = 0, takt = 0; const last = {};
export function wecken() {
  if (A) { if (A.state !== 'running') A.resume().catch(() => { }); return; } try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const k = A.createDynamicsCompressor(); k.connect(A.destination); M = A.createGain(); F = A.createGain(); M.connect(k); F.connect(k); echo = A.createDelay(1); echo.delayTime.value = .42; const fb = A.createGain(), ef = A.createBiquadFilter(); fb.gain.value = .36; ef.type = 'lowpass'; ef.frequency.value = 1500; echo.connect(ef); ef.connect(fb); fb.connect(echo); ef.connect(M);
  NO = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = NO.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .97 + w * .03; d[i] = w * .45 + b * 3; }
  const s = A.createBufferSource(); s.buffer = NO; s.loop = true; meerF = A.createBiquadFilter(); meerF.type = 'lowpass'; meerF.frequency.value = 400; meer = A.createGain(); meer.gain.value = 0; s.connect(meerF); meerF.connect(meer); meer.connect(F); s.start(); laut(); next = A.currentTime + .2;
}
export function laut() { if (!A) return; M.gain.value = save.set.musik * .5; F.gain.value = save.set.ton * .75; }
export function still(an) { if (A) (an ? A.suspend() : A.resume()).catch(() => { }); }
function o(f, f2, d, v, typ = 'triangle', t = 0, ziel = F) { const n = A.currentTime + t, q = A.createOscillator(), g = A.createGain(); q.type = typ; q.frequency.setValueAtTime(f, n); if (f2 !== f) q.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .006); g.gain.exponentialRampToValueAtTime(.0001, n + d); q.connect(g); g.connect(ziel); q.start(n); q.stop(n + d + .02); return g; }
function r(d, v, f, f2, t = 0, typ = 'lowpass', Q = .7) { const n = A.currentTime + t, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = NO; b.type = typ; b.Q.value = Q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(b); b.connect(g); g.connect(F); s.start(n, Math.random()); s.stop(n + d + .02); }
const glocke = t => { for (const [m, v, d] of [[1, .3, 2.6], [2.01, .16, 1.8], [2.74, .1, 1.2], [5.2, .05, .5]]) o(392 * m, 390 * m, d, v, 'sine', t); r(.03, .2, 3000, 800, t); };
const T = {
  nimm: () => { const p = 1 + Math.random() * .12; o(520 * p, 780 * p, .09, .16, 'triangle'); o(780 * p, 1040 * p, .1, .1, 'triangle', .05); }, ablegen: () => { [392, 523, 659].forEach((f, i) => o(f, f, .16, .15, 'triangle', i * .06)); r(.1, .25, 600, 200); }, nein: () => { o(210, 170, .12, .12, 'square'); },
  hammer: () => { r(.07, .5, 1500, 300); o(190, 90, .1, .35, 'square'); r(.06, .35, 1700, 300, .13); o(220, 100, .09, .25, 'square', .13); }, klopf: () => { r(.05, .3, 1600, 400); o(240, 120, .06, .16, 'square'); }, wuehl: () => r(.16, .3, 900, 300, 0, 'bandpass', 1.4), abriss: () => { r(.25, .45, 900, 120); o(120, 50, .2, .3, 'square'); }, bruch: () => { r(.6, .8, 1400, 80); o(90, 35, .5, .5, 'sawtooth'); r(.8, .4, 500, 90, .15); },
  fund: () => { [523, 659, 784, 1047].forEach((f, i) => o(f, f, .28, .15, 'triangle', i * .08)); }, fanfare: () => { [392, 494, 587, 784, 988].forEach((f, i) => { o(f, f, .5, .16, 'triangle', i * .11); o(f / 2, f / 2, .5, .08, 'square', i * .11); }); },
  schritt: () => r(.05, .1, 900, 350), platsch: () => r(.13, .2, 1600, 400, 0, 'bandpass', .8), brett: () => { o(150, 110, .05, .13, 'square'); r(.03, .1, 1200, 500); }, licht: () => { o(880, 1760, .18, .12, 'sine'); r(.2, .15, 4000, 1200, 0, 'bandpass'); }, zwick: () => { o(900, 300, .1, .2, 'square'); o(700, 200, .12, .16, 'square', .08); },
  leck: () => { r(1, .5, 2600, 1200, 0, 'bandpass', 1); o(700, 700, .12, .18, 'square', .05); o(700, 700, .12, .18, 'square', .25); }, weg: () => { r(1.4, .9, 1800, 100); o(200, 45, 1, .3, 'sine'); }, glocke: () => { glocke(0); glocke(.9); glocke(1.8); }, donner: () => { r(2.2, .8, 260, 40, .4); o(60, 28, 1.8, .4, 'sine', .4); }, knopf: () => { o(330, 440, .05, .1, 'triangle'); }, welle: () => r(1.6, .22, 700, 180), moewe: () => { for (let i = 0; i < 3; i++) o(1250 + Math.random() * 100, 800, .17, .035, 'sawtooth', i * .24); }
};
export function ton(n) { if (!A || A.state !== 'running') return; const t = A.currentTime; if (last[n] && t - last[n] < .045) return; last[n] = t; try { T[n](); } catch (e) { /* ein fehlendes Geräusch hält das Spiel nicht auf */ } }

// Musik: ruhige Akkorde mit gezupften Tönen, bei Flut dichter und tiefer
const AK = { ebbe: [[220, 262, 330, 392], [175, 220, 262, 330], [196, 247, 294, 392], [165, 196, 247, 330]], flut: [[147, 175, 220, 294], [131, 156, 196, 262], [117, 147, 175, 233], [110, 139, 165, 220]] };
function zupf(f, v, t, d = 1.1) { const n = A.currentTime + t, q = A.createOscillator(), b = A.createBiquadFilter(), g = A.createGain(); q.type = 'triangle'; q.frequency.value = f; b.type = 'lowpass'; b.frequency.setValueAtTime(2600, n); b.frequency.exponentialRampToValueAtTime(500, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0001, n + d); q.connect(b); b.connect(g); g.connect(M); g.connect(echo); q.start(n); q.stop(n + d + .05); }
function flaeche(f, v, t, d) { const n = A.currentTime + t; for (const k of [1, 1.004]) { const q = A.createOscillator(), g = A.createGain(), b = A.createBiquadFilter(); q.type = 'sawtooth'; q.frequency.value = f * k; b.type = 'lowpass'; b.frequency.value = 520; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + d * .4); g.gain.linearRampToValueAtTime(0, n + d); q.connect(b); b.connect(g); g.connect(M); q.start(n); q.stop(n + d + .05); } }
export function klang(ph, L, sturm) {
  if (!A || A.state !== 'running') return; const n = A.currentTime, nah = clamp((L + 34) / 60, 0, 1), sw = .5 + .5 * Math.sin(n * .7) * Math.sin(n * .31); meer.gain.setTargetAtTime(.05 + nah * .16 * (.6 + sw * .5) + sturm * .16, n, .4); meerF.frequency.setTargetAtTime(260 + nah * 500 * (.7 + sw * .5) + sturm * 700, n, .4);
  if (ph === 'ebbe' && Math.random() < .0016) ton('moewe'); if (ph === 'flut' && Math.random() < .004) ton('welle');
  if (n > next + 1) next = n + .1; while (next < n + .25) {
    const fl = ph === 'flut' || ph === 'warn', st = fl ? .25 : .36, s = takt % 16, ak = AK[fl ? 'flut' : 'ebbe'][(takt / 16 | 0) % 4], t = next - n; if (s === 0) { flaeche(ak[0], .035, t, st * 17); flaeche(ak[2], .022, t, st * 17); if (fl) zupf(ak[0] / 2, .22, t, 1.6); }
    const m = [0, 2, 3, 1, 2, 3, 2, 1][s % 8]; if (fl ? (s % 2 === 0 || sturm > .5) : Math.random() < (s % 4 === 0 ? .85 : .3)) zupf(ak[m] * (Math.random() < .3 ? 4 : 2), fl ? .075 : .1, t, fl ? .7 : 1.4); if (fl && s % 4 === 0) zupf(ak[0] / 2, .12 + sturm * .08, t, .5); if (sturm > .5 && ph === 'flut' && s % 8 === 4) { const g = o(70, 40, .3, .25, 'sine', t, M); }
    next += st; takt++;
  }
}
