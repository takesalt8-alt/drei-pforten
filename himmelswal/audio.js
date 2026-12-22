'use strict';
/* Klang komplett per WebAudio erzeugt. Unter Wasser dämpft ein Tiefpass die Musik, in der Luft öffnet er sich. */
const Snd = (() => {
  let ac, master, music, sfx, lp, rev, noiseBuf, next = 0, beat = 0, on = { m: true, s: true };
  const S = { root: 50, mode: 0, inten: 0, boss: false, air: 0 };
  const PENTA = [0, 2, 4, 7, 9], PENTM = [0, 3, 5, 7, 10];
  const CH = [ // Akkorde als Halbtonschritte über dem Grundton
    [[0,7,12,16],[-3,4,9,16],[-7,5,12,14],[-5,2,7,14]],
    [[0,7,12,15],[-4,3,8,15],[-7,5,8,12],[-2,5,10,14]]
  ];
  const f = n => 440 * Math.pow(2, (n - 69) / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { ac = new C(); } catch (e) { return; }
    master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .4;
    music = ac.createGain(); music.gain.value = on.m ? .5 : 0; music.connect(lp); lp.connect(master);
    sfx = ac.createGain(); sfx.gain.value = on.s ? .8 : 0; sfx.connect(master);
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev = ac.createConvolver(); rev.buffer = ir;
    const rg = ac.createGain(); rg.gain.value = .32; rev.connect(rg); rg.connect(lp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + .1;
  }
  function tone(freq, t, dur, vol, type, out, att = .01, to) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); if (out === music) g.connect(rev);
    o.start(t); o.stop(t + dur + .05);
  }
  function noise(t, dur, vol, f0, f1, q = 1, type = 'bandpass') {
    const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noiseBuf; n.loop = true; b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    n.connect(b); b.connect(g); g.connect(sfx); n.start(t, Math.random()); n.stop(t + dur + .05);
  }
  function tick() {
    if (!ac || ac.state !== 'running') return;
    const T = ac.currentTime, tgt = 700 + S.air * 9000;
    lp.frequency.setTargetAtTime(tgt, T, .12);
    if (next < T - .5) next = T + .05;
    while (next < T + .25) {
      const bar = Math.floor(beat / 16) % 4, st = beat % 16, ch = CH[S.mode][bar], sc = S.mode ? PENTM : PENTA;
      if (st === 0) for (const [i, n] of ch.entries()) {
        tone(f(S.root + n + (i ? 0 : -12)), next, 4.6, .07, 'triangle', music, 1.1);
        tone(f(S.root + n) * 1.004, next, 4.4, .03, 'sawtooth', music, 1.4);
      }
      const p = .22 + S.inten * .5;
      if (Math.random() < p && (st % 2 === 0 || S.inten > .55)) {
        const n = sc[Math.floor(Math.random() * 5)] + 12 * (1 + Math.floor(Math.random() * 2));
        tone(f(S.root + n), next, 1.3, .055 + (st % 8 === 0 ? .03 : 0), 'sine', music, .008);
        if (S.inten > .5) tone(f(S.root + n + 12), next, .5, .012, 'triangle', music);
      }
      if (S.boss && st % 4 === 0) tone(f(S.root + ch[0] - 24), next, .55, .3, 'sine', music, .01, f(S.root + ch[0] - 26));
      if (S.boss && st % 4 === 2) tone(f(S.root + ch[0] - 12), next, .2, .05, 'sawtooth', music);
      next += S.boss ? .21 : .27; beat++;
    }
  }
  const now = () => ac.currentTime;
  const ok = () => ac && ac.state === 'running' && on.s;
  const play = {
    star(i) { const sc = S.mode ? PENTM : PENTA, n = S.root + 24 + sc[i % 5] + 12 * Math.floor(i / 5); tone(f(n), now(), 1.6, .2, 'sine', sfx, .005); tone(f(n + 12), now() + .03, 1.1, .08, 'triangle', sfx, .005); tone(f(n + 19), now() + .07, .9, .05, 'sine', sfx); },
    pick() { tone(520, now(), .3, .13, 'sine', sfx, .005, 1040); tone(1560, now() + .06, .3, .05, 'sine', sfx); },
    dash(air) { noise(now(), .35, .28, air ? 900 : 300, air ? 3400 : 900, .8); tone(air ? 220 : 110, now(), .25, .14, 'sine', sfx, .01, air ? 480 : 260); },
    splash(v) { noise(now(), .5 + v * .4, .16 + v * .4, 2600, 380, .5); tone(120, now(), .3, .22 * v, 'sine', sfx, .005, 48); },
    out(v) { noise(now(), .4, .1 + v * .24, 700, 4200, .6); },
    clean() { tone(660, now(), .35, .1, 'sine', sfx, .01, 990); tone(990, now() + .08, .4, .07, 'sine', sfx, .01, 1320); },
    bounce() { tone(180, now(), .4, .26, 'sine', sfx, .005, 520); tone(360, now() + .03, .3, .08, 'triangle', sfx, .005, 900); },
    lantern() { tone(784, now(), .8, .11, 'triangle', sfx, .005); tone(1175, now() + .07, .8, .08, 'sine', sfx, .005); },
    ice() { noise(now(), .45, .5, 5200, 900, 1.4); noise(now() + .05, .3, .3, 7000, 2500, 3); },
    thud() { tone(140, now(), .25, .34, 'sine', sfx, .004, 60); },
    lose() { tone(420, now(), .6, .16, 'triangle', sfx, .01, 120); },
    kill() { noise(now(), .5, .22, 1500, 200, .8); tone(200, now(), .5, .16, 'sawtooth', sfx, .01, 60); },
    bolt() { noise(now(), 1.2, .6, 3000, 90, .4, 'lowpass'); },
    roar() { tone(74, now(), 1.4, .4, 'sawtooth', sfx, .15, 38); noise(now(), 1.3, .22, 240, 90, 1.2); },
    bossHit() { tone(880, now(), 1, .2, 'triangle', sfx, .004, 220); noise(now(), .6, .4, 2400, 200, .6); },
    song() { const t = now(); tone(196, t, 1.5, .13, 'sine', sfx, .3, 294); tone(294, t + 1.2, 1.8, .12, 'sine', sfx, .3, 175); },
    mama() { const t = now(); tone(98, t, 2.4, .2, 'sine', sfx, .5, 147); tone(147, t + 2, 2.6, .18, 'sine', sfx, .5, 82); },
    done() { const sc = S.mode ? [0,3,7,12,15,19] : [0,4,7,12,16,19]; sc.forEach((n, i) => { tone(f(S.root + 12 + n), now() + i * .11, 2.6, .13, 'sine', sfx, .01); tone(f(S.root + 24 + n), now() + i * .11 + .02, 1.6, .04, 'triangle', sfx, .01); }); },
    tap() { tone(620, now(), .12, .08, 'sine', sfx, .004, 780); },
    aur() { [0,7,12].forEach((n, i) => tone(f(S.root + 24 + n), now() + i * .06, 1.4, .05, 'sine', sfx, .08)); },
    warn() { tone(330, now(), .2, .1, 'square', sfx, .01); tone(330, now() + .25, .2, .1, 'square', sfx, .01); }
  };
  return {
    init, tick, S,
    p(name, a) { if (ok()) play[name](a); },
    set(k, v) { on[k] = v; if (ac) (k === 'm' ? music : sfx).gain.setTargetAtTime(v ? (k === 'm' ? .5 : .8) : 0, ac.currentTime, .05); },
    pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
  };
})();
