import * as T from '../vendor/three.module.min.js';
import { Course } from './course.js';
import { TRACKS, THEMES } from './tracks.js';
import { Player, judge } from './player.js';
import { World } from './world.js';
import { Skier } from './skier.js';
import { Fx } from './fx.js';
import { input, poll } from './input.js';
import { save, store } from './save.js';
import * as snd from './audio.js';
import * as ui from './ui.js';
import { clamp, clock, damp, dez, lerp, smooth, wrap } from './util.js';
const { $ } = ui, play = snd.play, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

const R = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.16;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .15, 3000), world = new World(scene, R), skier = new Skier(scene), ghost = new Skier(scene, true), fx = new Fx(scene);
skier.suit(save.anzug); ghost.show(false);

let st = 'menu', sel = clamp(save.wahl, 0, TRACKS.length), def, course, p, g = {}, shake = 0, acc = 0, T0 = 0, look = V(), fwd = V(0, 0, -1), fov = 60, end = 0;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const state = s => { st = s; document.body.dataset.st = s; };
// Auflösung passt sich der Bildrate an
let q = 1, qt = 0, qn = 0; const maxDpr = () => Math.min(devicePixelRatio || 1, save.set.grafik == 'niedrig' ? 1 : save.set.grafik == 'hoch' ? 2 : 1.75);
const size = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(maxDpr() * q); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
const gfx = () => { const m = save.set.grafik == 'niedrig' ? 1024 : 2048, s = world.sun.shadow; if (s.mapSize.x != m) { s.mapSize.set(m, m); s.map?.dispose(); s.map = null; } q = 1; size(); };
addEventListener('resize', size); gfx();

function load(i) {
  def = ui.ALL[i]; course = new Course(def); world.load(course, THEMES[def.theme]); fx.reset(world.th); p = new Player(course, event); p.free = freeSpot; p.reset(-2.2, 0); p.vx = p.vs = 0; world.update(0, cam, p.s, p.y, p.x, 99);
}
const freeSpot = (x, s) => { let bx = x, bd = -1; const w = course.at(s).w * .75; for (let i = 0; i < 9; i++) { const q = course.cx(s) + (i / 4 - 1) * w; let d = 9; for (const l of [0, 1, -1]) for (const o of course.ob[Math.floor(s / 40) + l] || []) if (!o.gone && o.t != 'm' && o.s > s - 2 && o.s < s + 26) d = Math.min(d, Math.abs(o.x - q)); d -= Math.abs(q - x) * .1; if (d > bd) { bd = d; bx = q; } } return bx; };

function toMenu(i = sel) { sel = i; save.wahl = i; store(); ui.close(); ui.tip(''); load(i); ghost.show(false); skier.cheer = 0; state('menu'); ui.menu(sel); snap = true; }
function start() {
  if (!ui.open(sel)) return; snd.unlock(); ui.close(); load(sel); const b = save.best[def.id]; $('pops').innerHTML = ''; end = 0;
  g = { t: 0, raw: 0, miss: 0, bonus: 0, gate: 0, streak: 0, vmax: 0, cd: 2.9, n: 4, rec: [], sp: [], q: 1, best: b, tricks: 0, av: -46, gt: 0 }; ghost.show(false); state('count'); snap = true; skier.cheer = 0; document.body.classList.toggle('lawine', !!def.endless); document.body.classList.toggle('links', save.set.links); hud(true);
  if (def.endless) ui.tip('Die Lawine kommt von hinten. Tricks bringen dir Vorsprung.', 5000); else if (!save.tipp) ui.tip(input.touch ? 'Links ziehen lenkt, nach vorn geht in die Hocke. Rechts tippen springt.' : 'Pfeiltasten oder WASD lenken, ↑ Hocke, ↓ bremsen, Leertaste springt.', 7000);
}
const give = (b, name, cls = '') => { b = Math.round(b * 10) / 10; if (def.endless) { g.av -= b * 13; ui.pop(name, `+${Math.round(b * 13)} m`, cls); } else { g.bonus += b; g.t -= b; ui.pop(name, `−${dez(b)} s`, cls); } };

