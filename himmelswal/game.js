'use strict';
{
const $ = i => document.getElementById(i);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hyp = Math.hypot, G = 900, CRUISE = 620, VMAX = 1480, CARRY = 3, STEP = 1 / 120;

/* ---------- Spielstand ---------- */
const KEY = 'himmelswal1';
const save = { lv: {}, skin: 'blau', m: true, s: true, v: true, calm: false, best: 0, won: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const moonsOf = id => { const r = save.lv[id]; return r ? 1 + (r.t ? 1 : 0) + (r.j ? 1 : 0) : 0; };
const moons = () => LEVELS.reduce((a, l) => a + moonsOf(l.id), 0);
const unlocked = i => i === 0 || !!save.lv[LEVELS[i - 1].id];
const skin = () => SKINS.find(s => s.id === save.skin) || SKINS[0];
const buzz = ms => { if (save.v && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

/* ---------- Leinwand ---------- */
const bg = $('bg'), fg = $('fg'), c = fg.getContext('2d');
let dprMax = 2, VW = 1, VH = 1, DPR = 1, Z0 = 1;
const cam = { x: 0, y: 0, z: 1, shake: 0 };
function resize() {
  VW = innerWidth; VH = innerHeight; DPR = Math.min(devicePixelRatio || 1, dprMax);
  fg.width = Math.round(VW * DPR); fg.height = Math.round(VH * DPR); Z0 = Math.sqrt(VW * VH / 9e5);
}
addEventListener('resize', resize); resize();
Sky.init(bg); Sky.scale = Math.min(1, 900 / Math.max(VW, VH));

const glowCache = {};
function glow(col) {
  if (glowCache[col]) return glowCache[col];
  const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  const [r, gg, b] = Sky.hex(col).map(v => Math.round(v * 255)), q = a => `rgba(${r},${gg},${b},${a})`;
  g.addColorStop(0, q(1)); g.addColorStop(.18, q(.6)); g.addColorStop(.45, q(.18)); g.addColorStop(1, q(0));
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowCache[col] = k;
}
const blob = (col, x, y, r, a = 1) => { const o = c.globalAlpha; c.globalAlpha = o * a; c.drawImage(glow(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = o; };
const STAR = new Path2D((() => { let s = ''; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .5 : 1; s += (i ? 'L' : 'M') + Math.cos(a) * r + ',' + Math.sin(a) * r; } return s + 'Z'; })());
function star(x, y, r, rot, col = '#fff6d8', gl = '#ffcf6e', ga = .8) {
  c.globalCompositeOperation = 'lighter'; blob(gl, x, y, r * 4.2, ga); c.globalCompositeOperation = 'source-over';
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(r, r); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = .45; c.lineJoin = 'round'; c.stroke(STAR); c.fill(STAR); c.restore();
}
for (const k in FIG) { const f = FIG[k]; f.p2d = new Path2D(f.path); if (f.lines) f.l2d = new Path2D(f.lines); }
const auSprite = (() => { const k = document.createElement('canvas'); k.width = 4; k.height = 128; const x = k.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(150,90,255,0)'); g.addColorStop(.35, 'rgba(120,120,255,.25)'); g.addColorStop(.72, 'rgba(70,255,180,.75)'); g.addColorStop(.86, 'rgba(190,255,220,.95)'); g.addColorStop(1, 'rgba(70,255,180,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return k; })();

/* ---------- Welt ---------- */
let L, w, mode = 'title', endless = null, timeScale = 1, slow = 0, T = 0, tut = -1, tutT = 0, freeSwim = false;
const parts = [], texts = [];
const wr = d => { const W = L.W; d = ((d % W) + W) % W; return d > W / 2 ? d - W : d; };
const near = x => cam.x + wr(x - cam.x); // Weltposition so verschieben, dass sie nah an der Kamera liegt
const wave = (x, t) => { const k = TAU / L.W * x, A = L.cfg.waves; return A * (Math.sin(k * 7 + t * 1.0) * .5 + Math.sin(k * 13 - t * 1.4) * .32 + Math.sin(k * 29 + t * 2.3) * .18); };
function surf(x) { const u = ((x / L.W % 1) + 1) % 1 * 256 - .5, i = Math.floor(u), f = u - i; return lerp(L.hs[(i + 256) & 255], L.hs[(i + 1) & 255], f); }
function bed(x) { const k = TAU / L.W * x, s = L.seed; return L.depth - 70 - 62 * Math.sin(k * 3 + s) - 44 * Math.sin(k * 7 + s * 2.3) - 16 * Math.sin(k * 19 + s * 4.1); }
const auY = (b, x) => { const k = TAU / L.W * x; return b.y + Math.sin(k * 3 + T * .22 + b.s) * 95 + Math.sin(k * 7 - T * .3 + b.s * 2) * 34; };
function disturb(x, v, wd = 3) { const i = Math.floor(((x / L.W % 1) + 1) % 1 * 256); for (let j = -wd; j <= wd; j++) L.rv[(i + j + 256) & 255] += v * (1 - Math.abs(j) / (wd + 1)); }

function build(cfg, seed) {
  const R = seeded(seed), W = cfg.W, r = (a, b) => a + R() * (b - a), fig = FIG[cfg.fig];
  L = { cfg, W, depth: cfg.depth, seed: seed % 7, fig, cx: W * .5, cy: cfg.cy, sc: cfg.scale, flip: cfg.flip ? -1 : 1, rh: new Float32Array(256), rv: new Float32Array(256), hs: new Float32Array(256),
    t: 0, jumps: 0, lost: 0, done: 0, leap: 0, flash: 0, reveal: 0, wind: 0, started: false, stars: [], slots: [], lan: [], jel: [], gey: [], sha: [], ice: [], clo: [], aur: [], fish: [], dec: [], gulls: [], boss: null, mama: null };
  L.slots = fig.pts.map((p, i) => ({ i, x: L.cx + p[0] * L.sc * L.flip, y: L.cy + p[1] * L.sc, lit: null, pop: 0 }));
  const n = L.slots.length, inSea = cfg.boss ? n - 1 : n;
  for (let i = 0; i < inSea; i++) {
    const x = (W * .18 + (i + r(.25, .75)) / inSea * W * .98) % W, by = bed(x), y = i % 3 === 2 ? r(by * .45, by * .7) : by - r(60, 130);
    L.stars.push({ x, y, hy: y, vx: 0, vy: 0, st: 'sea', cd: 0, ph: r(0, 9) });
  }
  if (cfg.boss) { const b = { x: L.cx + 1400, y: 600, ang: Math.PI, spd: 260, hp: 3, mode: 'swim', t: 9, inv: 0, sp: new Spine(L.cx + 1400, 600, 18, 30), roll: -1, gx: 0, gy: 0, wt: 0, hit: 0 }; L.boss = b; L.stars.push({ x: 0, y: 0, hy: 0, vx: 0, vy: 0, st: 'boss', cd: 0, ph: 0 }); }
  const even = (k, f) => { const o = R(); for (let i = 0; i < k; i++) f((o + (i + r(.1, .7)) / k) % 1 * W, i); };
  // Laternen und Quallen sammeln sich rund um das Sternbild, wo sie gebraucht werden
  const span = 150 * L.sc;
  for (let i = 0; i < (cfg.lanterns || 0); i++) { const a = i / cfg.lanterns; L.lan.push({ x: L.cx + (a - .5) * span * 3 + r(-60, 60), y: r(-250, cfg.cy * .85), ph: r(0, 9), cd: 0, col: i % 3 }); }
  for (let i = 0; i < (cfg.jellies || 0); i++) L.jel.push({ x: L.cx + (i - (cfg.jellies - 1) / 2) * 250 + r(-40, 40), sq: 0, ph: r(0, 9), v: i % 3 });
  if (cfg.geysers) { L.gey.push({ x: L.cx - span * .55, ph: 0 }); L.gey.push({ x: L.cx + span * .55, ph: 3 }); for (let i = 2; i < cfg.geysers; i++) L.gey.push({ x: (L.cx + W * .5 * (i - 1) / (cfg.geysers - 1.5)) % W, ph: i * 2 }); }
  even(cfg.shadows || 0, x => { const y = r(L.depth * .4, L.depth * .72); L.sha.push({ x, y, hx: x, hy: y, a: 0, dead: 0, vx: 0, vy: 0, ph: r(0, 9), hunt: 0 }); });
  if (cfg.ice) { const N = Math.floor(W / 128); for (let i = 0; i < N; i++) if (Math.sin(i * .55 + seed) * .5 + .5 < cfg.ice) L.ice.push({ x: (i + .5) * 128, w: 128, br: 0, h: r(16, 30), s: r(0, 9) }); }
  for (let i = 0; i < (cfg.storm || 0); i++) L.clo.push({ x: L.cx + (i - (cfg.storm - 1) / 2) * 420 + r(-50, 50), y: r(-1500, -1280), t: r(0, 6), k: r(.9, 1.2) });
  (cfg.aurora || []).forEach((a, i) => L.aur.push({ y: a[0], th: a[1], s: i * 2.4 + 1 }));
  even(5, () => {}); even(6, (x, i) => L.fish.push({ x, y: r(120, L.depth * .7), d: i % 2 ? 1 : -1, n: 7 + Math.floor(r(0, 7)), ph: r(0, 9), off: Array.from({ length: 14 }, () => ({ a: r(-90, 90), b: r(-38, 38), px: 0, py: 0 })) }));
  even(5, () => L.gulls.push({ x: r(0, W), y: r(-420, -160), v: r(35, 70) * (R() < .5 ? -1 : 1), ph: r(0, 9) }));
  even(64, x => { const k = R(); L.dec.push({ x, k: k < .55 ? 'kelp' : k < .8 ? 'coral' : 'rock', h: r(60, 230), s: r(.7, 1.4), ph: r(0, 9), v: R() }); });
  L.boat = cfg.boat ? { x: L.cx + cfg.boat } : null;
  const sx = L.cx - 700;
  w = { x: sx, y: 160, vx: 260, vy: 0, ang: 0, roll: 1, sp: new Spine(sx, 160), med: 'sea', cd: 0, dashT: 0, air: true, inv: 0, got: [], q: 0, blink: 0, maxH: 0, spin: 0, clean: 0, stun: 0, airT: 0 };
  parts.length = texts.length = 0; cam.x = w.x; cam.y = 100; slow = 0;
  Sky.palette(PAL[cfg.pal], true);
  const m = ['eis','quallen','laternen','daemmer'].includes(cfg.pal); Snd.S.mode = m ? 0 : 1; Snd.S.root = { daemmer: 50, laternen: 53, quallen: 55, graben: 48, eis: 57, nord: 52, sturm: 47, leere: 45 }[cfg.pal]; Snd.S.boss = !!cfg.boss; Snd.S.inten = 0;
  drawMini();
}

/* ---------- Effekte ---------- */
function spray(x, y, n, sp, col, up = 0, life = .9, r = 4, g = 700) { if (save.calm) n = Math.ceil(n / 2); for (let i = 0; i < n && parts.length < 420; i++) { const a = rnd(TAU), v = rnd(.25, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up * rnd(.5, 1), l: life * rnd(.6, 1.1), t: 0, r: r * rnd(.5, 1.2), col, g }); } }
function bubble(x, y, n, r = 5) { for (let i = 0; i < n && parts.length < 420; i++) parts.push({ x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx: rnd(-26, 26), vy: rnd(-90, -30), l: rnd(.7, 1.7), t: 0, r: rnd(.4, 1) * r, b: 1, col: '#dffaff', g: -60 }); }
function say(s, x, y, big) { if (mode === 'title') return; texts.push({ s, x, y, t: 0, big }); if (texts.length > 5) texts.shift(); }
const shake = v => { if (!save.calm) cam.shake = Math.max(cam.shake, v); };

/* ---------- Eingabe ---------- */
const inp = { x: 0, y: 0, m: 0, dash: false, kind: 'mouse' }, keys = {}, joy = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, mv: 0 }, mouse = { x: 0, y: 0, seen: false };
const KEYM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
fg.addEventListener('pointerdown', e => {
  Snd.init();
  if (e.pointerType === 'mouse') { inp.kind = 'mouse'; mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; inp.dash = true; return; }
  document.body.classList.add('touch'); inp.kind = 'touch';
  if (joy.id === null) Object.assign(joy, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), mv: 0 }); else inp.dash = true;
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; inp.kind = 'mouse'; } return; }
  if (e.pointerId !== joy.id) return;
  joy.dx = e.clientX - joy.x; joy.dy = e.clientY - joy.y; const d = hyp(joy.dx, joy.dy); joy.mv = Math.max(joy.mv, d);
  if (d > 62) { joy.x += joy.dx * (1 - 62 / d); joy.y += joy.dy * (1 - 62 / d); joy.dx = e.clientX - joy.x; joy.dy = e.clientY - joy.y; } // Mittelpunkt zieht mit
});
const up = e => { if (e.pointerId !== joy.id) return; if (e.type === 'pointerup' && joy.mv < 10 && performance.now() - joy.t < 220) inp.dash = true; joy.id = null; };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
$('dash').addEventListener('pointerdown', e => { e.preventDefault(); inp.dash = true; });
$('dash').addEventListener('click', e => { if (e.detail === 0) inp.dash = true; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (KEYM[e.code]) { keys[KEYM[e.code]] = 1; if (mode === 'play') { inp.kind = 'keys'; e.preventDefault(); } }
  if (mode === 'play' && !e.repeat && ['Space','ShiftLeft','ShiftRight','Enter'].includes(e.code)) { inp.dash = true; e.preventDefault(); }
  if (['Escape','KeyP'].includes(e.code) && !e.repeat) mode === 'play' ? pause() : mode === 'pause' && resume();
});
addEventListener('keyup', e => { if (KEYM[e.code]) keys[KEYM[e.code]] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); Snd.pause(document.hidden); });
let padA = false;
function readInput() {
  let x = 0, y = 0;
  const gp = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean);
  if (gp) { const a = gp.axes, b = gp.buttons[0]?.pressed || gp.buttons[7]?.pressed; if (hyp(a[0], a[1]) > .25) { inp.kind = 'pad'; x = a[0]; y = a[1]; } if (b && !padA) inp.dash = true; padA = b; }
  if (inp.kind === 'keys') { x = (keys.r || 0) - (keys.l || 0); y = (keys.d || 0) - (keys.u || 0); }
  else if (inp.kind === 'touch') { if (joy.id !== null && hyp(joy.dx, joy.dy) > 9) { x = joy.dx / 40; y = joy.dy / 40; } }
  else if (inp.kind === 'mouse' && mouse.seen) { const px = (w.x - cam.x) * cam.z + VW / 2, py = (w.y - cam.y) * cam.z + VH / 2, dx = mouse.x - px, dy = mouse.y - py, d = hyp(dx, dy); if (d > 26) { x = dx / 70; y = dy / 70; } }
  const m = hyp(x, y); inp.m = Math.min(1, m); inp.x = m ? x / m : 0; inp.y = m ? y / m : 0;
}

