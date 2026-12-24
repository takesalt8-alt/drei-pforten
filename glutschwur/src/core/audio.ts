import { settings } from './settings';

/** Alle Klänge entstehen im Browser: Rauschen, Schwingungen, Hall. Keine Audiodateien. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private mus!: GainNode; private rev!: ConvolverNode; private revIn!: GainNode;
  private noise!: AudioBuffer; private crush!: Float32Array<ArrayBuffer>;
  private timer = 0; private pos = 0; private nextAt = 0; mode: 'menu' | 'fight' | 'off' = 'off'; intensity = 0;
  private last = new Map<string, number>();

  /** Browser erlauben Ton erst nach einer Eingabe */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.16;
    this.master = c.createGain(); this.sfx = c.createGain(); this.mus = c.createGain(); this.revIn = c.createGain(); this.rev = c.createConvolver();
    const n = c.sampleRate; this.noise = c.createBuffer(1, n * 2, n); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Langer, dunkler Hall einer Halle
    const ir = c.createBuffer(2, Math.floor(n * 2.6), n); for (let ch = 0; ch < 2; ch++) { const b = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < b.length; i++) { const t = i / b.length; const k = 0.75 * (1 - t) ** 2 + 0.05; lp += ((Math.random() * 2 - 1) - lp) * k; b[i] = lp * (1 - t) ** 3.2 * (i < 400 ? i / 400 : 1); } }
    this.rev.buffer = ir;
    this.crush = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; this.crush[i] = Math.tanh(x * 3.4); }
    this.sfx.connect(this.master); this.mus.connect(this.master); this.revIn.connect(this.rev); const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg).connect(this.master); this.master.connect(comp).connect(c.destination);
    this.volumes(); this.nextAt = c.currentTime + 0.1; this.timer = window.setInterval(() => this.schedule(), 40);
  }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(settings.master, t, 0.03); this.sfx.gain.setTargetAtTime(settings.sfx, t, 0.03); this.mus.gain.setTargetAtTime(settings.music * 0.62, t, 0.03); }
  suspend(p: boolean) { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }
  dispose() { clearInterval(this.timer); }

  private out(pan: number, wet: number, bus = this.sfx) { const c = this.ctx!, g = c.createStereoPanner(); g.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(bus); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.revIn); } return g; }
  private env(g: AudioParam, t: number, a: number, peak: number, dur: number) { g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(peak, t + a); g.exponentialRampToValueAtTime(0.0001, t + a + dur); }
  private hiss(o: AudioNode, t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, q: number, gain: number, att = 0.002) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + att + dur); this.env(g.gain, t, att, gain, dur); s.connect(f).connect(g).connect(o); s.start(t, Math.random()); s.stop(t + att + dur + 0.05);
  }
  private tone(o: AudioNode, t: number, dur: number, type: OscillatorType, f0: number, f1: number, gain: number, att = 0.002, dist = false) {
    const c = this.ctx!, s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + att + dur); this.env(g.gain, t, att, gain, dur);
    if (dist) { const w = c.createWaveShaper(); w.curve = this.crush; s.connect(w).connect(g); } else s.connect(g); g.connect(o); s.start(t); s.stop(t + att + dur + 0.05);
  }
  private ring(o: AudioNode, t: number, base: number, ratios: number[], dur: number, gain: number) { ratios.forEach((r, i) => this.tone(o, t, dur / (1 + i * 0.45), 'sine', base * r, base * r * 0.997, gain / (1 + i * 0.6), 0.001)); }
  private ok(k: string, gap: number) { if (!this.ctx) return false; const t = this.ctx.currentTime; if (t - (this.last.get(k) ?? -9) < gap) return false; this.last.set(k, t); return true; }

  hit(power: number, fx: string, pan: number) {
    if (!this.ok('hit', 0.02)) return; const t = this.ctx!.currentTime, o = this.out(pan, 0.1 + power * 0.1), v = 0.9 + Math.random() * 0.2;
    this.hiss(o, t, 0.018, 'highpass', 3200, 2400, 0.7, 0.5 + power * 0.12);
    this.hiss(o, t, 0.07 + power * 0.045, 'lowpass', (1700 + power * 700) * v, 220, 0.9, 0.62 + power * 0.2);
    this.tone(o, t, 0.1 + power * 0.07, 'sine', (150 + power * 22) * v, 44, 0.6 + power * 0.22, 0.001, power > 1);
    if (power > 1) { this.hiss(o, t + 0.012, 0.09, 'bandpass', 900 * v, 420, 1.4, 0.55); this.tone(o, t, 0.24, 'triangle', 92, 34, 0.5, 0.002, true); }
    if (power > 2) { this.tone(o, t, 0.6, 'sine', 66, 25, 0.95, 0.004); this.hiss(o, t + 0.02, 0.4, 'lowpass', 900, 90, 0.6, 0.5); }
    this.power(fx, o, t, 0.2 + power * 0.09, 0.24 + power * 0.05);
  }
  private fire(o: AudioNode, t: number, dur: number, gain: number) { this.hiss(o, t, dur, 'lowpass', 1300, 180, 0.5, gain * 1.4, 0.03); for (let i = 0; i < 7; i++) this.hiss(o, t + Math.random() * dur, 0.012, 'bandpass', 1800 + Math.random() * 3800, 1500, 4, gain * 1.5); }
  private volt(o: AudioNode, t: number, dur: number, gain: number) { const n = Math.round(dur / 0.022); for (let i = 0; i < n; i++) { if (Math.random() < 0.25) continue; const f = 90 + Math.random() * 60; this.tone(o, t + i * 0.022, 0.016, 'sawtooth', f * (i % 2 ? 9 : 4), f * 3, gain * 0.55, 0.001, true); this.hiss(o, t + i * 0.022, 0.014, 'highpass', 3600 + Math.random() * 3000, 3000, 1, gain); } }
  block(power: number, pan: number) { if (!this.ok('block', 0.03)) return; const t = this.ctx!.currentTime, o = this.out(pan, 0.2); this.hiss(o, t, 0.05, 'bandpass', 1500, 700, 1, 0.6); this.tone(o, t, 0.09, 'triangle', 210, 90, 0.5 + power * 0.1, 0.001, true); this.ring(o, t, 410 + Math.random() * 40, [1, 2.76, 4.1, 5.43], 0.24 + power * 0.06, 0.13); }
  whoosh(power: number, pan: number, fx = '') { if (!this.ok('wh', 0.03)) return; const t = this.ctx!.currentTime, o = this.out(pan, 0.05); this.hiss(o, t, 0.09 + power * 0.045, 'bandpass', 500 + 260 / power, 1900 - power * 360, 1.6, 0.16 + power * 0.1, 0.045); this.power(fx, o, t, 0.28, 0.16); }
  step(pan: number, v = 0.12) { if (!this.ok('step', 0.09)) return; const t = this.ctx!.currentTime, o = this.out(pan, 0.12); this.hiss(o, t, 0.05, 'lowpass', 700 + Math.random() * 300, 160, 0.8, v * 1.6); this.tone(o, t, 0.06, 'sine', 95, 48, v * 1.7); }
  slam(power: number, pan: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan, 0.35); this.tone(o, t, 0.35, 'sine', 95, 28, 0.75 + power * 0.14, 0.002, true); this.hiss(o, t, 0.22, 'lowpass', 1100, 120, 0.7, 0.7); this.hiss(o, t + 0.05, 0.3, 'bandpass', 2400, 900, 0.8, 0.09); }
  jump(pan: number) { if (!this.ctx) return; const t = this.ctx.currentTime; this.hiss(this.out(pan, 0.04), t, 0.13, 'bandpass', 420, 1200, 1.1, 0.15, 0.03); }
  /** Klangfarbe jeder Kraft: Feuer, Strom, Dampf, Licht, Nebel, Glocke */
  private power(fx: string, o: AudioNode, t: number, dur: number, g: number) {
    if (fx === 'ember') this.fire(o, t, dur * 1.3, g * 1.2);
    if (fx === 'volt') this.volt(o, t, dur * 0.8, g);
    if (fx === 'steam') { this.hiss(o, t, dur * 1.5, 'highpass', 5200, 2100, 0.7, g * 0.9, 0.012); this.hiss(o, t, dur * 1.2, 'bandpass', 900, 420, 2.4, g * 0.9, 0.01); this.ring(o, t, 176, [1, 2.7, 4.6], dur, g * 0.35); }
    if (fx === 'prism') { const f = [1318, 1568, 1976, 2349][Math.floor(Math.random() * 4)]; this.ring(o, t, f, [1, 1.5, 2.02, 3.01], dur * 2, g * 0.42); this.tone(o, t, dur, 'sine', f * 2, f * 0.6, g * 0.22, 0.004); }
    if (fx === 'mist') { this.hiss(o, t, dur * 1.7, 'bandpass', 300, 850, 1.8, g * 1.1, 0.05); this.tone(o, t, dur, 'sine', 170, 330, g * 0.5, 0.02); for (let i = 0; i < 4; i++) this.hiss(o, t + Math.random() * dur, 0.016, 'bandpass', 700 + Math.random() * 900, 480, 5, g * 1.7); }
    if (fx === 'karte') { this.flicks(o, t, 4, 0.07, g * 2.2); this.tone(o, t, dur, 'triangle', 233, 117, g * 0.5, 0.004); this.ring(o, t, 466, [1, 1.5, 2.8], dur * 1.6, g * 0.22); }
    if (fx === 'mond') { this.ring(o, t, 659, [1, 1.5, 2.25, 3], dur * 4, g * 0.42); this.hiss(o, t, dur * 1.4, 'bandpass', 2600, 900, 1.2, g * 0.5, 0.04); this.flicks(o, t, 2, 0.04, g * 1.6); }
    if (fx === 'turm') { this.tone(o, t, dur * 1.5, 'sine', 98, 41, g * 2.4, 0.003, true); this.ring(o, t, 147, [1, 2.02, 3.4], dur * 2.4, g * 0.6); this.hiss(o, t, dur, 'lowpass', 900, 160, 0.8, g * 1.2); this.flicks(o, t, 2, 0.04, g * 1.6); }
    if (fx === 'klang') { const f = [196, 220, 261.6, 293.7][Math.floor(Math.random() * 4)]; this.ring(o, t, f, [1, 2, 2.4, 3, 4.5, 5.33], dur * 4.4, g * 0.7); }
  }
  /** Kurze Papierschläge hintereinander */
  private flicks(o: AudioNode, t: number, n: number, span: number, g: number) { for (let i = 0; i < n; i++) { const at = t + (i / n) * span; this.hiss(o, at, 0.016, 'bandpass', 3100 + Math.random() * 1500, 1800, 1.8, g); this.hiss(o, at, 0.01, 'highpass', 6200, 5000, 0.7, g * 0.5); } }
  /** Eine Karte wird aufgedeckt. Beim Joker klingt ein Dreiklang mit. */
  flick(pan: number, joker = false) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan, 0.25); this.flicks(o, t, 2, 0.05, 0.6); this.tone(o, t, 0.07, 'triangle', 760, 420, 0.1); if (joker) [311, 392, 466, 622].forEach((f, i) => this.ring(o, t + i * 0.055, f, [1, 2, 3.01], 0.9, 0.12)); }
  /** Karten rauschen: n Karten in `dur` Sekunden */
  riffle(n: number, dur: number, pan = 0) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan, 0.3); this.flicks(o, t, n, dur, 0.34); this.hiss(o, t, dur, 'bandpass', 1800, 3600, 0.9, 0.12, dur * 0.4); }
  special(fx: string, pan: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan, 0.3); this.power(fx, o, t, 0.4, 0.28); if (fx === 'volt') this.tone(o, t, 0.2, 'sawtooth', 240, 1500, 0.07, 0.01); else if (fx === 'ember' || fx === 'steam') this.tone(o, t, 0.4, 'sawtooth', 58, 100, 0.2, 0.05, true); else if (fx === 'prism') this.tone(o, t, 0.3, 'triangle', 320, 1900, 0.09, 0.02); else if (fx === 'mist') this.tone(o, t, 0.34, 'sine', 420, 120, 0.2, 0.02); }
  super(fx: string, pan: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan * 0.4, 0.7); this.tone(o, t, 0.55, 'sawtooth', 40, 210, 0.24, 0.16, true); this.hiss(o, t, 0.5, 'bandpass', 220, 3400, 1.4, 0.4, 0.34); this.ring(o, t, 196, [1, 1.5, 2.99, 4.2], 1.3, 0.16); this.power(fx, o, t + 0.06, 0.5, 0.36); }
  /** Tiefer Schlag mit Glockenton für K.o. und Finisher */
  boom(big = 1) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.9); this.tone(o, t, 1.5 * big, 'sine', 78, 22, 1.1, 0.003); this.hiss(o, t, 0.9 * big, 'lowpass', 1500, 60, 0.6, 0.8); this.ring(o, t, 73, [1, 2.02, 2.83, 4.18, 5.4], 2.8 * big, 0.2); }
  gong() { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.7); this.ring(o, t, 147, [1, 1.48, 2.09, 2.66, 3.9], 1.9, 0.17); this.hiss(o, t, 0.05, 'bandpass', 2200, 1200, 1, 0.35); this.tone(o, t, 0.3, 'sine', 110, 50, 0.6); }
  molten(dur: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.5); this.hiss(o, t, dur, 'lowpass', 420, 130, 1.2, 0.95, 0.12); this.tone(o, t, dur, 'sawtooth', 44, 32, 0.3, 0.1, true); for (let i = 0; i < dur * 16; i++) this.tone(o, t + Math.random() * dur, 0.06, 'sine', 140 + Math.random() * 180, 320 + Math.random() * 300, 0.12); }
  shatter() { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.6); this.hit(3, '', 0); this.ring(o, t, 330, [1, 1.7, 2.6, 3.9, 5.2], 0.9, 0.2); for (let i = 0; i < 26; i++) { const d = t + 0.03 + Math.random() ** 2 * 1.4; this.ring(o, d, 700 + Math.random() * 2200, [1, 2.4], 0.09 + Math.random() * 0.1, 0.09); this.hiss(o, d, 0.03, 'bandpass', 2400, 1200, 1.5, 0.16); } }
  wire(n: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(Math.sin(n * 2) * 0.5, 0.7); const f = [293.7, 349.2, 440, 523.3, 587.3, 698.5, 880, 1046][n % 8]; this.tone(o, t, 0.9, 'triangle', f, f * 1.002, 0.15, 0.002); this.tone(o, t, 0.5, 'sawtooth', f * 2, f * 2, 0.03, 0.002); this.volt(o, t, 0.07, 0.1); }
  snap() { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 1); this.hiss(o, t, 0.02, 'bandpass', 2600, 1700, 2, 1.6); this.tone(o, t, 0.03, 'triangle', 1500, 700, 0.5); }
  dissolve() { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 1); this.volt(o, t, 0.6, 0.3); this.tone(o, t, 2.2, 'sine', 1200, 90, 0.2, 0.01); this.hiss(o, t, 1.9, 'highpass', 6500, 900, 0.8, 0.3, 0.05); this.tone(o, t, 1.2, 'sine', 60, 24, 0.9); }
  /** Glockenschlag, `big` macht ihn tiefer und länger */
  toll(big = 1) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.9), f = 174 - big * 44; this.ring(o, t, f, [0.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.1], 1.4 + big * 2.2, 0.16 + big * 0.12); this.hiss(o, t, 0.04, 'bandpass', 2600, 1300, 1.4, 0.4 * big + 0.1); this.tone(o, t, 0.4, 'sine', 90, 42, 0.5 * big); }
  /** Musik verstummt für einige Sekunden */
  hush(sec: number) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.mus.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.0001, t, 0.12); g.setTargetAtTime(settings.music * 0.62, t + sec, 0.9); }
  /** Überdruckventil, k 0..1 */
  valve(k: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.3); this.hiss(o, t, 0.16 + k * 0.1, 'highpass', 4200 + k * 2600, 3000, 1, 0.3 + k * 0.3, 0.01); this.tone(o, t, 0.2, 'triangle', 420 + k * 900, 520 + k * 1200, 0.08 + k * 0.08, 0.03); this.tone(o, t, 0.12, 'sine', 70 + k * 20, 48, 0.5); }
  launch() { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.6); this.hiss(o, t, 1.2, 'bandpass', 700, 4200, 0.9, 0.9, 0.02); this.tone(o, t, 1.15, 'sine', 420, 2100, 0.2, 0.05); this.tone(o, t, 0.9, 'sawtooth', 70, 38, 0.4, 0.004, true); }
  crack(k: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(k - 0.5, 0.35); this.tone(o, t, 0.16, 'triangle', 170, 60, 0.6, 0.002, true); for (let i = 0; i < 6; i++) this.hiss(o, t + Math.random() * 0.2, 0.022, 'bandpass', 600 + Math.random() * 1300, 420, 4, 0.75); this.hiss(o, t, 0.24, 'lowpass', 800, 140, 0.8, 0.5); }
  pop(i: number) { if (!this.ctx) return; const t = this.ctx.currentTime, f = [523, 587, 698, 784, 880][i % 5]; this.tone(this.out(Math.sin(i) * 0.5, 0.6), t, 0.12, 'sine', f * 0.6, f * 1.2, 0.2, 0.004); }
  crumble() { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(0, 0.5); this.hit(3, 'mist', 0); this.hiss(o, t, 1.4, 'lowpass', 1200, 160, 0.7, 0.6, 0.02); for (let i = 0; i < 34; i++) this.hiss(o, t + Math.random() ** 2 * 1.5, 0.02 + Math.random() * 0.03, 'bandpass', 500 + Math.random() * 1300, 400, 3.5, 0.5); }
  vanish(pan: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan, 0.4); this.hiss(o, t, 0.3, 'bandpass', 1500, 320, 1.2, 0.5, 0.01); this.tone(o, t, 0.2, 'sine', 700, 130, 0.25, 0.004); this.hiss(o, t + 0.09, 0.2, 'bandpass', 400, 1700, 1.4, 0.35, 0.05); }
  thunder(k: number) { if (!this.ctx) return; const t = this.ctx.currentTime + 0.25 + Math.random() * 0.5, o = this.out(Math.random() - 0.5, 0.7); this.hiss(o, t, 0.1, 'bandpass', 1800, 500, 0.6, 0.22 * k, 0.004); this.hiss(o, t + 0.04, 2.2, 'lowpass', 420, 50, 0.7, 0.55 * k, 0.05); this.tone(o, t, 1.6, 'sine', 52, 24, 0.5 * k, 0.06, true); }
  throwGrab(pan: number) { if (!this.ctx) return; const t = this.ctx.currentTime, o = this.out(pan, 0.1); this.hiss(o, t, 0.08, 'lowpass', 1500, 400, 1, 0.45); this.tone(o, t, 0.08, 'sine', 160, 80, 0.4); }
  ui(kind: 'move' | 'ok' | 'back') { if (!this.ok('ui', 0.03)) return; const t = this.ctx!.currentTime, o = this.out(0, 0.3); if (kind === 'move') { this.tone(o, t, 0.05, 'triangle', 520, 480, 0.12); this.hiss(o, t, 0.012, 'bandpass', 2600, 2000, 2, 0.14); } else if (kind === 'ok') { this.ring(o, t, 294, [1, 2.01, 3.4], 0.5, 0.15); this.tone(o, t, 0.16, 'sine', 120, 60, 0.4); } else this.tone(o, t, 0.12, 'triangle', 300, 190, 0.16); }

  // -------------------------------------------------------------- Musik: Trommeln, Amboss, tiefe Bässe
  private schedule() {
    const c = this.ctx!; if (this.mode === 'off' || c.state !== 'running') { this.nextAt = c.currentTime + 0.08; return; }
    if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + 0.05;
    const fight = this.mode === 'fight', s16 = 60 / (fight ? 104 : 72) / 4;
    while (this.nextAt < c.currentTime + 0.14) { this.beat(this.pos, this.nextAt, s16, fight); this.pos = (this.pos + 1) % 256; this.nextAt += s16; }
  }
  private beat(s: number, t: number, d: number, fight: boolean) {
    const bar = Math.floor(s / 16), i = s % 16, ph = bar % 8, o = this.out(0, 0.25, this.mus), roots = [36.7, 36.7, 43.65, 36.7, 29.1, 32.7, 36.7, 34.65], root = roots[ph];
    const drum = (f: number, g: number, len = 0.34) => { this.tone(o, t, len, 'sine', f, f * 0.42, g, 0.002, true); this.hiss(o, t, 0.045, 'lowpass', 1500, 260, 0.7, g * 0.45); };
    if (i === 0) { // Bordun und dunkle Fläche
      const l = d * 16; this.tone(o, t, l * 1.05, 'sawtooth', root, root, 0.13, 0.08, true); this.tone(o, t, l, 'sine', root * 2, root * 2, 0.2, 0.1);
      if (bar % 2 === 0) for (const r of [4, 4.76, 6, 8.04]) { const cc = this.ctx!, sv = cc.createOscillator(), f = cc.createBiquadFilter(), g = cc.createGain(); sv.type = 'sawtooth'; sv.frequency.value = root * r * (1 + (Math.random() - 0.5) * 0.008); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 1.1; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + l * 0.9); g.gain.linearRampToValueAtTime(0.0001, t + l * 2); sv.connect(f).connect(g).connect(o); sv.start(t); sv.stop(t + l * 2 + 0.05); }
    }
    if (!fight) { if (i === 0) drum(82, 0.42, 0.7); if (i === 6 && bar % 2) drum(70, 0.22, 0.5); if (i === 8 && bar % 4 === 3) this.ring(o, t, 220, [1, 2.4, 3.9], 1.6, 0.04); return; }
    const hard = this.intensity;
    if ('x..x..x...x.x...'[i] === 'x') drum(i === 0 ? 96 : 80, i === 0 ? 0.72 : 0.46);
    if ('....x.......x..x'[i] === 'x' || (ph === 7 && i > 9)) drum(150 + (i % 3) * 24, 0.34, 0.16);
    if (i % 4 === 2 || (hard > 0.5 && i % 2)) this.hiss(o, t, 0.035, 'highpass', 6800, 5200, 0.8, 0.07);
    if (i === 4 || i === 12) this.hiss(o, t, 0.13, 'bandpass', 1500, 700, 0.8, 0.3);
    if (bar % 4 === 3 && (i === 6 || i === 14)) this.ring(o, t, 392, [1, 2.76, 5.4], 0.5, 0.06);
    if ('x.xx..x.x.xx.x..'[i] === 'x' && ph % 8 > 1) { const f = root * 2 * [1, 1, 1.189, 1, 1.335, 1, 1.189, 0.89][(i >> 1) % 8]; this.tone(o, t, d * 1.5, 'sawtooth', f, f, 0.12 + hard * 0.05, 0.004, true); }
    if (hard > 0.5 && ph % 2 && i % 8 === 0) { const f = root * 8 * [1, 1.189, 1.498, 1.335][(bar + (i >> 3)) % 4]; this.tone(o, t, d * 7, 'triangle', f, f, 0.06, 0.03); }
  }
}