function event(e, d) {
  if (e == 'jump') play.jump(); if (e == 'flip') play.flip(); if (e == 'net') { play.net(); shake = .35; }
  if (e == 'land') {
    if (d.t > .3) { play.land(clamp(d.hit / 14)); fx.burst(p.x, p.y, -p.s, 10 + d.hit * 2 | 0, 2.5 + d.hit * .25, .35, p.vx * .5, -p.vs * .5); shake = Math.max(shake, d.hit * .022); }
    const j = judge(d); if (j.b && st == 'run') { g.tricks++; give(j.b, j.name, j.b >= 1.4 ? 'top' : ''); play.trick(j.b); }
  }
  if (e == 'crash') { play.crash(); shake = 1; fx.burst(p.x, p.y + .3, -p.s, 90, 8, .5, p.vx * .4, -p.vs * .4); fx.throwSkis(skier.L[0].ski.geometry, skier.m.ski, p); g.streak = 0; if (st == 'run') ui.pop(d.why || 'Sturz', '', 'bad'); }
}
function finish() {
  state('end'); g.end = 0; play.finish(); skier.cheer = 1; ghost.show(false); save.tipp = 1; const t = Math.round(g.t * 100) / 100, old = save.best[def.id]?.t, rec = old === undefined || t < old, m = ui.medal(def, t), pts = ui.points(); let news = '';
  if (rec) save.best[def.id] = { t, sp: g.sp, rec: g.rec }; const i = TRACKS.indexOf(def); if (i + 2 > save.frei && i + 1 < TRACKS.length) { save.frei = i + 2; news = `Neue Piste frei: ${TRACKS[i + 1].name}.`; }
  const now = ui.points(); if (now > pts && [3, 6, 9, 12, 15].some(n => pts < n && now >= n)) news += ' Neuer Anzug verfügbar.'; store(); hud(true);
  end = 1.9; g.show = () => { if (m >= 0) play.medal(m); ui.result(def, { t, raw: g.raw, miss: g.miss, gates: course.gates.length, bonus: g.bonus, vmax: g.vmax, medal: m, rec, old, news, nx: i + 1 < TRACKS.length }, { re: start, me: () => toMenu(), nx: () => { sel = i + 1; start(); } }); };
}
function buried() { state('end'); play.buried(); shake = 1.2; const m = Math.floor(p.s), rec = m > save.lawine; if (rec) save.lawine = m; store(); p.crash('Verschüttet'); p.free = null; g.dead = 1; end = 1.5; g.show = () => ui.buried({ m, rec, raw: g.raw, tricks: g.tricks, vmax: g.vmax }, { re: start, me: () => toMenu() }); }
const pause = () => { if (st == 'run' || st == 'count') { g.was = st; state('pause'); snd.quiet(true); const o = { go: resume, re: start, me: () => { snd.quiet(false); toMenu(); }, op: () => ui.options(() => ui.pause(o), change) }; o.re = () => { snd.quiet(false); start(); }; ui.pause(o); } else if (st == 'pause') resume(); };
const resume = () => { ui.close(); snd.quiet(false); state(g.was); last = performance.now(); };
const change = k => { snd.volume(); if (k == 'grafik') gfx(); document.body.classList.toggle('links', save.set.links); };