/* ---------- Selbststeuerung (Titelbild, Abspann, Tests) ---------- */
function bot(attract) {
  const o = { x: Math.cos(w.ang), y: Math.sin(w.ang), m: 1, dash: false }, go = (x, y) => { const dx = wr(x - w.x), dy = y - w.y, d = hyp(dx, dy) || 1; o.x = dx / d; o.y = dy / d; return d; };
  const sp = hyp(w.vx, w.vy);
  if (attract) { if (w.med === 'air') { w.dip = 1; o.x = w.vx; o.y = w.vy; const m = hyp(o.x, o.y); o.x /= m; o.y /= m; } else { const a = w.dip ? .8 : -.95; if (w.y > 270) w.dip = 0; o.x = Math.cos(a); o.y = Math.sin(a); if (!w.dip && w.y < 250 && w.vy < -300) o.dash = w.cd <= 0; } return o; }
  const open = L.slots.filter(s => !s.lit), sea = L.stars.filter(s => s.st === 'sea' && s.cd <= 0);
  const B = L.boss;
  if (w.med === 'air') {
    const tgt = w.got.length ? open.map(s => ({ s, d: hyp(wr(s.x - w.x), s.y - w.y) })).sort((a, b) => a.d - b.d)[0] : null;
    if (tgt && tgt.d < 470) { go(tgt.s.x, tgt.s.y - tgt.d * .2); if (w.air && (w.vy > -260 || tgt.d < 260)) o.dash = true; }
    else { const m = sp || 1; o.x = w.vx / m; o.y = w.vy / m; }
    return o;
  }
  if (B && B.mode !== 'gone' && B.inv <= 0 && (!sea.length && !w.got.length || B.wt > 0)) { const q = lure(B), d = go(q.x + Math.cos(B.ang) * 40, q.y); if (d < 330) o.dash = true; return o; }
  if (w.med === 'aur') { const t = w.got.length && open.map(s => ({ s, d: hyp(wr(s.x - w.x), s.y - w.y) })).sort((a, b) => a.d - b.d)[0]; if (t) { const dx = Math.abs(wr(t.s.x - w.x)); if (t.d > 420 && dx > 200) { const X = w.x + Math.sign(wr(t.s.x - w.x)) * 120; go(X, auY(L.aur.find(b => Math.abs(auY(b, w.x) - w.y) < b.th) || L.aur[0], X)); } else { go(t.s.x, t.s.y); o.dash = true; } } else go(w.x + 60, w.y + 200); return o; }
  if (open.length && w.got.length && (w.got.length >= CARRY || !sea.length || w.run)) {
    const low = open.reduce((a, b) => b.y > a.y ? b : a), hi = open.reduce((a, b) => hyp(wr(b.x - w.x), b.y * .3) < hyp(wr(a.x - w.x), a.y * .3) ? b : a), s = low.y < -700 ? low : hi;
    if (!w.run && (w.y < L.depth * .62 || Math.abs(wr(s.x - w.x)) > 160)) { go(s.x, L.depth * .72); return o; }
    w.run = true; const d = Math.abs(wr(s.x - w.x)); go(w.x + wr(s.x - w.x) * .5, w.y - 500); if (w.y < L.depth * .6) o.dash = true; return o;
  }
  if (sea.length) { const s = sea.map(s => ({ s, d: hyp(wr(s.x - w.x), s.y - w.y) })).sort((a, b) => a.d - b.d)[0]; go(s.s.x, s.s.y); if (s.d > 500) o.dash = true; }
  return o;
}

/* ---------- Wal ---------- */
function drop(n, x, y) {
  let k = 0; while (n-- > 0 && w.got.length) { const s = w.got.pop(); s.st = 'sea'; s.cd = 1.1; s.vx = rnd(-220, 220); s.vy = rnd(-260, -60); s.hy = Math.max(200, Math.min(bed(s.x) - 80, w.y + rnd(160, 420))); s.x = w.x; s.y = w.y; k++; }
  if (k) { L.lost += k; Snd.p('lose'); buzz(60); say(k > 1 ? k + ' Sterne verloren' : 'Stern verloren', w.x, w.y - 60); }
}
function hurt(n, ang, pow) { if (w.inv > 0 || L.done) return; w.inv = 2; drop(n); w.vx = Math.cos(ang) * pow; w.vy = Math.sin(ang) * pow; w.stun = .25; shake(10); spray(w.x, w.y, 14, 260, '#d9a6ff', 0, .6, 5, 0); Snd.p('thud'); }

function stepWhale(dt, I) {
  const iceAt = x => L.ice.find(i => i.br <= 0 && Math.abs(wr(i.x - x)) < i.w / 2);
  w.cd -= dt; w.dashT -= dt; w.inv -= dt; w.stun -= dt; w.clean -= dt;
  let sp = hyp(w.vx, w.vy), va = Math.atan2(w.vy, w.vx);
  const has = I.m > .15 && w.stun <= 0, want = Math.atan2(I.y, I.x), aur = L.aur.find(b => Math.abs(auY(b, w.x) - w.y) < b.th / 2 + (w.med === 'aur' ? 26 : 0));
  const swim = w.med !== 'air';
  // Flossenschlag
  if (I.dash) w.q = .28; w.q -= dt; // kurz gepufferter Tastendruck
  if (w.q > 0 && w.stun <= 0) {
    const a = has ? want : w.ang;
    if (swim && w.cd <= 0) { sp = Math.min(VMAX, Math.max(sp, 380) + 430); w.ang += angDiff(w.ang, a) * .6; va = w.ang; w.vx = Math.cos(va) * sp; w.vy = Math.sin(va) * sp; w.cd = .85; w.q = 0; w.dashT = .45; bubble(w.sp.p[8].x, w.sp.p[8].y, 12, 7); Snd.p('dash', 0); buzz(12); L.dashes = (L.dashes || 0) + 1; }
    else if (!swim && w.air) { const v = Math.max(850, sp * .9); w.vx = Math.cos(a) * v; w.vy = Math.sin(a) * v; w.ang = a; w.air = false; w.q = 0; w.dashT = .45; w.cd = 0; spray(w.x, w.y, 16, 240, '#fff4dc', 0, .5, 5, 0); Snd.p('dash', 1); buzz(12); L.dashes = (L.dashes || 0) + 1; }
    sp = hyp(w.vx, w.vy); va = Math.atan2(w.vy, w.vx);
  }
  if (swim) {
    const rate = 5.6 * (1 - .32 * clamp((sp - CRUISE) / 800, 0, 1));
    if (has) w.ang += clamp(angDiff(w.ang, want), -rate * dt, rate * dt);
    else { const lvl = Math.cos(w.ang) >= 0 ? 0 : Math.PI; w.ang += clamp(angDiff(w.ang, lvl + (w.med === 'sea' && w.y < 60 ? .3 * (lvl ? -1 : 1) : 0)), -1.1 * dt, 1.1 * dt); }
    va += clamp(angDiff(va, w.ang), -8.5 * dt, 8.5 * dt);
    const goal = has ? CRUISE * (.45 + .55 * I.m) : 170;
    if (sp < goal) sp = Math.min(goal, sp + 1050 * dt); else sp += (goal - sp) * (has ? .5 : .75) * dt;
    if (w.med === 'sea') for (const g of L.gey) if (Math.abs(wr(g.x - w.x)) < 74 && Math.sin(va) < .2) { sp = Math.min(VMAX, sp + 1500 * dt); if (!has || Math.sin(w.ang) < -.3) va += angDiff(va, -Math.PI / 2) * 2 * dt; if (rnd() < .3) bubble(w.x, w.y, 1, 6); }
    w.vx = Math.cos(va) * sp; w.vy = Math.sin(va) * sp;
  } else {
    w.vy += G * dt; w.vx += ((has ? I.x * 200 : 0) + L.wind) * dt; w.airT += dt;
    const old = w.ang; if (has) w.ang += clamp(angDiff(w.ang, want), -7.5 * dt, 7.5 * dt); else w.ang += clamp(angDiff(w.ang, va), -4 * dt, 4 * dt);
    w.spin += w.ang - old;
    if (Math.abs(w.spin) > TAU * .93) { w.spin = 0; w.flips = (w.flips || 0) + 1; say(w.flips > 1 ? w.flips + '-facher Salto!' : 'Salto!', w.x, w.y - 70); Snd.p('clean'); }
  }
  w.x += w.vx * dt; w.y += w.vy * dt;
  if (w.y < -3600) w.vy += 900 * dt;
  // Medienwechsel
  const s = surf(w.x), wet = w.y > s; sp = hyp(w.vx, w.vy);
  if (w.med === 'sea' && !wet) {
    const ic = iceAt(w.x);
    if (ic && !(sp > 760 || w.dashT > 0)) { w.y = s + 22; w.vy = Math.abs(w.vy) * .5 + 60; w.stun = .12; Snd.p('thud'); shake(4); if (tut < 0 && !L.iceHint) { L.iceHint = 1; hint('Zu langsam für das Eis. Nimm Anlauf oder schlag mit der Flosse.', 4); } }
    else {
      if (ic) breakIce(ic); w.med = 'air'; w.q = 0; w.air = true; w.spin = 0; w.flips = 0; w.maxH = 0; w.airT = 0; L.leap = 0; w.run = false; if (!L.done) L.jumps++;
      disturb(w.x, -sp * .16); spray(w.x, s, Math.min(26, sp / 40), sp * .34, '#e6fbff', sp * .3, .9, 5); Snd.p('out', clamp(sp / 1300, 0, 1));
    }
  } else if (w.med === 'air' && wet) {
    const jy = L.jel.find(j => Math.abs(wr(j.x - w.x)) < 78 && w.vy > 60);
    const ic = iceAt(w.x);
    if (jy) { jy.sq = 1; w.vy = -clamp(Math.abs(w.vy) * 1.04 + 60, 860, 1280); w.y = s - 4; w.air = true; w.ang = Math.atan2(w.vy, w.vx); Snd.p('bounce'); buzz(20); spray(w.x, s, 14, 220, '#ffd0f2', 160, .8, 5); say('Boing!', w.x, w.y - 80); }
    else {
      if (ic) breakIce(ic);
      const al = Math.cos(angDiff(w.ang, Math.atan2(w.vy, w.vx))), sv = clamp(sp / 1200, 0, 1); w.med = 'sea'; w.q = 0;
      disturb(w.x, sp * .22, 4); Snd.p('splash', sv); w.vy *= .97;
      if (w.airT > .45 && al > .9) { const m = Math.min(VMAX, sp * 1.12 + 40) / sp; w.vx *= m; w.vy *= m; w.clean = .5; w.cd = 0; spray(w.x, s, 10, sp * .16, '#e6fbff', sp * .3, .8, 4); if (w.airT > .7) { say('Sauber!', w.x, s - 50); Snd.p('clean'); } }
      else if (al < .35 && sp > 420) { w.vx *= .5; w.vy *= .5; shake(7); spray(w.x, s, 30, sp * .4, '#ffffff', sp * .36, 1.1, 7); say('Bauchklatscher', w.x, s - 60); }
      else spray(w.x, s, 16, sp * .26, '#e6fbff', sp * .28, .9, 5);
      bubble(w.x, w.y + 20, 14, 7);
      if (w.flips) { const m = Math.min(VMAX, hyp(w.vx, w.vy) + 120 * w.flips) / (hyp(w.vx, w.vy) || 1); w.vx *= m; w.vy *= m; }
    }
  } else if (w.med === 'air' && aur) { w.med = 'aur'; w.air = true; w.cd = 0; w.spin = 0; Snd.p('aur'); spray(w.x, w.y, 14, 180, '#8dffd0', 0, .9, 6, 0); }
  else if (w.med === 'aur' && !aur) { w.med = 'air'; w.air = true; w.spin = 0; w.airT = 0; }
  if (w.med === 'air') w.maxH = Math.max(w.maxH, -w.y);
  // Meeresboden
  const by = bed(w.x) - 24; if (w.y > by) { w.y = by; const sl = (bed(w.x + 8) - bed(w.x - 8)) / 16, nx = sl, ny = -1, l = hyp(nx, ny), d = (w.vx * nx + w.vy * ny) / l; if (d < 0) { w.vx -= 1.25 * d * nx / l; w.vy -= 1.25 * d * ny / l; } w.ang += angDiff(w.ang, Math.atan2(w.vy, w.vx)) * .2; if (d < -200) spray(w.x, by + 18, 8, 120, '#c9b99a', 40, .8, 6, 100); }
  // Körper
  const tr = Math.cos(w.ang); if (Math.abs(tr) > .3 && (w.med !== 'air' || w.airT < .1)) w.rt = Math.sign(tr); w.roll += clamp((w.rt || 1) - w.roll, -5 * dt, 5 * dt);
  sp = hyp(w.vx, w.vy); w.sp.step(w.x, w.y, w.ang, dt, w.dashT > 0 ? 24 : 4 + sp * .011, w.med === 'air' ? .13 : .3);
  if (w.med === 'sea' && Math.abs(w.y - s) < 40) disturb(w.x, w.vy * .0025, 1);
  if (w.dashT > 0 && rnd() < .5) swim ? bubble(w.sp.p[12].x, w.sp.p[12].y, 1, 6) : spray(w.sp.p[10].x, w.sp.p[10].y, 1, 40, '#fff1c4', 0, .6, 4, 0);
  else if (skin().glow && rnd() < .12) spray(w.sp.p[9].x, w.sp.p[9].y, 1, 20, '#ffe28a', 0, 1.2, 4, 0);
}
function breakIce(i) { i.br = 14; Snd.p('ice'); shake(8); buzz(35); w.vx *= .94; w.vy *= .94; spray(i.x + wr(w.x - i.x), surf(i.x), 26, 420, '#ffffff', 200, 1.2, 8); }

