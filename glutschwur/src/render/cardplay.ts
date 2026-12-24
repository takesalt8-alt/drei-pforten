import * as THREE from 'three';
import type { Fighter } from '../sim/fighter';
import type { Effects, ShotView } from './effects';
import type { FighterView } from './fighterView';

/** Kartenkunst eines Kartenkämpfers: Fächer in der Hand, Wirbel, Deck in der Luft. Nur Bild, die Regeln stehen im Kampfkern. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _p = V(), _e = new THREE.Euler(0, 0, 0, 'ZYX'), _q = new THREE.Quaternion();
const ease = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
/** Fester Zufall je Karte, damit nichts flimmert */
const h = (i: number, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Lage im Raum: `a` dreht im Bild, `yaw` und `pitch` kippen aus dem Bild */
const rot = (a: number, yaw = 0, pitch = 0) => _q.setFromEuler(_e.set(pitch, yaw, a, 'ZYX'));

/** Fächer in der vorderen Hand. Die aufgedeckte Karte liegt vorn und steht etwas heraus. */
function fan(fx: Effects, v: FighterView, f: Fighter, t: number) {
  const d = f.facing, s = d > 0 ? 'L' : 'R', n = f.def.deck!.cards.length; v.rig.at('hand' + s, _a); v.rig.at('foreArm' + s, _b);
  const out = _b.sub(_a).negate().normalize(), base = Math.atan2(out.y + 0.75, out.x + d * 0.12) - Math.PI / 2, m = f.state === 'attack' ? f.move : null;
  const at = m?.projectile?.at ?? 99, gone = m?.card ? ramp(f.t, at - 1, at) - ramp(f.t, at + 9, at + 14) : 0, flick = m?.draw ? ramp(f.t, 1, 14) : 0, k = 1 - gone;
  for (let i = 4; i >= 0; i--) {
    const front = i === 0, a = base - d * (i - 1.3) * 0.27 + Math.sin(t * 2.2 + i) * 0.012, size = (front ? 0.235 : 0.205) * k, up = size * 0.44 + (front ? 0.02 : 0);
    _p.set(_a.x - Math.sin(a) * up, _a.y + Math.cos(a) * up, _a.z + 0.05 - i * 0.008);
    let spin = 0; if (front && flick > 0 && flick < 1) { _p.y += Math.sin(flick * Math.PI) * 0.3; spin = flick * Math.PI * 2; }
    fx.cards!.put(_p, rot(a, spin + d * 0.12), size, front ? f.top + 1 : f.top >= n ? 1 + (i % n) : ((f.card + i) % n) + 1, front ? 2.2 : 0.5);
  }
}
/** Karten springen im Bogen von Hand zu Hand */
export function spring(fx: Effects, v: FighterView, t: number, k: number, n = 26, high = 0.34) {
  if (k <= 0) return; v.rig.at('handL', _a); v.rig.at('handR', _b);
  for (let i = 0; i < n; i++) { const u = (i / n + t * 0.9) % 1, w = Math.sin(u * Math.PI); _p.lerpVectors(_a, _b, u); _p.y += w * high * k; _p.z += 0.05 + w * 0.08; fx.cards!.put(_p, rot(u * 5.2 - 2.6, Math.sin(u * 9 + i) * 0.5), 0.13 * k, i % 3 ? 0 : 1 + (i % 4), 0.8); }
}
/** Wirbel um einen Punkt. `r` Radius, `y0..y1` Höhe, `k` wie viele der Karten schon da sind. */
export function swirl(fx: Effects, x: number, y0: number, y1: number, r: number, n: number, t: number, speed: number, k = 1, size = 0.19) {
  for (let i = 0; i < n * k; i++) { const u = h(i), an = i * 2.39996 + t * speed * (0.8 + u * 0.5), rr = r * (0.8 + 0.4 * h(i, 2)), y = y0 + (y1 - y0) * ((h(i, 3) + t * 0.12 * (i % 2 ? 1 : -1) + 9) % 1); _p.set(x + Math.cos(an) * rr, y, Math.sin(an) * rr); fx.cards!.put(_p, rot(Math.sin(an * 2 + i) * 0.4, -an + Math.PI / 2, Math.sin(t * 5 + i) * 0.3), size, i % 5 ? 1 + (i % 4) : 0, 1.3); }
}

export function cardPlay(fx: Effects, f: Fighter, o: Fighter, me: FighterView, foe: FighterView, t: number) {
  const c = fx.cards; if (!c || !me.group.visible) return; const m = f.move, d = f.facing;
  const hidden = ['launched', 'down', 'getup', 'ko', 'held', 'dizzy'].includes(f.state) || m?.kind === 'finisher';
  const show = f.state === 'intro' ? ramp(f.t, 20, 30) - ramp(f.t, 92, 106) : f.state === 'win' ? ramp(f.t, 34, 48) - ramp(f.t, 132, 150) : 0;
  if (show > 0) spring(fx, me, t, show);
  if (!hidden && show <= 0 && !(m?.kind === 'super' || m?.id === 'super_hit') && !(f.state === 'intro' && f.t < 92) && f.state !== 'win') fan(fx, me, f, t);
  if (m?.id === 'kartenwirbel' && f.state === 'attack') { const k = ramp(f.t, 3, m.startup) - ramp(f.t, m.startup + m.active, m.startup + m.active + 8); if (k > 0) swirl(fx, me.x + d * 0.25, me.y + 0.2, me.y + 2.05, 0.78 * k, 26, t, 15, 1, 0.2 * k); }
  // Super: erst ein Strom aus beiden Händen, dann kreist das ganze Deck um den Gegner und stürzt auf ihn herab
  if (m?.kind === 'super' && f.state === 'attack') for (let i = 0; i < 40; i++) { const u = f.t / m.startup - i * 0.035; if (u <= 0 || f.t > m.startup + m.active + 12) continue; me.rig.at(i % 2 ? 'handL' : 'handR', _a); const w = Math.min(1.5, u); _p.set(_a.x + d * w * 1.75, _a.y + Math.sin(i * 1.7 + w * 5) * 0.3 * w, _a.z + Math.cos(i * 2.1 + w * 4) * 0.4 * w); c.put(_p, rot(i + t * 14 * d, h(i) * 1.4), 0.19, i % 4 ? 1 + (i % 4) : 0, 1.6); }
  if (m?.id === 'super_hit' && f.state === 'script' && f.t < 112) {
    const T = f.t, up = ease(ramp(T, 78, 96)), fall = ramp(T, 98, 106); foe.rig.at('chest', _a); const cx = _a.x, cy = _a.y;
    for (let i = 0; i < 52; i++) { const an = i * 2.39996 + t * (5 + h(i) * 4), r = (1.05 - ramp(T, 20, 76) * 0.3) * (1 - up * 0.72), y = cy - 0.75 + 1.7 * h(i, 3); _p.set(cx + Math.cos(an) * r, y + (cy + 1.5 - y) * up - fall * 1.5, Math.sin(an) * r); c.put(_p, rot(Math.sin(an + i) * 0.6, -an + Math.PI / 2, Math.sin(t * 6 + i) * 0.4), 0.2, i % 6 ? 1 + (i % 4) : 0, 1.5); }
  }
  // Wurf: die zugesteckte Karte klebt an der Stirn, bis er schnippt
  if (m?.id === 'throw' && f.state === 'script' && f.t >= 18 && f.t < 54) { foe.rig.at('head', _a); const s = 0.17 + ramp(f.t, 40, 54) * 0.06; _p.set(_a.x - d * 0.14, _a.y + 0.12, _a.z + 0.13); c.put(_p, rot(d * 0.12, -d * 0.7), s, 4, 1.5 + ramp(f.t, 40, 54) * 5); }
  void o;
}

/** Karten der Geschosse: wirbelnde Wurfkarte, Joker mit Gefolge, Kartenhaus */
export function cardShot(fx: Effects, p: ShotView, t: number, jokerAt: number) {
  const c = fx.cards; if (!c) return; const d = Math.sign(p.vx) || 1;
  if (p.kind === 'haus') {
    const end = Math.min(1, p.left / 8);
    for (let i = 0; i < 20; i++) { const row = Math.floor(i / 4), col = i % 4, k = ease((p.age - i * 0.55) / 7); if (k <= 0) continue; const s = (col % 2 ? 1 : -1), z = col < 2 ? 0.17 : -0.17; _p.set(p.x + s * 0.105, 0.17 + row * 0.315 + (1 - k) * 0.7, z); c.put(_p, rot(s * 0.17 * (row % 2 ? 1 : -1) + (1 - k) * 2, s * 0.62), 0.36 * k * end, row % 2 === col % 2 ? 0 : 1 + ((i + row) % 3), 0.9 + Math.sin(t * 5 + i) * 0.25); }
    return;
  }
  const joker = p.card === jokerAt, face = (p.card ?? 0) + 1, k = Math.min(1, p.age / 4);
  if (joker) {
    _p.set(p.x, p.y, 0.1); c.put(_p, rot(Math.sin(t * 9) * 0.12, d * Math.sin(t * 7) * 0.5), 0.72 * k, 4, 1.1);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * 13; _p.set(p.x - d * (0.05 + (i % 3) * 0.16), p.y + Math.cos(a) * 0.36, Math.sin(a) * 0.36); c.put(_p, rot(a, d * 0.5), 0.26 * k, 1 + (i % 3), 0.7); }
    return;
  }
  const an = Math.atan2(p.vy, p.vx);
  for (let i = 0; i < 3; i++) { const back = i * 0.17; _p.set(p.x - Math.cos(an) * back, p.y - Math.sin(an) * back, 0.08 - i * 0.02); c.put(_p, rot(-t * 24 * d + i * 0.7, 0.35), [0.44, 0.26, 0.18][i] * k, face, [1.1, 0.7, 0.5][i]); }
}