// Hindernisse, Tore, Schneemänner
function checks(ps) {
  for (const o of world.near2(p.s)) {
    const dx = p.x - o.x, ds = p.s - o.s, d = Math.hypot(dx, ds), r = o.r + .28, hgt = p.y - course.ground(o.x, o.s);
    if (o.t == 'm') { if (d < r + .35 && hgt < 2.1) { world.smash(o); fx.burst(o.x, p.y + .8, -o.s, 60, 6, .45, p.vx * .5, -p.vs * .5); play.man(); shake = Math.max(shake, .25); give(.5, 'Schneemann'); } continue; }
    if (d < r && hgt < (o.t == 't' ? 4.5 : .8 * o.z) && !p.down && !p.safe) { const n = d || 1; p.x += dx / n * (r - d); p.vx = p.vx * .3 + dx / n * 3; p.vs *= .25; p.crash(o.t == 't' ? 'Baum erwischt' : 'Fels erwischt'); return; }
    if (!o.near && ps < o.s && p.s >= o.s && Math.abs(dx) < r + 1.05 && p.speed > 15 && !p.down && hgt < 3) { o.near = 1; give(.2, 'Knapp vorbei'); play.near(); }
  }
  const G = course.gates[g.gate];
  if (G && p.s >= G.s) {
    g.gate++; const d = Math.abs(p.x - G.x); if (d < G.hw + .35) { if (d > G.hw - .4 && world.hitGate(p.x, p.s, p.speed)) play.pole(); play.gate(g.streak++); if (!p.air && !p.down) { const k = 1 + .5 / Math.max(p.speed, 6); p.vx *= k; p.vs *= k; } }
    else { g.miss++; g.t += 1.5; g.streak = 0; play.miss(); ui.pop('Tor verpasst', '+1,5 s', 'bad'); if (d < G.hw + 1.6) world.hitGate(p.x, p.s, p.speed); }
  }
}
const REC = .1;
function sim(dt, i) {
  const ps = p.s; p.step(dt, i); if (st != 'run') return; g.raw += dt; g.t += dt; g.vmax = Math.max(g.vmax, Math.round(p.speed * 3.6)); checks(ps); if (st != 'run') return;
  if (def.endless) {
    course.ensure(p.s + 620); g.av += (15.5 + 13.5 * (1 - Math.exp(-g.raw / 95))) * dt; g.av = Math.max(g.av, p.s - 80); g.gap = p.s - g.av; if (g.gap < 1) buried();
  } else {
    if (g.raw >= g.rec.length * REC) g.rec.push([Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.s * 100), Math.round(wrap(p.yaw + p.spin) * 100), Math.round(p.lean * 50), Math.round(p.flip * 50), (p.air ? 1 : 0) + (p.tuck > .5 ? 2 : 0) + (p.down ? 4 : 0)]);
    if (g.q < 4 && p.s > course.L * g.q / 4) { g.sp.push(g.t); const b = g.best?.sp?.[g.q - 1]; if (b !== undefined) { const d = g.t - b; ui.pop('Zwischenzeit', (d < 0 ? '−' : '+') + dez(Math.abs(d), 2), d < 0 ? 'good' : 'bad'); } g.q++; }
    if (p.s >= course.L) finish();
  }
}
const GS = { x: 0, y: 0, s: 0, yaw: 0, spin: 0, pitch: -.3, roll: 0, lean: 0, crouch: 0, tuck: 0, brake: 0, v: 20 };
function ghostAt(t, dt) {
  const r = g.best?.rec; if (!r || !save.set.geist || t / REC >= r.length - 1) return ghost.show(false); const f = t / REC, i = Math.floor(f), k = f - i, a = r[i], b = r[i + 1], L = (n, d) => lerp(a[n], b[n], k) / d; ghost.show(true);
  GS.x = L(0, 100); GS.y = L(1, 100); GS.s = L(2, 100); GS.yaw = a[3] / 100 + wrap((b[3] - a[3]) / 100) * k; GS.lean = L(4, 50); GS.flip = Math.abs(b[5] - a[5]) > 150 ? a[5] / 50 : L(5, 50); GS.air = !!(a[6] & 1); GS.tuck = a[6] & 2 ? 1 : 0; GS.pitch = damp(GS.pitch, Math.atan2((b[1] - a[1]), Math.max(20, b[2] - a[2])), 8, dt); ghost.update(dt, GS);
  const d = Math.hypot(GS.x - p.x, GS.s - p.s); ghost.m.jacket.opacity = .36 * smooth(1, 4.5, d + (GS.s < p.s ? -2.5 : 0)); 
}