/* ---------- Sternenfresser ---------- */
const lure = b => { const s = b.roll >= 0 ? 1 : -1; return { x: b.x + Math.cos(b.ang) * 118 + Math.sin(b.ang) * 62 * s, y: b.y + Math.sin(b.ang) * 118 - Math.cos(b.ang) * 62 * s }; };
function stepBoss(b, dt) {
  if (b.mode === 'gone') { b.t += dt; return; }
  b.t -= dt; b.inv -= dt; b.hit -= dt; b.wt -= dt;
  const rage = 3 - b.hp;
  if (b.mode === 'swim' || b.mode === 'stun') {
    if (b.mode === 'stun') { b.spd += (60 - b.spd) * 3 * dt; b.ang += Math.sin(T * 14) * .6 * dt; if (b.t <= 0) { b.mode = 'swim'; b.t = 8 - rage; } }
    else {
      if (b.gt === undefined || (b.gt -= dt) <= 0) { b.gt = rnd(1.6, 3); const chase = w.med === 'sea' && rnd() < .55; b.gx = w.x + (chase ? 0 : rnd(-900, 900)); b.gy = chase ? w.y : rnd(260, L.depth - 330); }
      const a = Math.atan2(clamp(b.gy, 220, L.depth - 300) - b.y, wr(b.gx - b.x)); b.ang += clamp(angDiff(b.ang, a), -(1.3 + rage * .25) * dt, (1.3 + rage * .25) * dt); b.spd += (270 + rage * 65 - b.spd) * dt;
      const lit = L.slots.filter(s => s.lit);
      if (b.t <= 0 && lit.length && !L.done) { b.tgt = lit[Math.floor(rnd(lit.length))]; b.mode = 'go'; b.t = 7; }
    }
    b.x += Math.cos(b.ang) * b.spd * dt; b.y += Math.sin(b.ang) * b.spd * dt;
  } else if (b.mode === 'go') { // unter das Ziel schwimmen
    const dx = wr(b.tgt.x - b.x), dy = L.depth * .5 - b.y; b.ang += clamp(angDiff(b.ang, Math.atan2(dy, dx)), -2.6 * dt, 2.6 * dt); b.spd += (520 - b.spd) * 2 * dt; b.x += Math.cos(b.ang) * b.spd * dt; b.y += Math.sin(b.ang) * b.spd * dt;
    if (hyp(dx, dy) < 120 || b.t <= 0) { b.mode = 'tele'; b.t = 1.7; Snd.p('roar'); shake(6); if (!L.leapHint) { L.leapHint = 1; hint('Er springt nach deinen Sternen. Stoß ihn weg!', 3.5); } }
  } else if (b.mode === 'tele') {
    b.x += clamp(wr(b.tgt.x - b.x), -240 * dt, 240 * dt); b.ang += clamp(angDiff(b.ang, -Math.PI / 2), -3 * dt, 3 * dt); b.y += 30 * dt; if (rnd() < .5) { bubble(b.tgt.x + rnd(-60, 60), 20, 1, 10); disturb(b.tgt.x + rnd(-80, 80), rnd(-20, 20), 1); }
    if (b.t <= 0) { b.mode = 'leap'; b.vy = -Math.sqrt(2 * G * (b.y - b.tgt.y + 120)); b.vx = wr(b.tgt.x - b.x) * .6; b.t = 9; b.ate = false; Snd.p('roar'); }
  } else if (b.mode === 'leap') {
    const was = b.y > 0; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.ang += angDiff(b.ang, Math.atan2(b.vy, b.vx || 1)) * 6 * dt; if (b.vx === 0) b.vx = 40;
    if (was !== b.y > 0) { disturb(b.x, was ? -260 : 340, 7); spray(b.x, 0, 50, 520, '#e8d6ff', 420, 1.4, 9); Snd.p('splash', 1); shake(14); }
    for (const s of L.slots) if (s.lit && !L.done && hyp(wr(s.x - b.x), s.y - b.y) < 125) { const q = s.lit; s.lit = null; s.pop = 0; q.st = 'sea'; q.x = s.x; q.y = s.y; q.vx = rnd(-160, 160); q.vy = 0; q.cd = .6; q.hy = rnd(260, L.depth * .6); Snd.p('lose'); say('Gefressen!', s.x, s.y - 60); spray(s.x, s.y, 18, 300, '#ff8fc0', 0, .9, 6, 100); drawMini(); }
    if (b.vy > 0 && b.y > 300) { b.mode = 'swim'; b.spd = 500; b.t = 12 - rage * 1.5; }
  }
  const tr = Math.cos(b.ang); if (Math.abs(tr) > .25) b.rt = Math.sign(tr); b.roll += clamp((b.rt || 1) - b.roll, -2.5 * dt, 2.5 * dt);
  b.y = Math.min(b.y, bed(b.x) - 90); b.sp.step(b.x, b.y, b.ang, dt, 5, .22);
  // Begegnung
  const q = lure(b), hot = w.dashT > 0 || hyp(w.vx, w.vy) > 980;
  if (b.inv <= 0 && hot && hyp(wr(q.x - w.x), q.y - w.y) < 98) {
    b.hp--; b.inv = 4.2; b.hit = 1; w.inv = 2.2; slow = .35; shake(22); buzz(90); Snd.p('bossHit'); w.air = true; w.cd = 0; const qx = w.x + wr(q.x - w.x);
    spray(qx, q.y, 60, 620, '#ffe9a8', 0, 1.3, 8, 0); const a = Math.atan2(w.y - b.y, -wr(b.x - w.x)); w.vx = Math.cos(a) * 640; w.vy = Math.sin(a) * 640;
    if (b.hp > 0) { b.mode = b.mode === 'leap' ? 'leap' : 'stun'; b.t = b.mode === 'leap' ? 9 : 2.4; say(b.hp === 2 ? 'Getroffen! Noch zweimal' : 'Noch einmal!', qx, q.y - 80, 1); }
    else { b.mode = 'gone'; b.t = 0; const s = L.stars.find(s => s.st === 'boss'); s.st = 'sea'; s.x = qx; s.y = q.y; s.hy = clamp(q.y, 160, L.depth * .6); s.vx = 0; s.vy = -120; s.cd = 1; for (const p of b.sp.p) spray(p.x, p.y, 9, 260, rnd() < .5 ? '#c77dff' : '#ffe9a8', 40, 2, 9, -40); Snd.p('done'); Snd.S.boss = false; hint('Er lässt los. Bring den letzten Stern nach Hause.', 6); }
  } else if (b.inv <= 0 && w.inv <= 0) for (let i = 0; i < 12; i += 2) { const p = b.sp.p[i]; if (hyp(wr(p.x - w.x), p.y - w.y) < (i ? 74 - i * 3 : 84)) { hurt(1, Math.atan2(w.y - p.y, -wr(p.x - w.x)), 620); break; } }
}

