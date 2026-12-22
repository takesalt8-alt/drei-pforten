// Verhalten des Fahrgasts: Streife, Geräuschen nachgehen, absuchen, jagen.
import { field, pathFrom, walkLine, sight, floorAt, cellAt, I, W, N, solid, navOff, zone, Z, doorAt, fy, nearestWalk } from './map.js';
import { makeFigure, pose } from './figure.js';
import { damp, angDiff, clamp, pick, smooth } from './util.js';
import * as A from './audio.js';
const POIS = [[31.5, 21.5], [45, 22.5], [60.5, 22.5], [73, 19], [33, 9], [46, 6.5], [61, 9], [74, 8], [28, 25.5], [57, 25.5], [77, 25.5], [38, 13.5], [66, 13.5], [30, 39], [48, 37.8], [64, 39.6], [80, 39], [62, 32.5], [47, 32.5], [7.5, 37], [12, 32], [12, 45.5], [90, 32], [90, 45.5], [55, 45.5], [101, 40], [107, 39], [114, 40], [107, 46], [107, 27], [107, 52.6], [25, 19]];
export class Monster {
  constructor(scene) { this.F = makeFigure({ seed: 3 }); this.o = this.F.root; scene.add(this.o); this.fld = new Float32Array(N); this.reset(); }
  reset() { this.x = 2; this.z = 45.5; this.y = -1; this.yaw = 0; this.st = 'off'; this.o.visible = false; this.path = []; this.alert = 0; this.lost = 0; this.wait = 0; this.stepT = 0; this.v = 0; this.knockT = 20; this.breathT = 3; this.seen = false; this.far = 0; this.near = 0; this.goal = null; this.checks = []; this.at = 0; this.stare = 0; }
  spawn(x, z) { this.x = x; this.z = z; this.y = floorAt(x, z); this.st = 'patrol'; this.o.visible = true; this.path = []; this.wait = 1; }
  goto(x, z) { this.goal = [x, z]; field(x, z, this.fld); this.path = pathFrom(this.x, this.z, this.fld); this.rep = 0; return this.path.length > 0; }
  hear(x, z, r, g) { // r: Reichweite in m entlang des Weges
    if (this.st === 'off' || this.st === 'chase' || this.st === 'stage') return; const c = cellAt(this.x, this.z); const d = g.pf[c] ?? 1e9, straight = Math.hypot(x - this.x, z - this.z); if (Math.min(d, straight * 1.6) > r * g.diff.ear) return;
    this.st = 'hunt'; this.goto(x + (Math.random() - .5) * 2, z + (Math.random() - .5) * 2); this.wait = 0; this.searchN = 0; if (this.quiet > 0) return; this.quiet = 6; A.monster('growl', this.x, this.y + 2, this.z);
  }
  canSee(g) {
    const p = g.player; if (p.hidden) return false; const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz); if (Math.abs(p.y - this.y) > 3) return false;
    const lit = p.lamp && p.battery > 0, R = (lit ? 19 : 8) * (p.crouch ? .6 : 1) * (g.power ? 1.5 : 1) * g.diff.eye; if (d > R && !(this.st === 'chase' && d < 22)) return false;
    const a = Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))); if (a > (this.st === 'chase' ? 1.9 : 1.05) && d > 1.7) return false; return sight(this.x, this.z, p.x, p.z);
  }
  choose(g) { // Streifziele: hält sich lose in der Nähe des Spielers auf, zieht sich nach Druck zurück
    const p = g.player, lv = g.fuses, want = this.near > 24 ? 45 : this.far > 26 ? 8 : 26 - lv * 2.5; let best = null, bs = 1e9; for (const q of POIS) { const c = cellAt(q[0], q[1]); if (c === this.lastPoi) continue; const d = g.pf[c]; if (d > 1e8) continue; const s = Math.abs(d - want) + Math.random() * 22; if (s < bs) { bs = s; best = q; } } if (this.near > 24) this.near = 0; if (this.far > 26) this.far = 10; this.lastPoi = cellAt(best[0], best[1]); this.goto(best[0], best[1]);
  }
  search(g) { const [cx, cz] = this.last || [this.x, this.z]; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.3, r = 2 + Math.random() * 8, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, c = cellAt(x, z); if (c >= 0 && !solid[c] && !navOff[c]) { this.goto(x, z); if (this.path.length && this.path.length < 26) return; } } this.wait = 1; }
  update(dt, g) {
    const F = this.F, P = F.pose; this.t = (this.t || 0) + dt; if (this.st === 'off') return; const p = g.player, D = g.diff, lv = g.fuses;
    if (this.st === 'stage') { P.strap = damp(P.strap, 1, 3, dt); P.walk = damp(P.walk, 0, 6, dt); P.reach = damp(P.reach, 0, 5, dt); this.place(dt, g); return; }
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), pd = g.pf[cellAt(this.x, this.z)] ?? 99; this.dist = d; this.pd = pd; this.quiet = Math.max(0, (this.quiet || 0) - dt);
    if (pd < 14) { this.near += dt; this.far = 0; } else if (pd > 24) { this.far += dt; this.near = Math.max(0, this.near - dt * .5); }
    const see = !g.dead && this.canSee(g); this.sees = see;
    if (see) { this.alert += dt * (d < 4 ? 6 : p.lamp && p.battery > 0 ? 2.6 : 1.5) * D.eye; this.last = [p.x, p.z]; if (this.st !== 'chase' && this.alert > .8) { this.st = 'chase'; this.lost = 0; this.wait = 0; g.onChase(); } } else this.alert = Math.max(0, this.alert - dt * .5);
    let sp = 0;
    if (g.final) { this.st = 'chase'; this.last = [p.x, p.z]; this.lost = 0; }
    if (this.st === 'chase') {
      sp = (3.35 + lv * .17) * D.speed; if (g.final) sp = pd > 18 ? 5.2 : 3.95 * D.speed; this.rep = (this.rep || 0) - dt; if (see) this.lost = 0; else this.lost += dt;
      if (this.sawHide && p.hidden) { const h = p.hidden; if (this.rep <= 0) { this.goto(h.fx, h.fz); this.rep = .5; } if (Math.hypot(h.fx - this.x, h.fz - this.z) < 1.1) { g.catch(true); return; } }
      else { if (this.rep <= 0 && (see || this.lost < 1.6 || g.final)) { this.goto(p.x, p.z); this.last = [p.x, p.z]; this.rep = .3; } if (d < 1.05 && Math.abs(p.y - this.y) < 1.6 && !p.hidden && !g.dead) { g.catch(false); return; } if (this.lost > 1.6 && (!this.path.length || this.lost > 9)) { this.st = 'search'; this.searchN = 0; this.wait = 1.4; g.onLost(); } }
    } else if (this.st === 'hunt') { sp = (2.15 + lv * .12) * D.speed; if (!this.path.length) { this.st = 'search'; this.last = [this.x, this.z]; this.searchN = 0; this.wait = 1.6; } }
    else if (this.st === 'search') {
      sp = (1.75 + lv * .1) * D.speed; if (this.checking) { const h = this.checking; if (Math.hypot(h.fx - this.x, h.fz - this.z) < .9 || !this.path.length) { this.yaw += angDiff(this.yaw, Math.atan2(h.x - this.x, h.z - this.z)) * Math.min(1, dt * 5); this.chk = (this.chk || 0) + dt; if (this.chk > .5 && !this.rattled) { this.rattled = true; A.at('rattle', h.x, h.y, h.z); g.sub('Etwas rüttelt an der Tür', h.x, h.z); } if (this.chk > 1.3) { this.checking = null; this.chk = 0; this.rattled = false; if (p.hidden === h) { g.catch(true); return; } } this.place(dt, g); return; } }
      else if (!this.path.length && this.wait <= 0) { if (++this.searchN > 2 + (lv >> 1)) { this.st = 'patrol'; this.near = 30; this.choose(g); } else { const h = p.hidden; if (h && !this.didCheck && Math.hypot(h.x - this.x, h.z - this.z) < 9 && (h.uses > 2 && Math.random() < .35 + h.uses * .1 || p.lamp && p.battery > 0)) { this.didCheck = true; this.checking = h; this.goto(h.fx, h.fz); } else this.search(g); this.wait = .6 + Math.random(); } }
    } else if (this.st === 'patrol') { sp = (1.25 + lv * .11) * D.speed; this.didCheck = false; if (!this.path.length && this.wait <= 0) { this.choose(g); this.wait = Math.random() < .35 ? 3 + Math.random() * 4 : .4; } }
    if (this.wait > 0 && this.st !== 'chase') { this.wait -= dt; sp = 0; }
    // Türen und Zellenfolge
    if (sp > 0 && this.path.length) {
      let k = 0; for (let i = Math.min(this.path.length - 1, 7); i > 0; i--) { const c = this.path[i]; if (walkLine(this.x, this.z, c % W + .5, (c / W | 0) + .5)) { k = i; break; } } if (k) this.path.splice(0, k);
      const c = this.path[0], tx = c % W + .5, tz = (c / W | 0) + .5, ex = tx - this.x, ez = tz - this.z, l = Math.hypot(ex, ez); for (const e of [c, this.path[1], cellAt(this.x, this.z)]) { const dr = doorAt.get(e); if (dr && dr.want < .5 && Math.hypot(dr.x - this.x, dr.z - this.z) < 1.35) { g.openDoor(dr, this, this.st === 'chase'); } if (dr && dr.open < .55) sp *= .12; }
      const climb = Math.abs(fy[c] - this.y) > .6; if (climb) sp *= .45; const st = sp * dt; if (l < .22 || l < st) { this.path.shift(); } if (l > .01) { this.x += ex / l * Math.min(st, l); this.z += ez / l * Math.min(st, l); this.yaw += clamp(angDiff(this.yaw, Math.atan2(ex, ez)), -dt * 7, dt * 7); } this.v = damp(this.v, sp, 8, dt);
    } else { this.v = damp(this.v, 0, 8, dt); if (this.st === 'search' || this.st === 'patrol') this.yaw += Math.sin(this.t * .8) * dt * .7; }
    if (this.st === 'chase' && see && d < 3) this.yaw += angDiff(this.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
    // Geräusche
    this.stepT += this.v * dt; const sl = this.st === 'chase' ? 1.15 : .8; if (this.stepT > sl) { this.stepT = 0; A.monster('step', this.x, this.y, this.z, this.st === 'chase' ? 1.3 : .9); }
    this.breathT -= dt; if (this.breathT < 0) { this.breathT = this.st === 'chase' ? 1.1 + Math.random() * .5 : 3.5 + Math.random() * 3; A.monster(this.st === 'chase' ? 'pant' : 'breath', this.x, this.y + 2, this.z); if (d < 16) g.sub(this.st === 'chase' ? 'Es keucht' : 'Nasses Atmen', this.x, this.z); }
    this.knockT -= dt; if (this.knockT < 0) { this.knockT = 26 + Math.random() * 30; if (this.st === 'patrol') { A.at('knock', this.x, this.y + 1.4, this.z); g.sub('Klopfen', this.x, this.z); this.wait = 2.2; } }
    P.strap = damp(P.strap, this.v < .2 && this.st === 'patrol' ? 1 : 0, 3, dt); P.reach = damp(P.reach, this.st === 'chase' ? smooth(9, 3, d) : 0, 5, dt); P.mouth = damp(P.mouth, this.st === 'chase' ? .55 + Math.sin(this.t * 11) * .2 : .04, 5, dt); P.walk = damp(P.walk, clamp(this.v / 1.6), 6, dt); P.phase += this.v * dt * 2.5; this.place(dt, g);
  }
  place(dt, g) {
    this.y = damp(this.y, floorAt(this.x, this.z), 9, dt); this.o.position.set(this.x, this.y, this.z); this.o.rotation.y = this.yaw; if (this.st !== 'chase' && Math.random() < dt * .25) this.F.pose.twist = (Math.random() - .5) * 1.1; this.F.pose.twist = damp(this.F.pose.twist, 0, 1.2, dt);
    this.at += dt; const f = this.st === 'chase' ? 1 / 15 : 1 / 24; if (this.at > f) { this.at %= f; pose(this.F, this.t || 0); } // ruckelige Bewegung mit Absicht
  }
}