// Kamera
let snap = true; const cp = V(), ct = V(), pp = V();
function camera(dt) {
  const port = cam.aspect < .8, v = p.speed; let want, tgt, F;
  if (st == 'menu') { const a = T0 * .1, y = course.h(p.x, p.s); const k = port ? 1.25 : 1; want = V(p.x + 2.35 * k + Math.sin(a) * .35, y + 1.75 + Math.sin(a * 1.7) * .08, -p.s + 3.5 * k); const flat = innerHeight < 460; tgt = V(p.x + (port ? -1.75 : -1.5), y + (port ? -.35 : flat ? .1 : .4), -p.s - 3); F = port ? 58 : flat ? 50 : 46; }
  else if (st == 'end' && !g.dead) { g.end += dt; const a = .35 + g.end * .16, r = 5.4; want = V(p.x + Math.sin(a) * r, 0, -p.s - Math.cos(a) * r); want.y = Math.max(p.y + 1.9, course.h(want.x, -want.z) + 1.1); const side = port ? 0 : 1.9 * smooth(1.2, 2.4, g.end); tgt = V(p.x + Math.cos(a) * -side, p.y + (port ? -.2 : 1), -p.s - Math.sin(a) * side); F = 50; }
  else {
    const d = course.dcx(p.s + 6), w = V(lerp(d, p.vx / Math.max(p.vs, 4), .45), 0, -1).normalize(); if (snap) fwd.copy(w); fwd.lerp(w, 1 - Math.exp(-3.6 * dt)).normalize(); const D = (port ? 6.9 : 5.7) + v * .035, sl = course.at(p.s).g, high = (port ? 2.5 : 2.05) + (p.air ? .5 : 0);
    want = V(p.x - fwd.x * D, p.y + sl * D + high, -p.s - fwd.z * D); want.y = Math.max(want.y, course.h(want.x, -want.z) + 1.1); tgt = V(p.x + fwd.x * 9, p.y - sl * 9 * .82 + (port ? .1 : .75), -p.s + fwd.z * 9); F = (port ? 66 : 58) + smooth(10, 34, v) * 17;
    if (def.endless && g.raw < .01 && st == 'count') { const k = smooth(1.9, .9, g.cd); want.lerp(V(p.x + 3.2, p.y + 1.6, -p.s - 6.5), 1 - k); tgt.lerp(V(p.x - 1, p.y + 2.4, -p.s + 12), 1 - k); }
  }
  if (st == 'end' && !g.dead) { const d = V(p.x, p.y, -p.s).sub(pp); cp.add(d); ct.add(d); } pp.set(p.x, p.y, -p.s);
  if (snap) { cp.copy(want); ct.copy(tgt); fov = F; snap = false; } else { const k = st == 'run' ? 1 : 0; cp.x = damp(cp.x, want.x, k ? 9 : 3.5, dt); cp.z = damp(cp.z, want.z, k ? 24 : 3.5, dt); cp.y = damp(cp.y, want.y, k ? p.air ? 7 : 14 : 3.5, dt); ct.x = damp(ct.x, tgt.x, k ? 9 : 4, dt); ct.y = damp(ct.y, tgt.y, k ? 10 : 4, dt); ct.z = damp(ct.z, tgt.z, k ? 24 : 4, dt); }
  if (st != 'menu') { const m = course.h(cp.x, -cp.z) + .8; if (cp.y < m) cp.y = m; }
  fov = damp(fov, F, 3, dt); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(cp); cam.lookAt(ct); shake = damp(shake, 0, 5, dt);
  if (save.set.wackeln && !calm) { const near = def.endless && st == 'run' ? smooth(35, 4, g.gap || 50) * .35 : 0, k = shake * .16 + near * .12 + smooth(22, 36, st == 'run' ? v : 0) * .012; cam.position.x += Math.sin(T0 * 47) * k; cam.position.y += Math.sin(T0 * 59 + 1) * k; cam.rotateZ(Math.sin(T0 * 41) * k * .12 - (st == 'run' ? p.lean * .035 : 0)); }
  fx.camP = cam.position;
}
// Staub und Spuren an den Ski
let em = 0;
function trails(dt) {
  if (p.down || p.air) { fx.track(0, null); fx.track(1, null); return; } const v = p.speed, c = Math.cos(p.yaw), s = Math.sin(p.yaw), slip = clamp(p.slip * 2);
  for (const k of [0, 1]) { const o = (k ? .17 : -.17), x = p.x + c * o - s * .5, z = -p.s + s * o + c * .5; fx.track(k, x, course.h(x, -z), z, .05 + slip * .13 + p.brake * .1 + (p.off > 0 ? .05 : 0)); }
  const amt = v < 3 ? 0 : clamp(v / 22) * (p.off > 0 ? 95 : 14 + 150 * clamp(p.load * .55 + Math.abs(p.lean) * .3)) * (p.ice > .5 ? .35 : 1); em += amt * dt; const sd = -Math.sign(p.lean || (Math.random() - .5));
  while (em > 1) { em--; const o = sd * .2, r = Math.random() - .5, f = r * 1.5 - .5, hard = clamp(p.load + Math.abs(p.lean)); fx.puff(p.x + c * o + s * f, p.y + .06, -p.s + s * o - c * f, p.vx * .45 + c * sd * (1 + Math.random() * 5 * hard) + r, .7 + Math.random() * (1.2 + 3 * hard), -p.vs * .45 + s * sd * (1 + Math.random() * 5 * hard) + r, .12 + Math.random() * .3, .35 + Math.random() * .5, .75, 2.4); }
}
let hv = '';
function hud(force) {
  const e = def.endless, m = e ? Math.max(0, Math.floor(p.s)) + ' m' : clock(Math.max(0, g.t)), sp = Math.round(p.speed * 3.6), k = m + sp; if (k == hv && !force) return; hv = k; $('clock').textContent = m; $('speed').firstChild.textContent = sp; if (e) { const gap = g.gap ?? 46; $('gap').style.setProperty('--g', clamp(gap / 80)); $('gapt').textContent = Math.max(0, Math.round(gap)) + ' m'; $('gap').classList.toggle('hot', gap < 22); } else $('prog').style.setProperty('--p', clamp(p.s / course.L));
}
let tips = 0;
function coach() { // Hinweise nur bei der ersten Abfahrt
  if (save.tipp || def.endless || st != 'run') return; const k = course.kick[Math.floor((p.s + 45) / 60)]?.[0]; if (tips < 1 && p.s > 130) { tips = 1; ui.tip('Fahr durch alle Tore. Jedes verpasste kostet 1,5 Sekunden.'); } if (tips < 2 && k && k.s - p.s < 45 && k.s > p.s) { tips = 2; ui.tip(input.touch ? 'Schanze! In der Luft seitlich halten dreht dich, neu nach vorn oder hinten macht einen Salto.' : 'Schanze! In der Luft drehen ← →, Salto mit ↑ oder ↓.', 5000); }
}

