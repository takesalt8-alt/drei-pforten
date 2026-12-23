// Fahrphysik. Kennt kein three.js, läuft darum auch im Test ohne Browser.
import { clamp, lerp, damp, wrap, smooth } from './util.js';
const G = 12, GA = 13.5, FLIP = 2 * Math.PI / .85;

export class Player {
  constructor(course, ev = () => { }) { this.c = course; this.ev = ev; this.reset(-3, 0); }
  reset(s, v, x = this.c.cx(s)) {
    const d = this.c.dcx(s), n = Math.hypot(1, d);
    Object.assign(this, { x, s, vx: v * d / n, vs: v / n, vy: 0, yaw: Math.atan(d), yawV: 0, yawOff: 0, lean: 0, crouch: 0, tuck: 0, brake: 0, air: false, airT: 0, coyote: 0, buf: 0, spin: 0, spinV: 0, flip: 0, flipLeft: 0, flips: 0, grab: 0, grabT: 0, pitch: 0, roll: 0, down: false, downT: 0, safe: 0, off: 0, ice: 0, slip: 0, squash: 0, load: 0, prev: {} });
    this.y = this.c.h(x, s);
  }
  get speed() { return Math.hypot(this.vx, this.vs); }
  // i: { x: -1..1, up, down, jump }
  step(dt, i) {
    const c = this.c, p = this.prev, up = i.up && !p.up, dn = i.down && !p.down, jp = i.jump && !p.jump; p.up = i.up; p.down = i.down; p.jump = i.jump;
    this.safe = Math.max(0, this.safe - dt); this.squash = damp(this.squash, 0, 6, dt); this.yawOff = damp(this.yawOff, 0, 9, dt);
    if (this.down) return this.tumble(dt);
    const a = c.at(this.s), cx = c.cx(this.s), u = this.x - cx, b = Math.abs(u) - a.w; this.off = b; this.ice = b < 0 ? a.ice : 0; this.w = a.w;
    if (jp) this.buf = .14; this.buf -= dt; this.coyote -= dt;
    if (this.buf > 0 && (!this.air || this.coyote > 0)) {
      this.vy = Math.max(this.vy, this.air ? this.vy : -9) + 4.6; this.buf = this.coyote = 0; if (!this.air) this.takeoff(); this.ev('jump');
    }
    this.air ? this.fly(dt, i, up, dn, jp) : this.ride(dt, i, a, u, b);
    // Rand: Netz auf der Abgrundseite, sonst tiefer Schnee, der zurückdrängt
    const lim = c.side(u) < 0 ? a.w + 1.2 : a.w + 20, nu = this.x - c.cx(this.s);
    if (Math.abs(nu) > lim) {
      const sg = Math.sign(nu), d = c.dcx(this.s), out = (this.vx - d * this.vs) * sg; this.x = c.cx(this.s) + sg * lim;
      if (out > 0) { this.vx -= sg * out * 1.35; if (c.side(u) < 0) { const k = clamp(1 - out * .05, .55, 1); this.vx *= k; this.vs *= k; this.yaw = Math.atan(d) - sg * .12; this.ev('net', out); } }
    }
  }
  slope() {
    const c = this.c, e = .3, h = c.h(this.x, this.s);
    return [h, clamp((c.h(this.x + e, this.s) - c.h(this.x - e, this.s)) / (2 * e), -1, 1), (h - c.h(this.x, this.s - e)) / e];
  }
  ride(dt, i, a, u, b) {
    const c = this.c; let [, gx, gs] = this.slope(); gs = clamp(gs, -1.1, 1);
    const n = 1 + gx * gx + gs * gs; this.vx -= G * gx / n * dt; this.vs -= G * gs / n * dt;
    let v = this.speed; const pow = clamp(b / 3);
    this.tuck = damp(this.tuck, i.up && !i.down ? 1 : 0, 9, dt); this.brake = damp(this.brake, i.down ? 1 : 0, 10, dt);
    // Lenken: je schneller, desto träger
    const cd = Math.atan(c.dcx(this.s)), rel = this.yaw - cd * .5, R = lerp(2.7, 1.45, clamp(v / 32)) * (1 - .35 * this.tuck) * (1 - .3 * this.ice);
    let want = i.x * R; if (want * rel > 0) want *= 1 - smooth(.85, 1.4, Math.abs(rel));
    if (Math.abs(i.x) < .08) want = clamp((lerp(Math.atan2(this.vx, Math.max(this.vs, .1)), cd, .35) - this.yaw) * 2.2, -.8, .8);
    this.yawV = damp(this.yawV, want, 11, dt); this.yaw += this.yawV * dt;
    // Kantengriff: Quertempo wird abgebaut, sauber geschnitten bleibt das Tempo erhalten
    const sx = Math.sin(this.yaw), sc = Math.cos(this.yaw), f = this.vx * sx + this.vs * sc, l = this.vx * sc - this.vs * sx;
    const grip = lerp(lerp(30, 9, this.ice), 17, pow), l2 = Math.sign(l) * Math.max(0, Math.abs(l) - grip * dt), slip = this.slip = Math.atan2(Math.abs(l), Math.max(f, .5));
    v = Math.hypot(f, l); const raw = Math.hypot(f, l2), keep = lerp(.93, .15, smooth(.12, .7, slip)); let nv = lerp(raw, v, keep);
    nv -= (lerp(.0056, .0034, this.tuck) * v * v + .22 + pow * (.4 + .2 * v) + this.brake * (4 + .22 * v) * (1 - .55 * this.ice)) * dt; nv = Math.max(nv, .3);
    const k = nv / Math.max(raw, .01); this.vx = (f * sx + l2 * sc) * k; this.vs = Math.max((f * sc - l2 * sx) * k, -.5);
    this.lean = damp(this.lean, clamp(this.yawV * v / 26, -1, 1), 10, dt); this.crouch = damp(this.crouch, i.jump ? 1 : 0, 12, dt);
    this.load = Math.abs(l) / 6 + this.brake * .6;
    // Bewegung und Abheben
    const vy0 = this.vy; this.x += this.vx * dt; this.s += this.vs * dt;
    const [h, hx, hs] = this.slope(), vy = hx * this.vx + hs * this.vs;
    if ((vy0 - vy) / dt > 21 && vy0 - vy > .1 && this.airT <= 0) { this.vy = vy0; this.takeoff(); this.y += vy0 * dt; if (this.y < h) this.y = h; }
    else { this.y = h; this.vy = clamp(vy, -40, 14); this.airT = Math.max(0, this.airT - dt); }
    this.pitch = damp(this.pitch, Math.atan(clamp(hx * sx + hs * sc, -1.1, 1)), 16, dt); this.roll = damp(this.roll, Math.atan(hx * sc - hs * sx), 12, dt);
  }
  takeoff() { this.air = true; this.airT = 0; this.coyote = .16; this.spin = this.flip = this.flipLeft = this.flips = this.grab = this.grabT = 0; this.spinV = this.yawV * .4; this.y0 = this.y; }
  fly(dt, i, up, dn, jp) {
    this.airT += dt; this.vy -= GA * dt; this.x += this.vx * dt; this.s += this.vs * dt; this.y += this.vy * dt;
    const [h, gx, gs] = this.slope(), fall = this.vy - (gx * this.vx + clamp(gs, -1.1, 1) * this.vs), gap = this.y - h, left = gap > 0 ? (fall + Math.sqrt(fall * fall + 2 * GA * gap)) / GA : 0; this.left = left;
    // Drehen
    const on = smooth(.1, .4, this.airT); let w = i.x * 7.4 * on;
    if (Math.abs(i.x) < .3) { const t = Math.round(this.spin / Math.PI) * Math.PI; w = clamp((t - this.spin) * 7, -6, 6) * on; }
    this.spinV = damp(this.spinV, w, 9, dt); this.spin += this.spinV * dt;
    // Salto: ein Antippen dreht einmal ganz herum
    if (!this.flipLeft && this.airT > .06 && left > .3 && (up || dn)) { this.flipLeft = (up ? -1 : 1) * 2 * Math.PI; this.ev('flip'); }
    if (this.flipLeft) { const d = Math.sign(this.flipLeft) * Math.min(FLIP * dt, Math.abs(this.flipLeft)); this.flip += d; this.flipLeft -= d; if (Math.abs(this.flipLeft) < 1e-6) { this.flipLeft = 0; this.flips++; } }
    if (jp && this.airT > .12) this.grab = 1; if (!i.jump) this.grab = 0; if (this.grab) this.grabT += dt;
    this.vx += i.x * 1.5 * dt; this.tuck = damp(this.tuck, i.up && !this.flipLeft ? .7 : 0, 6, dt); this.brake = damp(this.brake, 0, 9, dt); this.crouch = damp(this.crouch, .3, 5, dt);
    this.lean = damp(this.lean, 0, 5, dt); this.load = 0; this.roll = damp(this.roll, 0, 3, dt); this.pitch = damp(this.pitch, Math.atan(gs) * .7, 2.5, dt);
    if (gap <= 0) this.land(h, -fall);
  }
  land(h, hit) {
    this.y = h; this.air = false; const t = this.airT, vd = Math.atan2(this.vx, this.vs); this.airT = .08; this.coyote = 0;
    const o = wrap(this.yaw + this.spin - vd), fl = Math.abs(this.flipLeft); let q = Math.abs(o); const sw = q > Math.PI / 2; if (sw) q = Math.PI - q;
    if (q > 1.05 || fl > 1.15 && fl < 5.3) return this.crash('Verkantet');
    this.yawOff = wrap(this.yaw + this.spin - vd); this.yaw = vd; this.yawV = 0; this.flip = this.flipLeft = 0;
    const k = 1 - .25 * Math.sin(q) - clamp((hit - 9) * .015, 0, .2); this.vx *= k; this.vs *= k; this.squash = clamp(hit / 11);
    const [, gx, gs] = this.slope(); this.vy = gx * this.vx + clamp(gs, -1.1, 1) * this.vs;
    const half = Math.round(Math.abs(this.spin) / Math.PI); this.ev('land', { t, hit, half: t > .45 ? half : 0, flips: this.flips, back: this.flip > 0, grab: this.grabT, q }); this.spin = 0; this.grab = 0;
  }
  crash(why) {
    if (this.safe > 0 && !this.air) return; this.down = true; this.downT = 0; this.air = false; this.vy = Math.max(this.vy, 0) + 3.5; this.crashV = this.speed; this.flip = this.spin = this.flipLeft = 0; this.load = 0;
    this.ev('crash', { why, v: this.crashV });
  }
  tumble(dt) {
    this.downT += dt; const k = Math.exp(-1.7 * dt); this.vx *= k; this.vs *= k; this.vy -= GA * dt; this.x += this.vx * dt; this.s += this.vs * dt; this.y += this.vy * dt;
    const h = this.c.h(this.x, this.s); if (this.y < h) { this.y = h; this.vy = Math.abs(this.vy) > 3 ? Math.abs(this.vy) * .3 : 0; }
    const lim = this.c.at(this.s).w + 2, cx = this.c.cx(this.s); this.x = clamp(this.x, cx - lim, cx + lim);
    if (this.downT > 1.5) { const s = this.s, w = this.c.at(s).w; let x = clamp(this.x, cx - w * .6, cx + w * .6); x = this.free ? this.free(x, s) : x; this.reset(s, 8, x); this.safe = 1.6; this.ev('up'); }
  }
}
// Zeitgutschrift für einen Sprung
export const judge = l => {
  let b = 0; const n = [];
  if (l.flips) { b += .9 * l.flips; n.push((l.flips > 1 ? 'Doppelter ' : '') + (l.back ? 'Rückwärtssalto' : 'Vorwärtssalto')); }
  if (l.half) { b += [0, .2, .6, 1, 1.5, 2, 2.6][Math.min(l.half, 6)]; n.push(String(l.half * 180)); }
  if (l.grab > .25) { b += Math.min(l.grab, 1.5) * .5; n.push('Grab'); }
  if (n.length > 1) b *= 1.2; if (!n.length && l.t > 1.5) { b = .2; n.push('Weiter Sprung'); }
  return { b: Math.round(b * 10) / 10, name: n.join(' + ') };
};