/* ---------- Welt-Schritt ---------- */
function stepWorld(dt) {
  L.t += L.started && !L.done ? dt : 0; L.flash *= Math.exp(-6 * dt);
  const H = L.rh, V = L.rv;
  for (let i = 0; i < 256; i++) V[i] += ((H[(i + 255) & 255] + H[(i + 1) & 255] - 2 * H[i]) * 420 - H[i] * 16 - V[i] * 1.9) * dt;
  for (let i = 0; i < 256; i++) { H[i] = clamp(H[i] + V[i] * dt, -55, 55); L.hs[i] = clamp(H[i] + wave((i + .5) / 256 * L.W, T), -78, 78); }
  if (L.cfg.wind) L.wind = Math.sin(T * .3) * L.cfg.wind;
  // Sterne
  const m = w.sp.p[5];
  for (const s of L.stars) {
    s.cd -= dt;
    if (s.st === 'sea') {
      if (s.y < surf(s.x)) { s.vy += 500 * dt; s.vx *= 1 - .5 * dt; } else { s.vy += ((s.hy - s.y) * .9 - s.vy * 1.6) * dt; s.vy = clamp(s.vy, -160, 190); s.vx *= 1 - 2.2 * dt; }
      const dx = wr(w.x - s.x), dy = w.y - s.y, d = hyp(dx, dy);
      const full = w.got.length >= CARRY; if (full && d < 90 && !L.done && !L.fullHint && tut < 0) { L.fullHint = 1; hint('Drei Sterne trägst du auf einmal. Jetzt ab nach oben!', 4); }
      if (s.cd <= 0 && !full && !L.done && d < 150) { s.x += dx * 5 * dt; s.y += dy * 5 * dt; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.cd <= 0 && !full && !L.done && (d < 56 || hyp(wr(m.x - s.x), m.y - s.y) < 46)) { s.st = 'got'; w.got.push(s); s.x = w.x - dx; Snd.p('pick'); buzz(14); spray(s.x, s.y, 12, 170, '#ffe9a8', 0, .7, 5, 0); }
    } else if (s.st === 'got') {
      const i = w.got.indexOf(s), q = i ? w.got[i - 1] : w.sp.p[13], dx = q.x - s.x, dy = q.y - s.y, d = hyp(dx, dy) || 1, k = Math.min(1, 16 * dt); if (d > 26) { s.x += dx / d * (d - 26) * k; s.y += dy / d * (d - 26) * k; }
    } else if (s.st === 'lit') { const q = s.slot, k = Math.min(1, 11 * dt); s.x += wr(q.x - s.x) * k; s.y += (q.y - s.y) * k; }
  }
  if (mode !== 'title') for (const s of L.slots) {
    s.pop = Math.max(0, s.pop - dt * 1.6);
    if (!L.done && !s.lit && w.got.length && Math.min(hyp(wr(s.x - w.x), s.y - w.y), hyp(wr(s.x - m.x), s.y - m.y)) < 72) place(s);
  }
  for (const l of L.lan) { l.cd -= dt; l.dy = Math.sin(T * .7 + l.ph) * 16; if (l.cd <= 0 && w.med !== 'sea' && hyp(wr(l.x - w.x), l.y + l.dy - w.y) < 74) { l.cd = 5; w.air = true; w.vy = Math.min(w.vy, -480); Snd.p('lantern'); buzz(12); spray(w.x, w.y, 16, 220, '#ffb36b', 0, .8, 5, 0); } }
  for (const j of L.jel) j.sq *= Math.exp(-3.4 * dt);
  for (const i of L.ice) i.br -= dt;
  for (const g of L.gulls) g.x += g.v * dt;
  for (const g of L.gey) if (rnd() < dt * 26 && Math.abs(wr(g.x - cam.x)) < 1400) { const y = rnd(20, bed(g.x)); parts.length < 380 && parts.push({ x: g.x + rnd(-60, 60), y, vx: rnd(-14, 14), vy: -rnd(300, 520), l: rnd(.5, 1.1), t: 0, r: rnd(2, 7), b: 1, col: '#dffaff', g: 0 }); }
  for (const s of L.sha) {
    if (s.dead > 0) { s.dead -= dt; if (s.dead <= 0) { s.x = s.hx; s.y = s.hy; } continue; }
    const dx = wr(w.x - s.x), dy = w.y - s.y, d = hyp(dx, dy); s.hunt = clamp(s.hunt + (d < 470 && w.got.length && w.med === 'sea' && w.inv <= 0 && !L.done ? 2 : -1.5) * dt, 0, 1);
    const tx = s.hunt > .5 ? dx : wr(s.hx + Math.cos(T * .4 + s.ph) * 220 - s.x), ty = s.hunt > .5 ? dy : s.hy + Math.sin(T * .55 + s.ph) * 120 - s.y, l = hyp(tx, ty) || 1, v = s.hunt > .5 ? 345 : 90, pu = .75 + .45 * Math.sin(T * 5 + s.ph);
    s.vx += (tx / l * v * pu - s.vx) * 2.4 * dt; s.vy += (ty / l * v * pu - s.vy) * 2.4 * dt; s.x += s.vx * dt; s.y = Math.max(s.y + s.vy * dt, 70); s.a += angDiff(s.a, Math.atan2(s.vy, s.vx)) * 4 * dt;
    if (d < 74) { if (w.dashT > 0) { s.dead = 16; s.hunt = 0; Snd.p('kill'); shake(6); spray(w.x + -dx, s.y, 30, 320, '#a06bff', 0, 1, 9, -40); say('Aufgelöst', w.x, w.y - 60); w.cd = 0; } else if (w.inv <= 0 && w.got.length) hurt(1, Math.atan2(dy, dx), 420); }
  }
  for (const k of L.clo) { const o = k.t; k.t = (k.t + dt) % 6; k.dx = Math.sin(T * .13 + k.x) * 90; if (o < 5.3 && k.t >= 5.3) { L.flash = Math.abs(wr(k.x - w.x)) < 1500 ? .55 : .2; k.sd = rnd(99); if (Math.abs(wr(k.x - w.x)) < 1700) Snd.p('bolt'); disturb(k.x + k.dx, 120, 2); if (Math.abs(wr(k.x + k.dx - w.x)) < 58 && w.y < 130 && w.y > k.y) { hurt(2, Math.PI / 2, 300); w.stun = .6; } } }
  for (const f of L.fish) { f.x += f.d * 46 * dt; for (let i = 0; i < f.n; i++) { const o = f.off[i], fx = f.x + o.a + o.px, fy = f.y + o.b + o.py, dx = wr(fx - w.x), dy = fy - w.y, d = hyp(dx, dy); if (d < 130) { o.px += dx / d * 420 * dt; o.py += dy / d * 420 * dt; } o.px *= 1 - .8 * dt; o.py *= 1 - .8 * dt; } }
  if (L.boss) stepBoss(L.boss, dt);
  if (L.mama) { const a = L.mama, tx = w.x + Math.sin(T * .35) * Math.min(330, VW / Z0 * .2) + w.vx * .45 - a.x, ty = clamp(w.y + Math.cos(T * .27) * 190 - 60, -900, 400) - a.y, d = hyp(tx, ty); a.ang += clamp(angDiff(a.ang, Math.atan2(ty, tx)), -1.1 * dt, 1.1 * dt); a.v += (clamp(hyp(w.vx, w.vy) * .8 + (d - 200) * 1.3, 200, 1500) - a.v) * 2.4 * dt; a.x += Math.cos(a.ang) * a.v * dt; a.y += Math.sin(a.ang) * a.v * dt * (a.y > 380 && Math.sin(a.ang) > 0 ? clamp((620 - a.y) / 240, 0, 1) : 1); const tr = Math.cos(a.ang); if (Math.abs(tr) > .3) a.rt = Math.sign(tr); a.roll += clamp(a.rt - a.roll, -1.6 * dt, 1.6 * dt); a.sp.step(a.x, a.y, a.ang, dt, 3.2, .2); a.in = Math.min(1, a.in + dt * .3); if (rnd() < .4) { const p = a.sp.p[Math.floor(rnd(14))]; spray(p.x, p.y, 1, 40, '#ffe9b8', 0, 2, 5, 0); } }
  for (let i = parts.length; i--;) { const p = parts[i]; p.t += dt; if (p.t > p.l || (p.b && p.y < surf(p.x) + 3)) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.b) { p.vx *= 1 - .8 * dt; } }
  for (let i = texts.length; i--;) if ((texts[i].t += dt) > 1.5) texts.splice(i, 1);
}

function place(s) {
  const q = w.got.shift(); q.st = 'lit'; q.slot = s; s.lit = q; s.pop = 1; L.leap++; w.air = true; w.cd = 0; if (w.med === 'air') w.vy = Math.min(w.vy, -240);
  const n = L.slots.filter(x => x.lit).length, all = n === L.slots.length; Snd.p('star', n - 1); buzz(25); slow = Math.max(slow, .1); shake(5); spray(s.x, s.y, 26, 330, '#ffe9a8', 0, 1, 6, 0);
  if (L.leap > 1) say(L.leap >= 3 ? 'Volltreffer!' : L.leap + ' in einem Sprung!', w.x, w.y - 80, 1);
  Snd.S.inten = n / L.slots.length; drawMini();
  if (endless) { const add = Math.max(2, 8 - endless.round * .7) + (L.leap > 1 ? 1 : 0); endless.time = Math.min(90, endless.time + add); endless.score++; }
  if (all) finish();
}