let last = performance.now(); const NO = { x: 0 }, STEP = 1 / 120;
function frame(now) {
  requestAnimationFrame(frame); let dt = clamp((now - last) / 1000, 0, .1); last = now; if (window.__dt) dt = window.__dt; tick(dt); R.render(scene, cam);
  if (save.set.grafik == 'auto' && document.visibilityState == 'visible') { qt += dt; if (++qn >= 50) { const m = qt / qn; if (m > 1 / 42 && q > .55) { q = Math.max(.55, q * .86); size(); } else if (m < 1 / 57 && q < 1 && st == 'menu') { q = Math.min(1, q * 1.08); size(); } qt = qn = 0; } }
}
function tick(dt) {
  T0 += dt; const i = window.__bot ? window.__bot(p, course, g) : poll();
  if (st == 'pause') return;
  if (st == 'count') { g.cd -= dt; const n = Math.ceil(g.cd / .8); if (n != g.n && n < 4) { g.n = n; const c = $('count'); c.textContent = n > 0 ? n : 'Los!'; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); play.beep(n <= 0); } if (g.cd <= 0) { state('run'); const d = Math.atan(course.dcx(0)); p.vx = Math.sin(d) * 5; p.vs = Math.cos(d) * 5; acc = 0; } }
  if (st == 'run' || st == 'end') {
    let k = i; if (st == 'end') { const c = course.cx(p.s + 9); k = { x: clamp((Math.atan2(c - p.x, 9) - p.yaw) * 3, -1, 1), down: p.speed > 4 || p.s > course.L + 30 }; if (p.speed < 1.2 && !p.down) { p.vx = p.vs = 0; k = null; } if (g.dead && p.downT > 1.2) k = null; }
    if (k) { acc += dt; while (acc >= STEP) { acc -= STEP; sim(STEP, k); if (st == 'end' && k === i) break; } } trails(dt);
    if (def.endless) { if (g.dead) g.av += 22 * dt; fx.avalanche(dt, course, Math.min(g.av, p.s + 14), T0); }
    if (end > 0 && (end -= dt) <= 0) g.show();
  } else if (st == 'count' && def.endless) { g.av = lerp(-60, -46, 1 - g.cd / 2.9); fx.avalanche(dt, course, g.av, T0); }
  p.push = st == 'run' && g.raw < 1.1 ? .001 + g.raw : 0; p.cheer = st == 'end' && !g.dead && p.speed < 5; p.look = st == 'run' ? wrap(Math.atan(course.dcx(p.s + 14)) - p.yaw) * .5 : 0; if (p.safe > 0 && !p.down) skier.root.visible = Math.sin(T0 * 34) > -.3; else skier.root.visible = true;
  skier.update(dt, p); if (st == 'run' && !def.endless) ghostAt(g.raw, dt); coach();
  camera(dt); world.update(dt, cam, p.s, p.y, p.x); fx.update(dt, innerHeight * R.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)), course); if (st == 'run' || st == 'end') hud();
  $('white').style.opacity = def.endless && (st == 'run' || g.dead) ? g.dead ? clamp(p.downT * 1.1) * .92 : smooth(16, 1, g.gap ?? 50) * .5 : 0;
  snd.run(p.speed, p.load, p.air, def.endless && st != 'menu' ? smooth(80, 5, g.gap ?? 60) : 0, { morgen: 3, schnee: 0, abend: 5, nacht: -2, sturm: -4, lawine: 2 }[def.theme], st == 'run');
}

