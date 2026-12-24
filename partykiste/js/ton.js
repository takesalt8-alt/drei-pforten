// Alle Geräusche entstehen per WebAudio, es gibt keine Tondateien.
const Ton = {
  an: true, ctx: null, aus: null,
  start() { // muss aus einem Fingertipp kommen
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: auch bei Stummschalter
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.aus = this.ctx.createDynamicsCompressor();
        this.aus.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch (e) { this.ctx = null; }
  },
  piep(f0, f1, dauer, laut, form = 'sine', wann = 0) {
    if (!this.an || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + wann, o = c.createOscillator(), g = c.createGain();
    o.type = form;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dauer);
    g.gain.setValueAtTime(.001, t);
    g.gain.exponentialRampToValueAtTime(laut, t + .008);
    g.gain.exponentialRampToValueAtTime(.001, t + dauer);
    o.connect(g).connect(this.aus);
    o.start(t); o.stop(t + dauer + .02);
  },
  rausch(dauer, laut, hoehe, wann = 0) {
    if (!this.an || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + wann, n = Math.floor(c.sampleRate * dauer);
    const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = hoehe; f.Q.value = .8; g.gain.value = laut;
    s.connect(f).connect(g).connect(this.aus); s.start(t);
  },
  // Jede Figur hat ihre eigene Quatschstimme
  stimme(i) {
    if (!this.an || !this.ctx) return;
    const c = this.ctx, h = [150, 330, 95, 260, 420, 190, 480, 130, 290, 360, 220, 540][i], form = ['sawtooth', 'square', 'triangle'][i % 3];
    [0, .13, .24].slice(0, 2 + i % 2).forEach((w, k) => {
      const t = c.currentTime + w, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), hoch = h * [1, 1.35, .85][(k + i) % 3];
      o.type = form; f.type = 'bandpass'; f.Q.value = 5;
      o.frequency.setValueAtTime(hoch, t); o.frequency.exponentialRampToValueAtTime(hoch * 1.4, t + .05); o.frequency.exponentialRampToValueAtTime(hoch * .8, t + .13);
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1900, t + .06); f.frequency.exponentialRampToValueAtTime(600, t + .13);
      g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.9, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .14);
      o.connect(f).connect(g).connect(this.aus); o.start(t); o.stop(t + .16);
    });
  },
  plop() { this.piep(320, 760, .07, .28); },
  tick(hoch) { this.piep(hoch ? 1500 : 1100, 600, .05, .35, 'triangle'); },
  zaehl() { this.piep(440, 440, .14, .35, 'triangle'); },
  los() { this.piep(880, 880, .4, .4, 'triangle'); this.piep(1320, 1320, .4, .2, 'triangle'); },
  richtig() { this.piep(660, 660, .1, .35, 'triangle'); this.piep(990, 990, .22, .35, 'triangle', .09); },
  weiter() { this.piep(500, 240, .14, .3, 'triangle'); },
  hupe() { this.piep(180, 170, .4, .45, 'sawtooth'); this.piep(228, 214, .4, .35, 'square'); },
  gong() { [0, .22, .44].forEach(w => { this.piep(740, 720, .2, .4, 'square', w); this.piep(1110, 1090, .2, .2, 'square', w); }); },
  rumpel() { for (let i = 0; i < 9; i++) { this.rausch(.09, .9, 260 + i % 3 * 160, i * .13); this.piep(130 + i % 2 * 40, 60, .09, .4, 'sine', i * .13); } },
  trommel(sek) { for (let t = 0; t < sek; t += .055) this.rausch(.06, .25 + .5 * t / sek, 320, t); },
  tauchen(sek) { this.piep(700, 110, sek, .22, 'triangle'); for (let t = .1; t < sek; t += .16) this.piep(260 + Math.random() * 300, 700 + Math.random() * 500, .07, .16, 'sine', t); },
  tusch() { this.rausch(.7, .5, 5200); [523, 659, 784].forEach(f => this.piep(f, f, .5, .2, 'sawtooth')); },
  sieg() { [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => this.piep(f, f, i === 7 ? .7 : .15, .25, 'square', [0, .13, .26, .39, .6, .78, .9, 1.05][i])); },
};
function ruettel(m) { try { navigator.vibrate && navigator.vibrate(m); } catch (e) {} }