/* ---------- Ablauf ---------- */
function finish() {
  L.done = .001; slow = 1; Snd.p('done'); buzz([40, 60, 40, 60, 120]); say(L.fig.name, L.cx, L.cy - 130 * L.sc, 1); hint('', 0); tut = -1;
  if (endless) { setTimeout(() => { if (mode !== 'play' || !endless) return; $('fade').classList.add('on'); setTimeout(() => { if (endless) { endless.round++; endless.time = Math.min(90, endless.time + 12); nextRound(); } $('fade').classList.remove('on'); }, 480); }, 2300); return; }
  const id = L.cfg.id, o = save.lv[id] || {}, tOk = L.t <= L.cfg.goalT, jOk = L.jumps <= L.cfg.goalJ, before = moons();
  save.lv[id] = { bt: Math.min(o.bt ?? 1e9, L.t), bj: Math.min(o.bj ?? 1e9, L.jumps), t: !!(o.t || tOk), j: !!(o.j || jOk) };
  const first = L.cfg.boss && !save.won; if (L.cfg.boss) save.won = true; store();
  const lv = L; setTimeout(() => { if (L !== lv || mode !== 'play') return; if (lv.cfg.boss) ending(before); else results(tOk, jOk, before); }, 4200);
}
const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function results(tOk, jOk, before) {
  mode = 'over'; hud(false); $('ovt').textContent = L.fig.name + ' leuchtet wieder';
  const row = (ok, t, i) => `<div style="animation-delay:${.2 + i * .25}s"><i class="moon ${ok ? 'on' : ''}"></i><span>${t}</span></div>`, now = SKINS.filter(s => s.need > before && s.need <= moons());
  $('ovr').innerHTML = row(1, 'Sternbild vollendet', 0) + row(tOk, `Zeit ${fmt(L.t)}, Ziel ${fmt(L.cfg.goalT)}`, 1) + row(jOk, `${L.jumps} ${L.jumps === 1 ? 'Sprung' : 'Sprünge'}, Ziel ${L.cfg.goalJ}`, 2) + now.map(s => `<div><b>Neues Farbkleid: ${s.name}</b></div>`).join('');
  const i = LEVELS.indexOf(L.cfg); $('ovn').style.display = LEVELS[i + 1] ? '' : 'none'; $('ovn').onclick = () => story(i + 1); $('ova').className = 'sub'; $('ova').onclick = () => begin(i); $('ovm').onclick = map; $('ovm').textContent = 'Sternkarte'; show('over');
}
function endlessOver() {
  mode = 'over'; hud(false); const e = endless, rec = e.score > save.best; if (rec) { save.best = e.score; store(); } Snd.p('song');
  $('ovt').textContent = rec ? 'Neuer Bestwert' : 'Die Nacht ist vorbei'; $('ovr').innerHTML = `<div><b>${e.score} ${e.score === 1 ? 'Stern' : 'Sterne'} gesetzt</b></div><div>${e.round} ${e.round === 1 ? 'Sternbild' : 'Sternbilder'} vollendet</div><div>Bestwert: ${save.best}</div>`;
  $('ovn').style.display = 'none'; $('ova').className = 'go'; $('ova').onclick = beginEndless; $('ovm').onclick = title; $('ovm').textContent = 'Zum Titel'; show('over');
}
let endT = [];
function ending(before) {
  mode = 'end'; freeSwim = true; hud(false); show('end'); Snd.p('mama'); Snd.S.mode = 0; Snd.S.root = 50; Snd.S.boss = false;
  const mx = near(L.cx), vw = VW / cam.z / 2; // außerhalb des Bildes unbemerkt zum Sternbild holen
  if (Math.abs(w.x - cam.x) > vw + 140 || Math.abs(w.y - cam.y) > VH / cam.z / 2 + 140) { w.x = mx - Math.min(260, vw * .5); w.y = 240; w.vx = 260; w.vy = 0; w.ang = 0; w.med = 'sea'; w.sp = new Spine(w.x, w.y); } else w.x = near(w.x);
  L.mama = { x: mx, y: L.cy, ang: w.x > mx ? 0 : Math.PI, v: 200, roll: 1, rt: 1, in: 0, sp: new Spine(mx, L.cy, 14, 27) }; Sky.palette(PAL.daemmer);
  $('enb').style.visibility = 'hidden'; const el = $('ent'); el.style.opacity = 0; endT.forEach(clearTimeout); endT = [];
  const lines = ENDING.concat('Danke fürs Mitschwimmen.'); lines.forEach((s, i) => { endT.push(setTimeout(() => el.style.opacity = 0, i * 6200), setTimeout(() => { el.textContent = s; el.style.opacity = 1; if (i === 2) Snd.p('mama'); if (i === lines.length - 1) $('enb').style.visibility = 'visible'; }, i * 6200 + 850)); });
}
const SCR = ['title','map','story','over','pause','skins','opts','end'];
let backTo = 'title';
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); }
const hud = v => $('hud').classList.toggle('on', v);
function title() {
  mode = 'title'; endless = null; freeSwim = false; endT.forEach(clearTimeout); hud(false); const i = Math.max(0, LEVELS.findIndex(l => !save.lv[l.id])), all = save.lv[LEVELS[7].id];
  build({ ...LEVELS[all ? 5 : Math.min(i, 5)], boss: 0, shadows: 0, storm: 0, ice: 0, jellies: 0, lanterns: 0, geysers: 0, waves: 8, boat: 300 }, 11); L.stars = []; L.slots = [];
  if (save.won) L.mama = { x: w.x - 500, y: -200, ang: 0, v: 200, roll: 1, rt: 1, in: .4, sp: new Spine(w.x - 500, -200, 14, 27) };
  const n = Object.keys(save.lv).length; $('play').textContent = n === 0 ? 'Losschwimmen' : n < 8 ? 'Weiter: ' + LEVELS[i].place : 'Sternkarte'; $('bmap').style.display = n >= 8 || !n ? 'none' : ''; $('bend').style.display = n >= 2 ? '' : 'none'; $('bend').textContent = 'Endlose Nacht' + (save.best ? ' (' + save.best + ')' : ''); $('bskin').style.display = n ? '' : 'none';
  $('tag').textContent = save.won ? 'Der Himmel ist wieder hell. Ihr zwei passt auf ihn auf.' : 'Die Sterne sind ins Meer gefallen. Bring sie zurück.';
  $('play').onclick = () => n < 8 ? story(i) : map(); show('title');
}
const moonsHtml = n => [0, 1, 2].map(i => `<i class="moon ${i < n ? 'on' : ''}"></i>`).join('');
function map() {
  mode = 'title'; endless = null; hud(false); if (L.slots.length) title(); $('mcount').innerHTML = `<i class="moon on"></i> ${moons()} von 24`;
  $('grid').innerHTML = LEVELS.map((l, i) => { const f = FIG[l.fig], d = !!save.lv[l.id], u = unlocked(i); return `<button class="sb" data-i="${i}" ${u ? '' : 'disabled'}><svg viewBox="-135 -108 270 222" aria-hidden="true">${d ? `<path d="${f.path}" fill="#ffc36b22" stroke="#ffd99a" stroke-width="1.6"/>${f.lines ? `<path d="${f.lines}" fill="none" stroke="#ffd99a" stroke-width="1.6"/>` : ''}` : ''}<g stroke="#fff4dc" stroke-width="1.4" ${d ? '' : 'stroke-dasharray="3 5" opacity=".45"'}>${f.edges.map(([a, b]) => `<path d="M${f.pts[a]}L${f.pts[b]}"/>`).join('')}</g>${f.pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${d ? 5 : 3.4}" fill="#fff4dc" ${d ? '' : 'opacity=".7"'}/>`).join('')}</svg><b>${u ? f.name : 'Noch dunkel'}</b><span>${l.place}</span>${u ? moonsHtml(moonsOf(l.id)) : ''}</button>`; }).join('');
  for (const b of $('grid').children) b.onclick = () => { Snd.init(); Snd.p('tap'); story(+b.dataset.i); }; show('map');
}
function story(i) {
  if (mode !== 'title') title(); const l = LEVELS[i], r = save.lv[l.id]; $('stt').textContent = l.place; $('stx').innerHTML = l.story.map((s, j) => `<p style="animation-delay:${.2 + j * .9}s">${s}</p>`).join('');
  $('stg').innerHTML = `<div><i class="moon ${r ? 'on' : ''}"></i> Sternbild vollenden</div><div><i class="moon ${r?.t ? 'on' : ''}"></i> in höchstens ${fmt(l.goalT)}${r ? `, Bestzeit ${fmt(r.bt)}` : ''}</div><div><i class="moon ${r?.j ? 'on' : ''}"></i> mit höchstens ${l.goalJ} Sprüngen${r ? `, bisher ${r.bj}` : ''}</div>`; $('start').onclick = () => begin(i); show('story');
}
function begin(i) { Snd.init(); endless = null; freeSwim = false; build(LEVELS[i], 40 + i * 17); mode = 'play'; tut = i === 0 && !save.lv.anker ? 0 : -1; tutT = 0; show(''); hud(true); inp.dash = false; mouse.seen = false; Snd.p('song'); if (LEVELS[i].hint) hint(LEVELS[i].hint, 7); else hint('', 0); }
function beginEndless() { Snd.init(); endless = { time: 75, score: 0, round: 0 }; freeSwim = false; mode = 'play'; tut = -1; nextRound(); show(''); hud(true); inp.dash = false; Snd.p('song'); hint('Jeder Stern schenkt dir Zeit.', 5); }
function nextRound() {
  const n = endless.round, ks = ['anker','moewe','qualle','seepferd','baer','fuchs','schiff'], ps = Object.keys(PAL).slice(0, 7), fig = ks[(n * 3 + Math.floor(rnd(3))) % 7], f = Math.min(1, n / 8), has = p => rnd() < p;
  build({ fig, pal: ps[(n * 2 + Math.floor(rnd(2))) % 7], scale: 2.3 + f * .6, cy: -(420 + f * 420 + rnd(120)), flip: has(.5), W: 4096, depth: 950 + rnd(250), waves: 8 + f * 10, lanterns: 3 + Math.floor(rnd(4)), jellies: has(.5) ? 4 : 0, geysers: has(.6) ? 3 : 0, shadows: n > 1 ? 1 + Math.floor(rnd(1 + f * 3)) : 0, ice: has(.25) && n > 1 ? .5 : 0, storm: has(.3) && n > 2 ? 4 : 0, wind: has(.3) ? 200 : 0, aurora: has(.35) ? [[-620, 140]] : null }, 100 + Math.floor(rnd(1e6))); L.started = true;
}
function pause() { if (mode !== 'play' || L.done && !endless) return; mode = 'pause'; show('pause'); hud(false); $('again').onclick = () => endless ? beginEndless() : begin(LEVELS.indexOf(L.cfg)); }
function resume() { mode = 'play'; show(''); hud(true); inp.dash = false; last = performance.now(); }
$('pbtn').onclick = pause; $('res').onclick = resume; $('quit').onclick = title; $('enb').onclick = title; $('bmap').onclick = map; $('bend').onclick = beginEndless;
$('bskin').onclick = skins; const opts = from => { backTo = from; $('om').checked = save.m; $('os').checked = save.s; $('ov').checked = save.v; $('oc').checked = save.calm; show('opts'); }; $('bopt').onclick = () => opts('title'); $('popt').onclick = () => opts('pause');
for (const b of document.querySelectorAll('.back')) b.onclick = () => { if (b.closest('#story') && Object.keys(save.lv).length) map(); else if (b.closest('#opts') && backTo === 'pause') show('pause'); else title(); };
for (const [i, k] of [['om','m'],['os','s'],['ov','v'],['oc','calm']]) $(i).onchange = e => { save[k] = e.target.checked; store(); if (k === 'm' || k === 's') Snd.set(k, save[k]); };
Snd.set('m', save.m); Snd.set('s', save.s);
document.addEventListener('click', e => { if (e.target.closest('.scr button')) { Snd.init(); Snd.p('tap'); } }, true);
function skins() {
  $('skl').innerHTML = SKINS.map(s => { const u = moons() >= s.need; return `<button ${u ? '' : 'disabled'} data-id="${s.id}" class="${s.id === save.skin ? 'sel' : ''}"><canvas width="312" height="184"></canvas>${s.name}<small>${u ? (s.id === save.skin ? 'Ausgewählt' : 'Anziehen') : `Ab ${s.need} Monden`}</small></button>`; }).join('');
  [...$('skl').children].forEach((b, i) => { const x = b.querySelector('canvas').getContext('2d'); x.scale(2, 2); const sp = new Spine(116, 40, 14, 6.6); sp.ph = 2; for (let k = 0; k < 60; k++) sp.step(116, 40, -.12, .02, 0, .3); if (b.disabled) x.globalAlpha = .55; drawWhale(x, sp, 1, SKINS[i], { amp: .7 }); b.onclick = () => { save.skin = SKINS[i].id; store(); skins(); }; }); show('skins');
}

/* ---------- Hinweise ---------- */
let hintT = 0;
function hint(s, t = 5) { const h = $('hint'); if (s) h.textContent = s; h.classList.toggle('on', !!s); hintT = t; }
function stepHints(dt) {
  if (tut >= 0) {
    const k = inp.kind, touch = document.body.classList.contains('touch') || k !== 'keys' && !mouse.seen && matchMedia('(pointer:coarse)').matches, lit = L.slots.filter(s => s.lit).length; tutT += dt;
    if (touch) document.body.classList.add('touch');
    const S = [
      [touch ? 'Leg den Daumen irgendwo auf und zieh. Der Wal schwimmt dorthin.' : 'Der Wal folgt deiner Maus. Pfeiltasten gehen auch.', () => tutT > 3.5 && inp.m > .2],
      ['Unten leuchten gefallene Sterne. Schwimm hindurch, du kannst drei auf einmal tragen.', () => w.got.length || lit],
      [touch ? 'Der Knopf rechts ist dein Flossenschlag. Er macht dich schnell.' : 'Klick oder Leertaste ist dein Flossenschlag. Er macht dich schnell.', () => (L.dashes || 0) >= 2],
      ['Hol in der Tiefe Schwung, schwimm steil nach oben und spring durch einen leeren Stern im Sternbild.', () => lit >= 1],
      ['Auch in der Luft hast du einen Flossenschlag. Jeder gesetzte Stern schenkt dir einen neuen.', () => tutT > 7 && lit >= 2],
      ['Tauch mit der Nase voran ein, dann nimmst du deinen Schwung mit.', () => tutT > 6]];
    if (S[tut][1]()) { tut++; tutT = 0; if (tut >= S.length) { tut = -1; hint('', 0); return; } }
    if (tutT > (tut ? .5 : 0)) { const h = $('hint'); if (h.textContent !== S[tut][0] || !h.classList.contains('on')) hint(S[tut][0], 1); }
  } else if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
}
function drawMini() {
  const x = $('mini').getContext('2d'); x.clearRect(0, 0, 208, 156); if (!L || !L.slots.length) return; x.save(); x.translate(104, 74); x.scale(.8 * L.flip, .8); x.lineCap = 'round';
  for (const [a, b] of L.fig.edges) { const p = L.fig.pts[a], q = L.fig.pts[b], on = L.slots[a].lit && L.slots[b].lit; x.strokeStyle = on ? '#ffd99a' : '#fff4dc55'; x.lineWidth = on ? 4 : 2.5; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); }
  L.fig.pts.forEach((p, i) => { x.beginPath(); x.arc(p[0], p[1], L.slots[i].lit ? 9 : 7, 0, TAU); x.fillStyle = L.slots[i].lit ? '#ffd27a' : '#1a2a4c'; x.strokeStyle = '#fff4dc'; x.lineWidth = 2.5; x.fill(); if (!L.slots[i].lit) x.stroke(); }); x.restore();
}
let s1 = '', s2 = '', rg = -1, mv = 1;
function stepHud() {
  const n = L.slots.filter(s => s.lit).length; let a, b;
  if (endless) { a = Math.max(0, Math.ceil(endless.time)) + ' s'; b = endless.score + (endless.score === 1 ? ' Stern' : ' Sterne'); } else { a = n + ' von ' + L.slots.length; b = fmt(L.t) + ' · ' + L.jumps + (L.jumps === 1 ? ' Sprung' : ' Sprünge'); }
  if (a !== s1) $('s1').textContent = s1 = a; if (b !== s2) $('s2').textContent = s2 = b;
  const see = Math.abs(wr(L.cx - cam.x)) < VW / cam.z / 2 + 40 * L.sc && L.cy + 90 * L.sc > cam.y - VH / cam.z / 2 ? 0 : 1; if (see !== mv) { mv = see; $('mini').style.opacity = see; }
  const r = w.med === 'air' ? (w.air ? 100 : 0) : Math.round(clamp(1 - w.cd / .85, 0, 1) * 100); if (r !== rg) { rg = r; $('ring').style.strokeDasharray = r + ' 100'; $('ring').style.opacity = r ? 1 : 0; $('dash').style.opacity = r === 100 ? 1 : .55; }
}

/* ---------- Zeichnen ---------- */
function drawFigure() {
  if (!L.slots.length) return; const X = near(L.cx), S = L.slots, ox = X - L.cx, k = L.reveal;
  if (Math.abs(X - cam.x) > VW / cam.z / 2 + 160 * L.sc) return;
  if (k > 0 && !L.mama) { c.save(); c.translate(X, L.cy); c.scale(L.sc * L.flip, L.sc); c.globalAlpha = k * .3; c.fillStyle = '#ffd99a'; c.fill(L.fig.p2d); c.globalAlpha = k; c.strokeStyle = '#ffe9bd'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.setLineDash([900 * k, 2000]); c.stroke(L.fig.p2d); if (L.fig.l2d) c.stroke(L.fig.l2d); c.restore(); }
  if (L.mama) c.globalAlpha = Math.max(0, 1 - L.mama.in * 1.4); if (c.globalAlpha <= 0) { c.globalAlpha = 1; return; } const ga = c.globalAlpha;
  c.lineCap = 'round';
  for (const [a, b] of L.fig.edges) { const p = S[a], q = S[b], on = p.lit && q.lit; c.setLineDash(on ? [] : [3, 13]); c.strokeStyle = on ? '#ffe3a6' : '#ffffff'; c.globalAlpha = ga * (on ? .85 : .5); c.lineWidth = on ? 4 : 3; c.beginPath(); c.moveTo(p.x + ox, p.y); c.lineTo(q.x + ox, q.y); c.stroke(); }
  c.setLineDash([]); c.globalAlpha = ga;
  for (const s of S) if (!s.lit) { const x = s.x + ox, pu = w.got.length ? 1 + .13 * Math.sin(T * 5 + s.i) : 1; c.globalAlpha = ga * (w.got.length ? 1 : .75); c.fillStyle = '#14213d66'; c.beginPath(); c.arc(x, s.y, 25 * pu, 0, TAU); c.fill(); c.save(); c.translate(x, s.y); c.scale(13 * pu, 13 * pu); c.strokeStyle = '#fff4dc'; c.lineWidth = .22; c.lineJoin = 'round'; c.stroke(STAR); c.restore(); if (w.got.length) { c.strokeStyle = '#ffc36b'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, s.y, 25 * pu + 5, 0, TAU); c.stroke(); } c.globalAlpha = ga; }
  c.globalAlpha = 1;
}
function drawBed(x0, x1) {
  const pal = PAL[L.cfg.pal].c, yb = L.depth + 900;
  for (const d of L.dec) { const x = near(d.x); if (x < x0 - 80 || x > x1 + 80) continue; const y = bed(d.x) + 8;
    if (d.k === 'kelp') { c.strokeStyle = d.v > .5 ? L.kc1 : L.kc2; c.lineCap = 'round'; for (let j = 0; j < 3; j++) { const h = d.h * (1 - j * .22), sw = Math.sin(T * .8 + d.ph + j) * h * .16; c.lineWidth = 9 - j * 2; c.beginPath(); c.moveTo(x + j * 14, y + 10); c.bezierCurveTo(x + j * 14 - sw * .6, y - h * .35, x + j * 14 + sw * 1.6, y - h * .65, x + j * 14 + sw, y - h); c.stroke(); } }
    else if (d.k === 'coral') { c.strokeStyle = d.v > .5 ? L.cc1 : L.cc2; c.lineCap = 'round'; const br = (x, y, a, l, n) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; c.lineWidth = n * 3.4; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); if (n > 1) { br(X, Y, a - .5, l * .74, n - 1); br(X, Y, a + .42, l * .7, n - 1); } }; br(x, y + 8, -Math.PI / 2 + Math.sin(d.ph) * .15, 34 * d.s, 4); }
    else { c.fillStyle = L.rc; c.beginPath(); c.ellipse(x, y + 6, 46 * d.s, 30 * d.s, .1, Math.PI, TAU); c.fill(); c.beginPath(); c.ellipse(x + 34 * d.s, y + 8, 26 * d.s, 18 * d.s, 0, Math.PI, TAU); c.fill(); } }
  c.beginPath(); c.moveTo(x0 - 20, yb); for (let x = x0 - 20; x <= x1 + 40; x += 24) c.lineTo(x, bed(x)); c.lineTo(x1 + 40, yb); c.closePath();
  const g = c.createLinearGradient(0, L.depth - 190, 0, L.depth + 190); g.addColorStop(0, L.bc1); g.addColorStop(1, L.bc2); c.fillStyle = g; c.fill(); c.strokeStyle = pal[4]; c.globalAlpha = .28; c.lineWidth = 4; c.stroke(); c.globalAlpha = 1;
}
function tint() {
  const p = PAL[L.cfg.pal].c.map(Sky.hex), mix = (a, b, t) => '#' + a.map((v, i) => Math.round(clamp(lerp(v, b[i], t), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  L.bc1 = mix(p[6], [0,0,0], .25); L.bc2 = mix(p[6], [0,0,0], .62); L.rc = mix(p[6], [0,0,0], .12); L.kc1 = mix(p[5], [.02,.2,.12], .55); L.kc2 = mix(p[6], [.05,.35,.25], .3); L.cc1 = mix([.85,.35,.45], p[6], .52); L.cc2 = mix([.85,.55,.3], p[6], .58); L.fc = mix(p[4], [1,1,1], .35); L.pal = p;
}
function drawBoss(b) {
  if (b.mode === 'gone') return; const sp = b.sp, off = near(b.x) - b.x, P = sp.p, pul = .5 + .5 * Math.sin(T * 6);
  if (b.mode === 'tele') { const x = near(b.tgt.x); c.strokeStyle = '#ff6fa8'; c.globalAlpha = .35 + .35 * pul; c.lineWidth = 5; c.setLineDash([16, 18]); c.beginPath(); c.moveTo(x, b.y - 120); c.lineTo(x, b.tgt.y); c.stroke(); c.setLineDash([]); c.lineWidth = 4; c.beginPath(); c.arc(x, b.tgt.y, 60 + pul * 14, 0, TAU); c.stroke(); c.globalAlpha = 1; }
  c.save(); c.translate(off, 0); const wd = i => [78, 92, 96, 92, 86, 78, 70, 62, 54, 47, 40, 34, 28, 23, 18, 14, 10, 6][i], A = [], B = [], s = b.roll >= 0 ? 1 : -1;
  c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i += 3) blob('#8a2be2', P[i].x, P[i].y, wd(i) * 2.4, .3); c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < sp.n; i++) { const q = P[i], nx = -Math.sin(q.a), ny = Math.cos(q.a), k = wd(i) + Math.sin(T * 3 - i) * 3; A.push([q.x + nx * k, q.y + ny * k]); B.push([q.x - nx * k, q.y - ny * k]); }
  // Rückenstacheln und Schwanz
  c.fillStyle = '#3a1560'; const D = s > 0 ? B : A; for (let i = 1; i < 15; i++) { const q = P[i], d = D[i], h = 34 - i * 1.3, nx = d[0] - q.x, ny = d[1] - q.y, l = hyp(nx, ny); c.beginPath(); c.moveTo(d[0] + Math.cos(q.a) * 15, d[1] + Math.sin(q.a) * 15); c.lineTo(d[0] + nx / l * h - Math.cos(q.a) * 22, d[1] + ny / l * h - Math.sin(q.a) * 22); c.lineTo(d[0] - Math.cos(q.a) * 15, d[1] - Math.sin(q.a) * 15); c.fill(); }
  const t = P[17], sw = Math.sin(T * 5) * .4; c.save(); c.translate(t.x, t.y); c.rotate(t.a + sw); c.beginPath(); c.moveTo(10, 0); c.quadraticCurveTo(-30, -20, -78, -62); c.quadraticCurveTo(-52, 0, -78, 62); c.quadraticCurveTo(-30, 20, 10, 0); c.fill(); c.restore();
  const h = P[0], cx = Math.cos(h.a), cy = Math.sin(h.a), nz = [h.x + cx * 74, h.y + cy * 74];
  c.beginPath(); c.moveTo(nz[0], nz[1]); const go = a => { for (let i = 0; i < a.length - 1; i++) c.quadraticCurveTo(a[i][0], a[i][1], (a[i][0] + a[i + 1][0]) / 2, (a[i][1] + a[i + 1][1]) / 2); }; c.quadraticCurveTo(nz[0] - Math.sin(h.a) * 60, nz[1] + Math.cos(h.a) * 60, A[0][0], A[0][1]); go(A); go(B.slice().reverse()); c.quadraticCurveTo(nz[0] + Math.sin(h.a) * 60, nz[1] - Math.cos(h.a) * 60, nz[0], nz[1]); c.closePath();
  const g = c.createRadialGradient(h.x, h.y, 20, h.x, h.y, 420); g.addColorStop(0, b.hit > 0 ? '#ff9ecb' : '#2a0f47'); g.addColorStop(1, b.hit > 0 ? '#a04b8f' : '#0c0418'); c.fillStyle = g; c.fill(); c.strokeStyle = '#b45cff'; c.globalAlpha = .75; c.lineWidth = 4; c.stroke(); c.globalAlpha = 1;
  for (let i = 3; i < 15; i++) { c.fillStyle = '#d68bff'; c.globalAlpha = .4 + .4 * Math.sin(T * 4 - i * .7); c.beginPath(); c.arc(P[i].x, P[i].y, 7 - i * .3, 0, TAU); c.fill(); } c.globalAlpha = 1;
  // Gesicht
  c.save(); c.translate(h.x, h.y); c.rotate(h.a); c.scale(1, s); const op = b.mode === 'leap' || b.mode === 'tele' ? 1 : .45 + .15 * Math.sin(T * 2);
  c.fillStyle = '#05010c'; c.beginPath(); c.moveTo(78, 2); c.quadraticCurveTo(30, 6, -22, 30); c.quadraticCurveTo(20, 40 + op * 46, 66, 24 + op * 34); c.closePath(); c.fill();
  c.fillStyle = '#f4e6ff'; for (let i = 0; i < 6; i++) { const x = 68 - i * 14, y = 4 + i * 3.6; c.beginPath(); c.moveTo(x + 5, y); c.lineTo(x - 1, y + 17 + (i % 2) * 6); c.lineTo(x - 6, y + 2); c.fill(); if (i < 5) { const y2 = 26 + op * 34 + i * 1.2; c.beginPath(); c.moveTo(x - 8, y2); c.lineTo(x - 13, y2 - 15); c.lineTo(x - 18, y2 + 1); c.fill(); } }
  const eye = b.mode === 'stun'; c.fillStyle = eye ? '#7a5a8a' : '#ff4f8b'; c.beginPath(); c.ellipse(24, -28, 15, eye ? 4 : 12, .25, 0, TAU); c.fill(); if (!eye) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(27, -27, 4, 8, .25, 0, TAU); c.fill(); }
  c.strokeStyle = '#6a3a9a'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, -66); c.bezierCurveTo(40, -130, 100, -120, 118, -72); c.stroke(); c.restore(); c.restore();
  const q = lure(b), x = near(q.x), vul = b.inv <= 0; star(x, q.y, vul ? 19 + pul * 3 : 12, T, vul ? '#fff6d8' : '#c9a3c9', vul ? '#ffb84d' : '#8a5a9a', vul ? 1 : .4); if (vul) { c.strokeStyle = '#ffe9a8'; c.lineWidth = 3; c.globalAlpha = .7; c.beginPath(); c.arc(x, q.y, 36 + pul * 10, 0, TAU); c.stroke(); c.globalAlpha = 1; }
}
function render() {
  const z = cam.z, sh = cam.shake, ox = sh ? rnd(-sh, sh) : 0, oy = sh ? rnd(-sh, sh) : 0, cc = { x: cam.x + ox, y: cam.y + oy };
  if (!L.pal) tint();
  Sky.draw(VW, VH, cc, z, T, L.W, L.depth, L.hs, L.flash);
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, VW, VH);
  const hw = VW / 2 / z, hh = VH / 2 / z, x0 = cc.x - hw, x1 = cc.x + hw, vis = (x, m = 100) => x > x0 - m && x < x1 + m;
  if (!Sky.ok) { const p = PAL[L.cfg.pal].c, s = VH / 2 - cc.y * z, g = c.createLinearGradient(0, s - 1300 * z, 0, s); g.addColorStop(0, p[0]); g.addColorStop(.65, p[1]); g.addColorStop(1, p[2]); c.fillStyle = g; c.fillRect(0, 0, VW, VH); }
  c.translate(VW / 2, VH / 2); c.scale(z, z); c.translate(-cc.x, -cc.y);
  if (!Sky.ok) { const p = PAL[L.cfg.pal].c, g = c.createLinearGradient(0, 0, 0, L.depth); g.addColorStop(0, p[4]); g.addColorStop(.45, p[5]); g.addColorStop(1, p[6]); c.fillStyle = g; c.beginPath(); c.moveTo(x0, cc.y + hh + 50); for (let x = x0; x < x1 + 20; x += 18) c.lineTo(x, surf(x)); c.lineTo(x1 + 20, cc.y + hh + 50); c.fill(); }
  // Nordlicht
  if (L.aur.length) { // in Gerätepixeln zeichnen, sonst entstehen Nähte zwischen den Streifen
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; const st = 10, q = z * DPR, px = x => Math.round((x - cc.x) * q + fg.width / 2), py = y => (y - cc.y) * q + fg.height / 2;
    for (const b of L.aur) for (let x = Math.floor(x0 / st) * st; x < x1 + st; x += st) { const y = auY(b, x), f = .5 + .28 * Math.sin(x * .013 + T * .9 + b.s) + .22 * Math.sin(x * .031 - T * 1.3), h = b.th * (2.1 + f * 1.1), a = px(x); c.globalAlpha = .4 + .42 * f; c.drawImage(auSprite, a, py(y + b.th * .62 - h), px(x + st) - a, h * q); }
    c.restore(); }
  // Gewitterwolken
  for (const k of L.clo) { const x = near(k.x + (k.dx || 0)); if (!vis(x, 260)) continue; const ch = k.t > 3.9 && k.t < 5.3 ? (k.t - 3.9) / 1.4 : 0;
    if (ch) { c.globalAlpha = .2 + .4 * ch * (Math.sin(T * 40) > 0 ? 1 : .4); c.strokeStyle = '#ffe98a'; c.lineWidth = 3; c.setLineDash([6, 22]); c.beginPath(); c.moveTo(x, k.y + 60); c.lineTo(x, 0); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    if (k.t >= 5.3 && k.t < 5.62) { const R = seeded(Math.floor(k.sd * 97 + Math.floor(k.t * 24))); c.globalAlpha = 1 - (k.t - 5.3) * 2.6; for (const [lw, col] of [[22, '#ffe98a55'], [7, '#fffbe0']]) { const R2 = seeded(Math.floor(k.sd * 97 + Math.floor(k.t * 24))); c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, k.y + 40); for (let y = k.y + 110; y < 0; y += 78) c.lineTo(x + (R2() - .5) * 84, y); c.lineTo(x, 10); c.stroke(); } c.globalAlpha = 1; }
    c.fillStyle = '#1c222c'; c.beginPath(); for (const [a, b, r] of [[-110, 10, 58], [-50, -24, 80], [24, -34, 88], [96, -4, 66], [140, 22, 40], [0, 26, 70]]) { c.moveTo(x + (a + r) * k.k, k.y + b * k.k); c.arc(x + a * k.k, k.y + b * k.k, r * k.k, 0, TAU); } c.fill(); c.fillStyle = '#4b5666'; c.beginPath(); for (const [a, b, r] of [[-54, -44, 50], [20, -58, 58], [92, -22, 40]]) { c.moveTo(x + a + r, k.y + b); c.arc(x + a, k.y + b, r, 0, TAU); } c.fill(); if (ch) { c.globalCompositeOperation = 'lighter'; blob('#ffe98a', x, k.y + 20, 190, ch * (Math.sin(T * 33) > 0 ? .8 : .35)); c.globalCompositeOperation = 'source-over'; } }
  drawFigure();
  // Möwen
  c.strokeStyle = '#fff4dc'; c.lineCap = 'round'; for (const g of L.gulls) { const x = near(g.x); if (!vis(x)) continue; const f = Math.sin(T * 5 + g.ph) * 7, y = g.y + Math.sin(T * .6 + g.ph) * 20; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 17, y - f); c.quadraticCurveTo(x - 7, y - 6 - f * .4, x, y); c.quadraticCurveTo(x + 7, y - 6 - f * .4, x + 17, y - f); c.stroke(); }
  // Laternen
  for (const l of L.lan) { const x = near(l.x), y = l.y + (l.dy || 0); if (!vis(x)) continue; const on = l.cd <= 0, col = ['#ff9a4d', '#ff7a6b', '#ffc24d'][l.col]; c.save(); c.translate(x, y); c.rotate(Math.sin(T + l.ph) * .08); c.globalAlpha = on ? 1 : .35; if (on) { c.globalCompositeOperation = 'lighter'; blob(col, 0, 0, 105, .75); c.globalCompositeOperation = 'source-over'; } c.fillStyle = on ? col : '#6b5a6e'; c.beginPath(); c.moveTo(-17, 25); c.bezierCurveTo(-34, -4, -28, -34, 0, -35); c.bezierCurveTo(28, -34, 34, -4, 17, 25); c.closePath(); c.fill(); if (on) blob('#fff3c4', 0, 10, 32, .95); c.strokeStyle = '#7a2f33'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-17, 26); c.lineTo(17, 26); c.stroke(); c.restore(); }
  // Boot
  if (L.boat) { const x = near(L.boat.x); if (vis(x, 160)) { const y = surf(x), a = Math.atan2(surf(x + 40) - surf(x - 40), 80); c.save(); c.translate(x, y + 5); c.rotate(a); c.fillStyle = '#5a2d3c'; c.beginPath(); c.moveTo(-70, -20); c.quadraticCurveTo(0, -8, 74, -28); c.quadraticCurveTo(58, 16, 34, 18); c.lineTo(-42, 18); c.quadraticCurveTo(-64, 10, -70, -20); c.fill(); c.strokeStyle = '#fff4dc'; c.lineWidth = 4; c.beginPath(); c.moveTo(-68, -16); c.quadraticCurveTo(0, -4, 72, -24); c.stroke(); c.fillStyle = '#e9d9c0'; c.fillRect(-34, -48, 38, 36); c.fillStyle = '#c4504a'; c.beginPath(); c.roundRect(-39, -56, 48, 10, 4); c.fill(); c.fillStyle = '#ffd98a'; c.fillRect(-27, -40, 13, 13); c.strokeStyle = '#3b2030'; c.beginPath(); c.moveTo(26, -14); c.lineTo(26, -82); c.stroke(); blob('#ffd98a', 26, -84, 40, .9); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(26, -84, 5, 0, TAU); c.fill(); c.restore(); } }
  // Quellen
  for (const g of L.gey) { const x = near(g.x); if (!vis(x)) continue; const by = bed(g.x), gr = c.createLinearGradient(x - 78, 0, x + 78, 0); gr.addColorStop(0, '#ffffff00'); gr.addColorStop(.5, '#d6fff630'); gr.addColorStop(1, '#ffffff00'); c.fillStyle = gr; c.fillRect(x - 78, surf(x), 156, by - surf(x)); c.strokeStyle = '#e8fffb'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; for (let i = 0; i < 9; i++) { const y = by - ((T * 330 + i * by / 9 + g.ph * 50) % by), f = Math.min(1, (by - y) / 120, (y + 20) / 120); c.globalAlpha = Math.max(0, f) * .42; c.beginPath(); c.moveTo(x - 26, y + 18); c.lineTo(x, y); c.lineTo(x + 26, y + 18); c.stroke(); } c.globalAlpha = 1; }
  // Fische
  c.fillStyle = L.fc; for (const f of L.fish) { const X = near(f.x); if (!vis(X, 260)) continue; c.globalAlpha = .62; for (let i = 0; i < f.n; i++) { const o = f.off[i], x = X + o.a + o.px, y = Math.max(f.y + o.b + o.py + Math.sin(T * 2 + i) * 5, 24), tl = Math.sin(T * 9 + i * 2) * 3; c.beginPath(); c.ellipse(x, y, 10, 4.2, 0, 0, TAU); c.moveTo(x - f.d * 8, y); c.lineTo(x - f.d * 17, y - 5 + tl); c.lineTo(x - f.d * 17, y + 5 + tl); c.fill(); } } c.globalAlpha = 1;
  drawBed(x0, x1);
  // Schattenkalmare
  for (const s of L.sha) { if (s.dead > 0) continue; const x = near(s.x); if (!vis(x)) continue; const al = s.hunt; c.save(); c.translate(x, s.y); c.globalCompositeOperation = 'lighter'; blob('#7a3cff', 0, 0, 110, .35 + al * .3); c.globalCompositeOperation = 'source-over'; c.rotate(s.a); c.strokeStyle = '#1a0a33'; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const y = (i - 2.5) * 8, q = Math.sin(T * 6 + i + s.ph) * 11; c.lineWidth = 7 - Math.abs(i - 2.5); c.beginPath(); c.moveTo(8, y * .8); c.bezierCurveTo(32, y * 1.6 + q * .4, 48, y * 1.2 - q, 70, y * (1.7 - al) + q); c.stroke(); } const k = 1 + .08 * Math.sin(T * 5 + s.ph); c.fillStyle = '#1a0a33'; c.strokeStyle = '#8d5bff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(18, 0); c.bezierCurveTo(18, 28 / k, -26, 30 / k, -62 * k, 0); c.bezierCurveTo(-26, -30 / k, 18, -28 / k, 18, 0); c.fill(); c.stroke(); c.fillStyle = al > .5 ? '#ff5a9a' : '#d6b8ff'; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(0, e * 10, 6, 5, 0, 0, TAU); c.fill(); } c.fillStyle = '#12061f'; for (const e of [-1, 1]) { c.beginPath(); c.arc(2, e * 10, 2.4, 0, TAU); c.fill(); } c.restore(); }
  // Quallen
  for (const j of L.jel) { const x = near(j.x); if (!vis(x)) continue; const y = surf(x) + 8 + j.sq * 34, k = 1 - j.sq * .45 + Math.sin(T * 1.8 + j.ph) * .04, col = ['#ff9fd6', '#b79bff', '#ffc39b'][j.v]; c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; blob(col, 0, 10, 150, .45); c.globalCompositeOperation = 'source-over'; c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round'; c.globalAlpha = .75; for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 21, q = Math.sin(T * 1.6 + i + j.ph) * 13; c.beginPath(); c.moveTo(a, 22); c.bezierCurveTo(a + q, 54, a - q, 84, a + q * 1.2, 112 + (i % 2) * 26); c.stroke(); } c.globalAlpha = .93; c.fillStyle = col; c.beginPath(); c.moveTo(-76 / k, 26); c.bezierCurveTo(-78 / k, -44 * k, 78 / k, -44 * k, 76 / k, 26); for (let i = 0; i < 5; i++) { const a = 76 - (i + 1) * 30.4; c.quadraticCurveTo((a + 15) / k, 40, a / k, 26); } c.fill(); c.globalAlpha = .5; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-26 / k, -6 * k, 20 / k, 7, -.4, 0, TAU); c.fill(); c.restore(); }
  if (L.boss) drawBoss(L.boss);
  // Sterne im Meer und am Himmel
  for (const s of L.stars) { if (s.st === 'boss' || s.st === 'got') continue; const x = near(s.x); if (!vis(x)) continue; if (s.st === 'sea') { const y = s.y + Math.sin(T * 1.6 + s.ph) * 6; star(x, y, 14, Math.sin(T * .8 + s.ph) * .4, '#fff6d8', '#ffc65c', .85 + .15 * Math.sin(T * 3 + s.ph)); } else if (!L.mama || L.mama.in < .7) { const p = s.slot.pop; star(x, s.y, 14 + p * 14 + Math.sin(T * 3 + s.slot.i) * .8, p * 3, '#fffdf2', '#ffd88a', L.mama ? 1 - L.mama.in : 1); } }
  if (L.mama) { const a = L.mama, d = near(a.x) - a.x; c.save(); c.translate(d, 0); c.globalAlpha = a.in; c.globalCompositeOperation = 'lighter'; for (const i of [1, 4, 7, 10]) blob('#ffd9a0', a.sp.p[i].x, a.sp.p[i].y, 170, .3); c.globalCompositeOperation = 'source-over'; drawWhale(c, a.sp, a.roll, { back: '#6d6fe0', dark: '#2c2676', belly: '#ffe3b8', fin: '#5753c4', spot: '#fff6d0' }, { star: 1, eye: 1, alpha: .92, amp: .9 }); c.restore(); }
  // Wal
  for (let i = w.got.length; i--;) { const s = w.got[i]; star(s.x, s.y, 10.5, T * 2 + i, '#fff6d8', '#ffc65c', .8); }
  if (!(w.inv > 0 && Math.sin(T * 34) > .4)) { if (w.dashT > 0 || w.got.length || skin().glow) { c.globalCompositeOperation = 'lighter'; blob(skin().glow ? '#b79bff' : '#ffe3a6', w.sp.p[4].x, w.sp.p[4].y, 130, w.dashT > 0 ? .5 : .22); c.globalCompositeOperation = 'source-over'; } drawWhale(c, w.sp, w.roll, skin(), { amp: w.med === 'air' ? .5 : 1, blink: T % 4.3 < .13 }); }
  // Wasserlinie und Eis
  c.lineJoin = 'round'; c.beginPath(); for (let x = x0 - 10; x < x1 + 20; x += 10) c.lineTo(x, surf(x)); c.strokeStyle = '#ffffff'; c.globalAlpha = .75; c.lineWidth = 3; c.stroke(); c.globalAlpha = .16; c.lineWidth = 13; c.stroke(); c.globalAlpha = 1;
  for (const i of L.ice) { const x = near(i.x); if (!vis(x)) continue; const y = surf(i.x), a = i.w / 2 - 3; if (i.br > 0) { if (i.br < 2) { c.globalAlpha = 1 - i.br / 2; } else { c.fillStyle = '#eaf7ff'; c.globalAlpha = .8; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(x - 40 + k * 38, surf(i.x - 40 + k * 38) + 2, 9 + k * 2, 5, .1 * Math.sin(T + k), 0, TAU); c.fill(); } c.globalAlpha = 1; continue; } } c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(x - a, y - 9); c.lineTo(x - a * .3, y - 13 - Math.sin(i.s) * 3); c.lineTo(x + a, y - 9); c.lineTo(x + a, y + 4); c.lineTo(x - a, y + 4); c.fill(); c.fillStyle = '#8fd0e6'; c.globalAlpha *= .85; c.beginPath(); c.moveTo(x - a, y + 3); c.lineTo(x + a, y + 3); c.lineTo(x + a * .7, y + i.h); c.lineTo(x + a * .1, y + i.h * .7); c.lineTo(x - a * .55, y + i.h * 1.15); c.fill(); c.globalAlpha = 1; }
  // Teilchen
  for (const p of parts) { const x = near(p.x); if (!vis(x, 20)) continue; const k = 1 - p.t / p.l; if (p.b) { c.strokeStyle = p.col; c.globalAlpha = k * .7; c.lineWidth = 1.6; c.beginPath(); c.arc(x, p.y, p.r, 0, TAU); c.stroke(); } else { c.fillStyle = p.col; c.globalAlpha = Math.min(1, k * 1.6); c.beginPath(); c.arc(x, p.y, p.r * (.35 + k * .65), 0, TAU); c.fill(); } } c.globalAlpha = 1;
  // Schrift
  c.textAlign = 'center'; for (const t of texts) { const k = t.t / 1.5, s = (t.big ? 40 : 28) * Math.min(1, t.t * 9 + .3); c.font = `${s}px Caprasimo, Georgia, serif`; c.globalAlpha = Math.min(1, (1 - k) * 2.4); c.lineWidth = 7; c.strokeStyle = '#14213dbb'; const y = t.y - k * 46, x = near(t.x); c.strokeText(t.s, x, y); c.fillStyle = t.big ? '#ffd98a' : '#fff4dc'; c.fillText(t.s, x, y); } c.globalAlpha = 1;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (mode === 'play' && !L.done) pointers(z);
  if (joy.id !== null && (mode === 'play' || mode === 'end')) { c.globalAlpha = .4; c.strokeStyle = '#fff4dc'; c.lineWidth = 3; c.beginPath(); c.arc(joy.x, joy.y, 50, 0, TAU); c.stroke(); c.fillStyle = '#fff4dc'; const d = hyp(joy.dx, joy.dy), k = Math.min(1, 50 / (d || 1)); c.beginPath(); c.arc(joy.x + joy.dx * k, joy.y + joy.dy * k, 20, 0, TAU); c.fill(); c.globalAlpha = 1; }
}
function pointers(z) { // Pfeile am Bildrand: Stern im Meer oder Sternbild
  const list = [], open = L.slots.filter(s => !s.lit), d = s => hyp(wr(s.x - w.x), s.y - w.y);
  if (w.got.length && open.length) list.push([open.reduce((a, b) => d(a) < d(b) ? a : b), 0]);
  const sea = L.stars.filter(s => s.st === 'sea'); if (sea.length && w.got.length < CARRY) list.push([sea.reduce((a, b) => d(a) < d(b) ? a : b), 1]);
  if (L.boss && L.boss.mode !== 'gone' && L.boss.inv <= 0) list.push([lure(L.boss), 2]);
  for (const [t, k] of list) { const x = wr(t.x - cam.x) * z, y = (t.y - cam.y) * z, m = 34, W = VW / 2 - m, up = $('hint').classList.contains('on') && y > 0 ? 74 : 0, H = VH / 2 - m - 6 - (document.body.classList.contains('touch') && VH > VW && y > 0 ? up * 2.4 : up); if (Math.abs(x) < W + 10 && Math.abs(y) < VH / 2 - m + 4) continue; const f = Math.min(W / Math.abs(x || 1), H / Math.abs(y || 1)), px = VW / 2 + x * f, py = VH / 2 + y * f, a = Math.atan2(y, x); c.save(); c.translate(px, py); c.fillStyle = k === 2 ? '#ff5a9a' : '#14213dcc'; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill(); c.save(); c.rotate(a); c.fillStyle = k === 2 ? '#ff5a9a' : k ? '#ffc65c' : '#fff4dc'; c.beginPath(); c.moveTo(28, 0); c.lineTo(17, -8); c.lineTo(17, 8); c.fill(); c.restore(); c.scale(8.5, 8.5); if (k) { c.fillStyle = k === 2 ? '#fff' : '#ffd98a'; c.fill(STAR); } else { c.strokeStyle = '#fff4dc'; c.lineWidth = .24; c.stroke(STAR); } c.restore(); }
}

/* ---------- Schleife ---------- */
let last = performance.now(), acc = 0, ft = 16, ftN = 0;
function camera(dt) {
  const sky = clamp(-w.y / 1300, 0, 1), sp = hyp(w.vx, w.vy); let tx = w.x + w.vx * .28, ty = w.y + w.vy * (w.med === 'air' ? .1 : .2), tz = Z0 * lerp(1, .66, Math.pow(sky, .8)) * lerp(1, .92, clamp(sp / 1300, 0, 1));
  if (mode === 'title') { ty = -VH / Z0 * .1 + clamp(w.y, -500, 300) * .3; tx = w.x + w.vx * .1; tz = Z0 * .92; }
  if (L.done) { const k = L.mama ? 0 : 1, fitW = Math.min(VW / (330 * L.sc), VH / (300 * L.sc)); if (k) { tx = cam.x + wr(L.cx - cam.x); ty = L.cy; tz = Math.min(fitW, Z0); if (mode === 'over' && !endless) { if (VW > VH) { tz = Math.min(tz, VW * .46 / (290 * L.sc)); tx += VW * .25 / tz; } else ty += VH * .2 / tz; } } else { const a = L.mama, f = Math.min(1, (L.mt = (L.mt || 0) + dt) / 2); tz = Math.max(Z0 * .3, Math.min(Z0 * (VW > VH ? .72 : .55), VW * .72 / (Math.abs(w.x - a.x) + 480), VH * .5 / (Math.abs(w.y - a.y) + 200))); tx = lerp(a.x, w.x, .5 * f) + w.vx * .2 * f; ty = lerp(a.y, w.y, .5 * f) + VH * .14 / tz; } }
  const hh = VH / 2 / cam.z; ty = Math.min(ty, L.depth + 40 - hh * .8);
  const a = 1 - Math.exp(-dt * (L.done ? (L.mama ? 5 : 2) : 5)), b = 1 - Math.exp(-dt * 1.9); cam.x += (tx - cam.x) * a; cam.y += (ty - cam.y) * a; cam.z += (tz - cam.z) * b; cam.shake *= Math.exp(-7 * dt); if (cam.shake < .3) cam.shake = 0;
}
function advance(dt) {
  T += dt; let I;
  const auto = mode === 'title' || L.done && !freeSwim || window.HW?.auto;
  if (auto) { I = bot(mode === 'title' || L.done); } else { readInput(); I = inp; if (!L.started && (inp.m > .15 || inp.dash)) L.started = true; }
  if (window.HW?.auto) L.started = true;
  if (slow > 0) slow -= dt;
  acc += dt * (slow > 0 ? .3 : 1); let n = 0;
  while (acc >= STEP && n++ < 14) { stepWhale(STEP, I); stepWorld(STEP); I.dash = false; acc -= STEP; } if (n >= 14) acc = 0;
  if (n) inp.dash = false;
  if (L.done) { L.done += dt; L.reveal = clamp((L.done - .5) / 2, 0, 1); }
  if (mode === 'play') { stepHints(dt); if (endless && !L.done) { endless.time -= dt; if (endless.time <= 0) endlessOver(); } }
  camera(dt);
}
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); ft = ft * .95 + (t - last) * .05; last = t;
  if (++ftN % 90 === 0) { if (ft > 21 && Sky.scale > .3) Sky.scale *= .8; else if (ft > 24 && DPR > 1.2) { dprMax = Math.max(1, DPR * .75); resize(); } else if (ft < 14 && Sky.scale < .75) Sky.scale *= 1.08; }
  if (mode !== 'pause') { if (!window.HW?.hold) advance(dt); if (mode === 'play') stepHud(); }
  render(); Snd.S.air += ((w.med === 'sea' ? 0 : 1) - Snd.S.air) * .1; Snd.tick();
}
window.HW = { auto: false, hold: false, advance, begin, title, map, beginEndless, ending, results, get L() { return L; }, get w() { return w; }, get mode() { return mode; }, get endless() { return endless; }, save, store };
title(); requestAnimationFrame(frame);
}