input.on('pause', () => pause()); input.on('restart', () => { if (['run', 'count'].includes(st) || st == 'end' && end <= 0) start(); }); input.on('ok', () => { if (st == 'menu' && !$('ui').className) start(); });
const go = d => { if (st == 'menu' && !$('ui').className) { play.click(); toMenu((sel + d + ui.ALL.length) % ui.ALL.length); } }; input.on('left', () => go(-1)); input.on('right', () => go(1));
$('signs').onclick = e => { const b = e.target.closest('button'); if (b) { snd.unlock(); play.click(); toMenu(+b.dataset.i); $('signs').children[sel].focus(); } };
ui.bind({ 'b-go': start, 'b-pause': pause, 'b-opt': () => { snd.unlock(); ui.options(() => { }, change); }, 'b-help': () => ui.help(() => { }), 'b-suit': () => ui.suits(() => skier.suit(save.anzug)) });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (st == 'run' || st == 'count') pause(); snd.quiet(true); } else if (st != 'pause') { last = performance.now(); snd.quiet(false); } });
document.addEventListener('gesturestart', e => e.preventDefault());

await Promise.race([Promise.all([document.fonts.load('800 40px Jost'), document.fonts.load('500 16px Jost')]), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
toMenu(sel); tick(.016); R.render(scene, cam); $('cover').classList.add('weg'); setTimeout(() => $('cover').remove(), 700); last = performance.now(); requestAnimationFrame(frame);
window.__t = { get p() { return p; }, get g() { return g; }, get st() { return st; }, start, toMenu, tick, R, scene, cam, save, get course() { return course; } };
