// Alle Geräusche entstehen per WebAudio, es gibt keine Tondateien.
const Ton = {
  an: true, ctx: null,
  start() { // muss aus einem Fingertipp kommen
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: auch bei Stummschalter
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch (e) { this.ctx = null; }
  },
  piep(f0, f1, dauer, laut, form = 'sine', wann = 0) {
    if (!this.an || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + wann, o = c.createOscillator(), g = c.createGain();
    o.type = form;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dauer);
    g.gain.setValueAtTime(laut, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dauer);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dauer + .02);
  },
  tick(hoch) { this.piep(hoch ? 1900 : 1350, hoch ? 900 : 650, .045, .5, 'triangle'); this.piep(hoch ? 420 : 320, 160, .06, .4); },
  weiter() { this.piep(420, 880, .12, .22, 'triangle'); },
  zurueck() { this.piep(600, 260, .16, .22, 'triangle'); },
  bumm() {
    if (!this.an || !this.ctx) return;
    const c = this.ctx, t = c.currentTime, n = Math.floor(c.sampleRate * 1.3);
    const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = 'lowpass';
    f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.1);
    g.gain.value = .9;
    s.connect(f).connect(g).connect(c.destination); s.start(t);
    this.piep(170, 32, .8, .9);
    for (let i = 0; i < 5; i++) this.piep(300 - i * 30, 90, .09, .25, 'square', .45 + i * .11);
  },
  sieg() { [523, 659, 784, 1047].forEach((f, i) => this.piep(f, f, i === 3 ? .6 : .16, .25, 'triangle', i * .14)); },
};
function ruettel(m) { try { navigator.vibrate && navigator.vibrate(m); } catch (e) {} }
