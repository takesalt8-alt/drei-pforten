// Rostlicht: Start, Ablauf, Hauptschleife
import * as THREE from '../vendor/three.module.min.js';
import { G, DIFFS } from './state.js';
import { loadSave, store } from './save.js';
import { gfx, U, flushLights, light } from './gfx.js';
import { fx } from './fx.js';
import { audio, prepare, unlock, suspend, resume, volumes, music, play, muffle } from './audio.js';
import { initInput, resetInput, ctl, inp, lockMouse, freeMouse, isLocked } from './input.js';
import { Player } from './player.js';
import { Level } from './level.js';
import { LEVELS, SCENES } from './levels.js';
import { hud } from './hud.js';
import { ui, standalone } from './ui.js';
import { Enemy, getMat } from './enemies.js';
import { warmBots } from './bots.js';
import { clamp, damp, fmtTime, hyp } from './util.js';
const fade = document.getElementById('fade'); const wait = ms => new Promise(r => setTimeout(r, ms));
const game = {
  busy: false,
  autoQ() { const m = matchMedia('(pointer:coarse)').matches, c = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4; if (!m) return 'high'; if (c <= 4 && mem <= 3) return 'low'; return 'mid'; },
  async load(def, opt = {}, run = null) {
    G.level?.dispose(); G.level = null; G.enemies = []; G.shots = []; G.bombs = []; G.marks = []; G.picks = []; G.tokens = 0; G.boss = null; G.shake = 0; G.slowT = 0; G.useT = 0; fx.bolts = []; fx.rail = null; fx.lits = []; fx.shocks = []; G.bus.m = G.keepBus ? Object.fromEntries(Object.entries(G.keepBus).map(([k, v]) => [k, v.slice()])) : G.bus.m; resetInput(); U.uPow.value.set(1, 1, 1); G.diff = DIFFS[G.save.diff]; G.player.reset(); G.player.hideVm = false; const L = new Level(def, opt); G.level = L; L.load(run); G.player.camera(0.001); L.cull(); return L;
  },
  async go(def, opt, run) { // mit Blende
    if (this.busy) return; this.busy = true; fade.classList.add('on'); hud.show(false); await wait(360); ui.hide(); G.mode = 'load'; try { await this.load(def, opt, run); } finally { this.busy = false; } hud.reset(); if (!def.endless && !run) G.level.gap = 3.2; G.mode = 'game'; G.paused = false; ctl.active = true; hud.show(true); music.stop(); music.start(def.music); muffle(0); this.fullscreen(); lockMouse(); await wait(60); fade.classList.remove('on'); if (!def.endless && !run) { hud.big(def.name, `Level ${def.no} · ${def.area}`); } if (matchMedia('(orientation:portrait) and (max-width:900px)').matches) this.pause();
  },
  start(n) { G.save.run = null; store(); return this.go(LEVELS[n - 1], {}, null); },
  startEndless(m) { return import('./levels.js').then(q => this.go(q.ARENA(m), { map: m }, null)); },
  resume() { const r = G.save.run; if (!r) return ui.menu(); G.save.diff = r.diff; return this.go(LEVELS[r.lv - 1], {}, r); },
  retry() { const L = G.level; if (L.def.endless) return this.go(L.def, L.opt, null); const r = G.save.run; return r && r.lv === L.no ? this.go(L.def, {}, r) : this.go(L.def, {}, null); },
  pause() { if (G.mode !== 'game' || G.paused || G.player.dead || G.level.done || this.busy) return; G.paused = true; ctl.active = false; resetInput(); freeMouse(); hud.show(false); muffle(1); ui.pause(); },
  unpause() { ui.hide(); G.paused = false; ctl.active = true; hud.show(true); muffle(0); lockMouse(); last = performance.now(); },
  async toMenu() { if (this.busy) return; this.busy = true; fade.classList.add('on'); hud.show(false); await wait(360); this.busy = false; G.paused = false; await this.menuScene(); ui.menu(); fade.classList.remove('on'); },
  async menuScene() { G.mode = 'menu'; ctl.active = false; freeMouse(); muffle(0); await this.load(SCENES.menu, {}, null); G.player.hideVm = true; music.start('menu'); const L = G.level; for (const [t, x, z, y] of [['koloss', 14.6, 10.8, -40], ['schrapper', 12.6, 12.6, -20], ['nieter', 16.6, 12.4, -50]]) { const e = new Enemy(t, x * 2, 0, z * 2, { sleep: true }); e.yaw = y * Math.PI / 180; e.show = true; L.show = (L.show || []).concat(e); } },
  creditsMusic() { music.start('ende'); music.want = 1; },
  finish() { // Level geschafft
    const L = G.level, s = G.save, n = L.no; L.banked = (L.banked || 0) + L.scrap; s.scrap += L.scrap; const got = L.banked; L.scrap = 0; const o = s.levels[n]; const rec = !!o && L.time < o.time; if (!o || rec) s.levels[n] = { time: L.time, kills: L.kills, total: L.total, diff: s.diff }; s.secrets[n] = [...new Set([...(s.secrets[n] || []), ...L.foundS])]; s.unlocked = Math.max(s.unlocked, Math.min(6, n + 1)); s.run = null; const last = n === LEVELS.length; if (last) s.finished = true; store(); return { no: n, name: L.def.name, time: L.time, kills: L.kills, total: Math.max(L.kills, L.total), sec: L.foundS.size, secT: L.secrets.length, scrap: got, rec, last };
  },
  fullscreen() { if (!G.touch || standalone()) return; const e = document.documentElement; if (e.requestFullscreen && !document.fullscreenElement) e.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); },
  step(dt) { // reine Simulation, auch für Tests
    G.time += dt; U.uTime.value = G.time; G.player.update(dt); G.level.update(dt); G.player.camera(dt); fx.update(dt, G.world, gfx.cam.position);
  }
};
let last = 0;
function menuCam(dt) { const c = gfx.cam, t = G.time * .12; G.menuT = (G.menuT || 0) + dt; const asp = clamp(innerWidth / innerHeight, 1.2, 2.4); c.position.set(18.6 + Math.sin(t) * 1.1, 2 + Math.sin(t * .7) * .25, 31.4 + Math.cos(t * .8) * .7); c.rotation.order = 'YXZ'; c.rotation.set(-.02 + Math.sin(t * 1.1) * .012, -.2 - (asp - 1.2) * .0 + Math.sin(t * .6) * .035, 0); c.updateMatrixWorld(true); gfx.vfov = 50; gfx.hurt = 0; gfx.ca = 0; for (const e of G.level.show || []) { e.age += dt; e.state = 'sleep'; if (e.type === 'koloss') { e.state = 'go'; e.st = 0; } e.pose(dt, 0); fx.shadow(e.x, .02, e.z, e.r * 1.5, .6); } U.uPow.value.setScalar(.86 + Math.sin(G.time * 9) * .02 + (Math.sin(G.time * .9) > .97 ? -.3 : 0)); }
function frame(now) {
  requestAnimationFrame(frame); let dt = (now - last) / 1000; last = now; if (document.hidden) return; G.realDt = dt; const ms = dt * 1000; dt = clamp(dt, 0, .05); music.update(dt); if (G.freeze) return;
  if (G.mode === 'load' || !G.level) return; const p = G.player;
  if (G.mode === 'menu') { G.time += dt; U.uTime.value = G.time; for (const f of G.level.anim) f(dt); menuCam(dt); fx.update(dt, G.world, gfx.cam.position); }
  else if (!G.paused) {
    let k = 1; if (G.slowT > 0) { G.slowT -= dt; k = .35; } if (p.dead) k = .45; if (G.level.done && G.level.doneT < 1) k = .5; const n = dt > .026 ? 2 : 1; for (let i = 0; i < n; i++) game.step(dt * k / n); hud.update(dt); const c = gfx.cam.position; audio.lx = c.x; audio.ly = c.y; audio.lz = c.z; audio.lyaw = p.yaw;
    if (p.dead && p.deadT > 1.1 && !G.overlay) { G.overlay = true; G.save.stats.deaths++; ctl.active = false; freeMouse(); hud.show(false); muffle(1); if (G.level.def.endless) G.level.def.over(G.level); store(); ui.dead(); }
    if (G.level.done && G.level.doneT > 1.6 && !G.overlay) { G.overlay = true; ctl.active = false; freeMouse(); hud.show(false); const r = game.finish(); ui.result(r); }
    gfx.adapt(ms);
  } else { fx.halos && fx.update(0, null, gfx.cam.position); }
  if (!p.dead && !G.level.done) G.overlay = false; flushLights(gfx.cam.position); fx.flush(); gfx.render();
}
async function boot() {
  const S = loadSave(); G.save = S; G.set = S.settings; G.diff = DIFFS[S.diff]; G.touch = matchMedia('(pointer:coarse)').matches; audio.music = G.set.music; audio.sfx = G.set.sfx;
  gfx.init(document.getElementById('game')); gfx.setQuality(G.set.quality === 'auto' ? game.autoQ() : G.set.quality); gfx.auto = G.set.autores; fx.init(gfx.scene); G.chunkMat = getMat(); G.player = new Player(); fx.onclank = (P, v) => { if (Math.random() < .5) play('klirr', .22 * v, 1, [P.x, P.y, P.z], .05); };
  initInput(document.getElementById('hud')); hud.init(); ui.init(game); G.bombs = []; G.marks = []; G.keepBus = Object.fromEntries(Object.entries(G.bus.m).map(([k, v]) => [k, v.slice()]));
  await prepare(p => __load(.5 + p * .32, 'Geräusche werden gestimmt …')); __load(.84, 'Maschinen werden geweckt …'); await wait(0); await game.menuScene();
  // Shader vorab übersetzen
  const warm = warmBots(G.chunkMat); warm.position.set(24, 1, 20); gfx.scene.add(warm); fx.sparks(24, 1, 20, 0, 1, 0, 3); fx.smoke(24, 1, 20, 2); fx.decal(24, .1, 20, 0, 1, 0, .1); G.player.vm.visible = true; __load(.93, 'Licht an …'); await wait(0); try { gfx.r.compile(gfx.scene, gfx.cam); } catch (e) { /* egal */ } menuCam(.01); fx.update(.016, G.world, gfx.cam.position); fx.flush(); gfx.render(); gfx.scene.remove(warm); __load(1);
  ctl.onpause = () => game.pause(); document.getElementById('pause').addEventListener('click', () => game.pause());
  const un = () => { unlock(); }; for (const e of ['touchend', 'mousedown', 'keydown', 'click']) document.addEventListener(e, un, { passive: true, capture: true });
  const vis = () => { if (document.hidden) { game.pause(); store(); suspend(); } else { if (audio.ctx) resume(); last = performance.now(); } }; document.addEventListener('visibilitychange', vis); addEventListener('pagehide', () => { game.pause(); store(); suspend(); }); addEventListener('blur', () => { if (!G.noBlur) game.pause(); });
  let rt; const rs = () => { clearTimeout(rt); rt = setTimeout(() => { gfx.resize(); hud.layout(); scrollTo(0, 0); if (matchMedia('(orientation:portrait) and (max-width:900px)').matches) game.pause(); }, 120); }; addEventListener('resize', rs); addEventListener('orientationchange', rs); visualViewport?.addEventListener('resize', rs);
  gfx.onslow = () => { if (G.set.quality !== 'auto') return; const n = gfx.qk === 'high' ? 'mid' : gfx.qk === 'mid' ? 'low' : null; if (n) { gfx.setQuality(n); hud.toast('Grafik angepasst: ' + (n === 'mid' ? 'Mittel' : 'Niedrig')); } }; gfx.onlost = () => game.pause();
  ui.menu(); last = performance.now(); requestAnimationFrame(frame); const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 520);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !location.search.includes('nosw')) navigator.serviceWorker?.register('sw.js').catch(() => {});
}
G.game = game; window.ROST = { G, game, gfx, fx, inp, U, THREE, LEVELS, audio, ui, hud, music }; boot().catch(e => { console.error(e); __fail('Start fehlgeschlagen: ' + e.message); });
void volumes; void light; void damp; void fmtTime; void hyp; void isLocked;
