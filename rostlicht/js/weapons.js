// Fünf Waffen: Werte, Ausbaustufen, Schusslogik.
import { rand, clamp, TAU, hyp, lerp } from './util.js';
import { G } from './state.js';
import { fx, T } from './fx.js';
import { play } from './audio.js';
import { gfx } from './gfx.js';

export const WORDER = ['pistole', 'schrot', 'gewehr', 'rail', 'werfer'];
export const W = {
  pistole: { name: 'Pistole', tag: 'P-9 „Funke“', desc: 'Präzise und sparsam. Munition geht nie aus.', dmg: 19, rate: 4.6, mag: 12, res: Infinity, spread: .35, ads: .05, bloom: .5, rec: [.9, .35], kick: 1, crit: 2.2, reload: 1.05, zoom: 1.25, snd: 'pistole', vol: .6, range: 70 },
  schrot: { name: 'Schrotflinte', tag: 'S-6 „Türöffner“', desc: 'Neun Kugeln auf einmal. Aus der Nähe verheerend, wirft Gegner zurück.', dmg: 12, pellets: 9, rate: 1.25, mag: 6, res: 36, spread: 3.7, ads: 2.5, bloom: 0, rec: [3.4, .8], kick: 2.6, crit: 1.5, reload: .46, shell: true, zoom: 1.12, snd: 'schrot', vol: .85, range: 26, fall: 7, push: 5 },
  gewehr: { name: 'Sturmgewehr', tag: 'G-30 „Nähmaschine“', desc: 'Dauerfeuer für jede Entfernung. In kurzen Stößen bleibt es genau.', dmg: 13, rate: 10, mag: 32, res: 192, spread: .55, ads: .25, bloom: .34, rec: [.62, .42], kick: .7, crit: 1.8, reload: 1.65, zoom: 1.5, snd: 'gewehr', vol: .5, range: 60, auto: true },
  rail: { name: 'Railgun', tag: 'R-1 „Nadelöhr“', desc: 'Lädt kurz auf und durchschlägt alles in einer Linie, auch Schilde.', dmg: 165, rate: 1.15, mag: 4, res: 20, spread: 0, ads: 0, bloom: 0, rec: [4.4, .6], kick: 3, crit: 2, reload: 2.1, zoom: 3, snd: 'rail', vol: .8, range: 120, charge: .42, pierce: true },
  werfer: { name: 'Granatwerfer', tag: 'M-40 „Abrissbirne“', desc: 'Sprengkörper im hohen Bogen. Zielen zeigt die Flugbahn.', dmg: 105, rate: 1.35, mag: 5, res: 20, spread: .4, ads: 0, bloom: 0, rec: [2.6, .5], kick: 2.2, crit: 1, reload: 2.3, zoom: 1.15, snd: 'werfer', vol: .75, range: 60, lob: true, radius: 3.8 }
};
export const UPG = {
  pistole: [['Gehärteter Kern', '+30 % Schaden', 90], ['Langes Magazin', '18 statt 12 Schuss', 140], ['Schnellabzug', '+40 % Feuerrate', 220], ['Rückgewinnung', 'Volltreffer geben 3 Schuss zurück', 340]],
  schrot: [['Grobes Schrot', '+25 % Schaden', 120], ['Verlängertes Rohr', '9 statt 6 Patronen', 180], ['Schnelllader', 'Lädt 45 % schneller nach', 260], ['Drachenatem', 'Treffer setzen Gegner in Brand', 400]],
  gewehr: [['Wolframspitzen', '+22 % Schaden', 130], ['Trommelmagazin', '48 statt 32 Schuss', 190], ['Gasdruckbremse', 'Halber Rückstoß, engere Streuung', 260], ['Kettenblitz', 'Jeder 8. Treffer springt über', 420]],
  rail: [['Schnellkondensator', 'Lädt 45 % schneller auf', 160], ['Schwere Nadel', '+35 % Schaden', 240], ['Zellenpack', '6 statt 4 Schuss', 300], ['Nachhall', 'Zerstörte Ziele explodieren', 460]],
  werfer: [['Druckladung', '+25 % Explosionsradius', 170], ['Große Trommel', '8 statt 5 Granaten', 240], ['Dichte Füllung', '+35 % Schaden', 320], ['Splitterladung', 'Vier Tochterladungen', 480]]
};
export const SUIT = {
  hp: { name: 'Panzerplatten', max: 3, eff: n => `+${25 * n} Leben`, cost: [100, 200, 340] },
  shield: { name: 'Schildgenerator', max: 3, eff: n => `+${20 * n} Schild, lädt schneller`, cost: [120, 230, 380] },
  dash: { name: 'Schubdüsen', max: 3, eff: n => n < 3 ? `Ausweichen ${20 * n} % öfter` : 'Zwei Schübe hintereinander', cost: [110, 210, 360] },
  gren: { name: 'Granatgurt', max: 3, eff: n => `${3 + n} Granaten, +${15 * n} % Wirkung`, cost: [90, 180, 300] },
  ammo: { name: 'Munitionstaschen', max: 3, eff: n => `+${25 * n} % Reservemunition`, cost: [90, 170, 280] },
  mag: { name: 'Schrottmagnet', max: 2, eff: n => `+${15 * n} % Schrott, größere Reichweite`, cost: [120, 260] },
  revive: { name: 'Notstromzelle', max: 1, eff: () => 'Rettet dich einmal je Level vor der Zerstörung', cost: [420] }
};
export const lvl = id => G.save.up[id] || 0;
export function stats(id) { // Werte samt Ausbau
  const b = W[id], n = lvl(id), s = { ...b, id, lv: n }; if (b.res !== Infinity) s.res = Math.round(b.res * (1 + .25 * lvl('ammo')));
  if (id === 'pistole') { if (n > 0) s.dmg *= 1.3; if (n > 1) s.mag = 18; if (n > 2) s.rate *= 1.4; s.refund = n > 3; }
  if (id === 'schrot') { if (n > 0) s.dmg *= 1.25; if (n > 1) s.mag = 9; if (n > 2) s.reload *= .55; s.burn = n > 3; }
  if (id === 'gewehr') { if (n > 0) s.dmg *= 1.22; if (n > 1) s.mag = 48; if (n > 2) { s.rec = s.rec.map(v => v * .5); s.bloom *= .5; s.spread *= .6; } s.chain = n > 3; }
  if (id === 'rail') { if (n > 0) s.charge *= .55; if (n > 1) s.dmg *= 1.35; if (n > 2) s.mag = 6; s.echo = n > 3; }
  if (id === 'werfer') { if (n > 0) s.radius *= 1.25; if (n > 1) s.mag = 8; if (n > 2) s.dmg *= 1.35; s.cluster = n > 3; }
  return s;
}
// ---------- Explosion mit Schaden ----------
export function explode(x, y, z, R, dmg, o = {}) {
  fx.explosion(x, y, z, R, o.col); play(R > 2.6 ? 'explosion' : 'explklein', R > 2.6 ? 1 : .7, rand(.9, 1.1), [x, y, z], .3); const p = G.player, d = Math.hypot(p.x - x, p.y + .9 - y, p.z - z); shake(clamp(1.3 - d / (R * 4.5), 0, 1) * .9);
  const gy = G.world.ground(x, z, y + .3); if (y - gy < 1.2) fx.decal(x, gy + .01, z, 0, 1, 0, R * .5, 1, 1.4, 30);
  if (!o.enemy || o.both) for (const e of G.enemies.slice()) { if (e.dead) continue; const ex = e.x - x, ey = e.y + e.h * .5 - y, ez = e.z - z, q = Math.hypot(ex, ey, ez) - e.r; if (q < R && G.world.los(x, y + .25, z, e.x, e.y + e.h * .5, e.z)) { const k = 1 - .65 * clamp(q / R, 0, 1); const l = hyp(ex, ez) || 1; e.hurt(dmg * k * (o.both && o.enemy ? .8 : 1), { x: e.x, y: e.y + e.h * .5, z: e.z, dx: ex / l, dz: ez / l, push: 6 * k, boom: true, src: o.enemy ? 'env' : 'player' }); } }
  for (const b of G.level.breaks.slice()) { if (!b.dead && Math.hypot(b.x - x, b.z - z) < R + .4) G.level.breakHit(b, dmg, true); }
  if (o.self !== false && d < R + .3 && G.world.los(x, y + .25, z, p.x, p.y + 1, p.z)) { const k = 1 - .6 * clamp(d / R, 0, 1); p.hurt((o.enemy ? dmg * k * (o.pk || 1) : Math.min(38, dmg * .3) * k), x, z, o.enemy ? 'boom' : 'selbst'); }
}
export function shake(v) { G.shake = Math.min(1.2, G.shake + v); }
// Strahl gegen Gegner: nächster Treffer
export function hitEnemies(ox, oy, oz, dx, dy, dz, max, skip, pad = 0) {
  let best = null, bt = max;
  for (const e of G.enemies) {
    if (e.dead || (skip && skip.has(e))) continue; const cx = e.x - ox, cy = e.y + e.h * .5 - oy, cz = e.z - oz, b = cx * dx + cy * dy + cz * dz, R = e.bound + pad; if (cx * cx + cy * cy + cz * cz - b * b > R * R || b < -R || b - R > bt) continue;
    const h = e.rayHit(ox, oy, oz, dx, dy, dz, bt, pad); if (h && h.t < bt) { bt = h.t; best = h; best.e = e; }
  } return best;
}
export const dirOf = (yaw, pitch, o = {}) => { const c = Math.cos(pitch); o.x = -Math.sin(yaw) * c; o.y = Math.sin(pitch); o.z = -Math.cos(yaw) * c; return o; };
const D = {};
// Ein Schuss aus der Kamera
export function fireRound(s, p, first) {
  const c = gfx.cam.position, sp = (lerp(s.spread, s.ads, p.adsT) + p.bloom * (1 - p.adsT * .5)) * Math.PI / 180, a = rand(TAU), r = sp * Math.sqrt(Math.random()); const tgt = p.magnet(s); let yaw = p.yaw, pit = p.pitch; if (tgt) { yaw += tgt.dy; pit += tgt.dp; }
  dirOf(yaw + Math.cos(a) * r, pit + Math.sin(a) * r, D); const dx = D.x, dy = D.y, dz = D.z, mz = p.muzzle();
  if (s.lob) { throwBomb(mz.x, mz.y, mz.z, dx * 21, dy * 21 + 2.2, dz * 21, { kind: 'werfer', dmg: s.dmg, R: s.radius, fuse: 1.6, cluster: s.cluster, contact: true }); G.save.stats.shots++; return; }
  if (first) G.save.stats.shots++;
  const w = G.world.ray(c.x, c.y, c.z, dx, dy, dz, s.range), wt = w.t, wh = w.hit && !w.sky, pr = w.p, wx = w.nx, wy = w.ny, wz = w.nz;
  let end = wt; const skip = s.pierce ? new Set() : null; let hits = 0;
  for (let i = 0; i < (s.pierce ? 12 : 1); i++) {
    const h = hitEnemies(c.x, c.y, c.z, dx, dy, dz, wt, skip); if (!h) break; const e = h.e; const hx = c.x + dx * h.t, hy = c.y + dy * h.t, hz_ = c.z + dz * h.t; let dm = s.dmg; if (s.fall) dm *= clamp(1.15 - (h.t - s.fall) / (s.range - s.fall), .18, 1);
    const crit = h.crit && !h.shield; if (crit) dm *= s.crit * (h.cm || 1) / 1; const res = e.hurt(dm, { x: hx, y: hy, z: hz_, dx, dz, nx: -dx, ny: -dy, nz: -dz, crit, shield: h.shield && !s.pierce, push: s.push || (s.pierce ? 3 : .6), part: h.part, src: 'player', w: s.id }); hits++;
    if (res !== 'block') { if (s.burn) e.burn = 3; if (s.refund && crit) p.am[s.id].m = Math.min(s.mag, p.am[s.id].m + 3); if (s.chain && ++p.chainN % 8 === 0) chain(e, s); if (s.echo && e.dead) explode(e.x, e.y + e.h * .5, e.z, 3.2, 70, { self: false, col: [1, 2.6, 4] }); }
    if (!s.pierce) { end = h.t; break; } skip.add(e);
  }
  if (hits && first !== false) p.hitThisShot = true;
  if (!hits || s.pierce) {
    if (pr && pr.ref) G.level.breakHit(pr.ref, s.dmg * (s.pierce ? 3 : 1)); if (wh) { const x = c.x + dx * wt, y = c.y + dy * wt, z = c.z + dz * wt; if (Math.random() < .8 || first) fx.sparks(x, y, z, wx, wy, wz, s.pellets ? 2 : 5, { sp: 4, gy: G.world.ground(x, z, y + .2) }); if (!s.pellets || Math.random() < .5) fx.smoke(x + wx * .05, y + wy * .05, z + wz * .05, 1, { s: .07, a: .3, l: .6 }); if (!pr?.ref) fx.decal(x, y, z, wx, wy, wz, s.pierce ? .2 : .07, s.pierce ? 1 : 0, 1.6, 22); if (first || !s.pellets) play('wand', .28, 1, [x, y, z], .05); }
  }
  if (s.pierce) { const x = c.x + dx * wt, y = c.y + dy * wt, z = c.z + dz * wt; fx.rail = { ax: mz.x, ay: mz.y, az: mz.z, bx: x, by: y, bz: z, l: .5 }; for (let i = 0; i < 26; i++) { const t = Math.random() * Math.min(1, 30 / wt), q = i * .9; fx.p({ x: mz.x + (x - mz.x) * t + Math.cos(q) * .08, y: mz.y + (y - mz.y) * t + Math.sin(q) * .08, z: mz.z + (z - mz.z) * t, vx: rand(-.4, .4), vy: rand(-.2, .6), vz: rand(-.4, .4), s: rand(.03, .06), l: rand(.3, .8), r: .8, g: 2.4, b: 3.4 }); } }
  else if (end > 3 && (first || Math.random() < .6)) fx.p({ x: lerp(mz.x, c.x + dx * end, .5), y: lerp(mz.y, c.y + dy * end, .5), z: lerp(mz.z, c.z + dz * end, .5), s: .016, l: .07, r: 3, g: 1.9, b: .8, t: T.STREAK, str: 1, vx: 0, vy: 0, vz: 0, a: .9 }), tracerAxis(mz, c.x + dx * end, c.y + dy * end, c.z + dz * end);
}
function tracerAxis(m, x, y, z) { const q = fx.ps[fx.ps.length - 1]; if (!q) return; const L = Math.hypot(x - m.x, y - m.y, z - m.z) || 1, k = Math.min(.5, 5 / L); q.vx = (x - m.x) / L * 160; q.vy = (y - m.y) / L * 160; q.vz = (z - m.z) / L * 160; q.x = m.x + (x - m.x) * k; q.y = m.y + (y - m.y) * k; q.z = m.z + (z - m.z) * k; q.str = Math.min(2.2, L * .3) / 160; q.l = q.L = Math.max(.016, Math.min(.11, L * (1 - k) / 160)); }
function chain(e, s) { let from = e, n = 0; const seen = new Set([e]); for (const o of G.enemies) { if (n >= 2) break; if (o.dead || seen.has(o) || Math.hypot(o.x - from.x, o.z - from.z) > 7) continue; seen.add(o); n++; const a = [from.x, from.y + from.h * .6, from.z], b = [o.x, o.y + o.h * .6, o.z]; bolt(a, b); o.hurt(s.dmg * 2.2, { x: b[0], y: b[1], z: b[2], dx: 0, dz: 0, push: 1, src: 'player' }); from = o; } if (n) play('blitz', .5, 1.2, [e.x, e.y, e.z]); }
export function bolt(a, b, w = .09, col = [1, 2.6, 3.6], l = .16) { (fx.bolts ||= []).push({ a, b, w, col, l, L: l, s: Math.random() * 99 }); }
export function drawBolts(dt) {
  if (fx.bolts) for (let i = fx.bolts.length - 1; i >= 0; i--) { const q = fx.bolts[i]; q.l -= dt; if (q.l <= 0) { fx.bolts.splice(i, 1); continue; } let p = q.a; const n = 6, L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]) * .06; for (let j = 1; j <= n; j++) { const t = j / n, k = j === n ? 0 : L; const c = [lerp(q.a[0], q.b[0], t) + rand(-k, k), lerp(q.a[1], q.b[1], t) + rand(-k, k), lerp(q.a[2], q.b[2], t) + rand(-k, k)]; fx.beam(...p, ...c, q.w, ...q.col, q.l / q.L, T.SOFT); p = c; } }
  const r = fx.rail; if (r) { r.l -= dt; if (r.l <= 0) fx.rail = null; else { const k = r.l / .5; fx.beam(r.ax, r.ay, r.az, r.bx, r.by, r.bz, .05 * k + .008, 1.5, 3.4, 4.4, k, T.SOFT); fx.beam(r.ax, r.ay, r.az, r.bx, r.by, r.bz, .2 * k, .3, 1.2, 1.9, k * k * .7, T.SOFT); } }
}
// ---------- Geworfene Sprengkörper ----------
export function throwBomb(x, y, z, vx, vy, vz, o) { G.bombs.push({ x, y, z, vx, vy, vz, t: 0, spin: rand(TAU), ...o }); }
export function stepBombs(dt) {
  const w = G.world; for (let i = G.bombs.length - 1; i >= 0; i--) {
    const b = G.bombs[i]; b.t += dt; b.fuse -= dt; b.vy -= 16 * dt; let left = Math.hypot(b.vx, b.vy, b.vz) * dt, boom = b.fuse <= 0;
    for (let q = 0; q < 3 && left > .0005 && !boom; q++) {
      const v = Math.hypot(b.vx, b.vy, b.vz) || 1, dx = b.vx / v, dy = b.vy / v, dz = b.vz / v; if (b.contact && !b.enemy) { const h = hitEnemies(b.x, b.y, b.z, dx, dy, dz, left + .1, null, .15); if (h) { boom = true; b.x += dx * h.t; b.y += dy * h.t; b.z += dz * h.t; break; } }
      const h = w.ray(b.x, b.y, b.z, dx, dy, dz, left + .08); if (!h.hit) { b.x += dx * left; b.y += dy * left; b.z += dz * left; break; }
      const t = Math.max(0, h.t - .08); b.x += dx * t; b.y += dy * t; b.z += dz * t; left = (left - t) * .5; if (b.stick || (b.enemy && b.contact)) { boom = true; break; } const n = b.vx * h.nx + b.vy * h.ny + b.vz * h.nz, e = 1.42; b.vx = (b.vx - e * n * h.nx) * .78; b.vy = (b.vy - e * n * h.ny) * .78; b.vz = (b.vz - e * n * h.nz) * .78; if (Math.abs(n) > 1.6) play('granathop', .4, 1, [b.x, b.y, b.z], .1);
    }
    if (b.y < -20) boom = true;
    const c = b.enemy ? [4, .9, .4] : b.kind === 'gran' ? [.8, 3, 2.6] : [3.6, 1.9, .5]; const bl = b.kind === 'gran' ? (Math.sin(b.t * b.t * 14) > 0 ? 1 : .35) : 1; fx.sprite(b.x, b.y, b.z, b.mini ? .13 : .22, c[0], c[1], c[2], bl, T.DOT); if (Math.random() < dt * 40) fx.p({ x: b.x, y: b.y, z: b.z, s: .05, s1: .01, l: .35, r: c[0], g: c[1], b: c[2], low: 1 });
    if (boom) { G.bombs.splice(i, 1); explode(b.x, b.y + .1, b.z, b.R, b.dmg, { enemy: b.enemy, pk: b.pk }); if (b.cluster) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + rand(.6); throwBomb(b.x, b.y + .25, b.z, Math.cos(a) * 4.5, 5, Math.sin(a) * 4.5, { kind: 'werfer', dmg: 45, R: 2.3, fuse: .75 + k * .06, mini: true }); } }
  }
}
// ---------- Gegnergeschosse ----------
export function shoot(o) { const l = Math.hypot(o.vx, o.vy, o.vz) || 1; o.vx *= o.sp / l; o.vy *= o.sp / l; o.vz *= o.sp / l; o.l = o.l || 5; G.shots.push(o); return o; }
export function stepShots(dt) {
  const p = G.player, w = G.world; for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i]; s.l -= dt; if (s.home && s.l > 0) { const dx = p.x - s.x, dy = p.y + 1.1 - s.y, dz = p.z - s.z, d = Math.hypot(dx, dy, dz) || 1, k = s.home * dt; s.vx += dx / d * s.sp * k; s.vy += dy / d * s.sp * k; s.vz += dz / d * s.sp * k; const v = Math.hypot(s.vx, s.vy, s.vz) / s.sp; s.vx /= v; s.vy /= v; s.vz /= v; }
    const st = s.sp * dt, dx = s.vx / s.sp, dy = s.vy / s.sp, dz = s.vz / s.sp, h = w.ray(s.x, s.y, s.z, dx, dy, dz, st); let dead = s.l <= 0;
    // Spieler als Kapsel
    const cx = p.x - s.x, cz = p.z - s.z, t = clamp(cx * dx + cz * dz, 0, Math.min(st, h.t)), qx = s.x + dx * t, qy = s.y + dy * t, qz = s.z + dz * t, py = clamp(qy, p.y + .25, p.y + 1.6), dd = Math.hypot(qx - p.x, qy - py, qz - p.z);
    if (dd < .36 + s.r && !p.dead) { if (p.iframe > 0) { if (!s.near) { s.near = 1; G.bus.emit('dodge'); } } else { p.hurt(s.dmg, s.x - s.vx, s.z - s.vz, 'schuss'); fx.sparks(qx, qy, qz, -dx, 0, -dz, 5, { c: s.c }); dead = true; } }
    if (!dead && h.hit) { dead = true; const x = s.x + dx * h.t, y = s.y + dy * h.t, z = s.z + dz * h.t; if (!h.sky) { fx.sparks(x, y, z, h.nx, h.ny, h.nz, 4, { c: s.c, sp: 3 }); fx.flash(x, y, z, .2 * (1 + s.r), s.c[0], s.c[1], s.c[2], .1, T.SOFT); if (h.p?.ref) G.level.breakHit(h.p.ref, s.dmg); } }
    if (dead) { if (s.end) s.end(s); G.shots.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; const c = s.c; if (s.orb) { fx.sprite(s.x, s.y, s.z, s.r * 3, c[0] * .6, c[1] * .6, c[2] * .6, .7, T.SOFT); fx.sprite(s.x, s.y, s.z, s.r * 1.3, c[0], c[1], c[2], 1, T.DOT); } else { const k = .035 * 17 / s.sp * (s.len || 1); fx.beam(s.x - s.vx * k, s.y - s.vy * k, s.z - s.vz * k, s.x + s.vx * k * .4, s.y + s.vy * k * .4, s.z + s.vz * k * .4, .06 + s.r * .5, c[0], c[1], c[2], 1); fx.sprite(s.x, s.y, s.z, .14 + s.r, c[0], c[1], c[2], .7, T.SOFT); }
  }
}
