import * as THREE from 'three';
import type { Sound } from '../core/audio';
import type { Fighter } from '../sim/fighter';
import type { FightCamera, Shot } from './camera';
import { spring } from './cardplay';
import { cardShape, drawPaper, drawSymbol, RATIO } from './cards';
import { PALETTES, type Effects } from './effects';
import type { FighterView } from './fighterView';

/** Alles, was eine Finisher-Szene braucht. `T` ist der Tick im Ablauf, `hit(k)` genau einmal wahr, wenn Tick k erreicht ist. */
export interface Fin {
  T: number; hit(k: number): boolean; w: Fighter; o: Fighter; me: FighterView; v: FighterView;
  /** Bild des Opfers, wie es gerade steht */ portrait(): THREE.Texture;
  fx: Effects; s: Sound; c: FightCamera; d: number; mid: number; t: number; dt: number;
  look: { aberr: number; white: number };
}
export interface FinScene { len: number; /** Requisiten schon beim Laden bauen, damit die Szene nicht stockt */ warm?(fx: Effects): void; /** Kameraeinstellungen: ab Tick, Bildausschnitt. `soft` fährt statt zu schneiden. */ shots(f: Fin): [number, Shot, boolean?][]; run(f: Fin): void }

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V();
const JOINTS = ['chest', 'handL', 'handR', 'footL', 'footR', 'head'] as const;
const any = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const ramp = (T: number, a: number, b: number) => Math.min(1, Math.max(0, (T - a) / (b - a)));
const rnd = (a: number) => (Math.random() - 0.5) * 2 * a;
/** Punkte im Körper, aus denen Splitter fliegen */
function bodyPoints(v: FighterView, n = 220) { const out: THREE.Vector3[] = [], k = Math.min(v.rig.bones.length, 21); for (let q = 0; q < n; q++) out.push(v.rig.bones[q % k].pos.clone().add(V(rnd(0.12), rnd(0.15) + 0.03, rnd(0.12)))); return out; }
/** Erstarrt das Opfer von unten nach oben */
function cast(v: FighterView, h: number, color: [number, number, number], metal: number, rough: number, edge: [number, number, number], heat: number) { const u = v.u; u.uCast.value = h; u.uCastCol.value.setRGB(...color); u.uCastMat.value.set(metal, rough); u.uEdge.value.setRGB(...edge); u.uCastHeat.value = heat; }

const varek: FinScene = {
  len: 480,
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.2, y: 1.2, dist: 3.4, yaw: d * 28, pitch: -6, roll: d * 2, speed: 0.6 }], [84, { x: w.x + d * 0.05, y: 1.38, dist: 2.2, yaw: d * 14, pitch: -10, roll: -d * 3, speed: 0.7 }],
    [132, { x: mid, y: 1.15, dist: 6.2, yaw: d * 16, pitch: 5, speed: 0.4 }], [164, { x: o.x - d * 0.1, y: 1.3, dist: 4.4, yaw: -d * 16, pitch: -5, roll: d * 3, speed: 0.6 }],
    [252, { x: mid + d * 0.2, y: 1.12, dist: 4.7, yaw: d * 12, pitch: 1, speed: 0.5 }], [344, { x: o.x - d * 0.42, y: 1.36, dist: 2.9, yaw: d * 16, pitch: -2, speed: 0.6 }], [379, { x: o.x, y: 1.05, dist: 5.2, yaw: d * 8, pitch: -3, speed: 0.22 }, true], [430, { x: w.x, y: 1.16, dist: 3.3, yaw: d * 18, pitch: -4, speed: 0.8 }]],
  run({ T, hit, w, o, me, v, fx, s, c, d, t, look }) {
    if (T > 30 && T < 150) { for (const h of ['handL', 'handR']) { me.rig.at(h, _a); fx.ember(_a.x, _a.y, _a.z, T > 70 ? 3 : 1, 'ember', 0.09, 2); } me.u.uGlow.value = 1 + Math.min(1, (T - 30) / 90) * 4; }
    if (hit(32)) s.super('ember', 0); if (hit(135)) s.whoosh(3, 0, 'ember');
    if (hit(150)) { me.rig.at('handR', _a); fx.hit(_a.x, 0.15, d, 3, 'ember'); fx.slam(_a.x, 3, 'ember'); s.slam(3, 0); s.boom(0.6); c.shake(0.9); look.aberr = 1.2; }
    fx.setCrack(w.x + d * 0.5, o.x + d * 0.2, ramp(T, 151, 167), T < 235 ? 1 : 1 - ramp(T, 235, 305), t);
    if (hit(166)) { s.molten(1.5); fx.burst(o.x, 0.2, 'ember', 90, 7); c.shake(1); look.white = 0.25; }
    const up = ramp(T, 164, 173), dn = 1 - ramp(T, 226, 246); fx.setPillar(o.x, 3.6 * up * dn, (0.82 + Math.sin(t * 13) * 0.05) * (0.5 + 0.5 * dn), t, dn);
    if (T >= 166 && T < 246) { for (let q = 0; q < 4; q++) fx.splash(o.x + rnd(0.55), Math.random() * 2.6 * dn, 0.3); fx.flashLight(o.x, 1.2, 1.6, PALETTES.ember.mid, 20 * dn, 0.1); c.shake(0.035); }
    cast(v, T < 168 ? -1 : T > 226 ? 2.5 + (T - 226) * 0.02 : ((T - 168) / 50) * 2.5, [0.075, 0.068, 0.064], 0.95, 0.4, [6, 1.6, 0.2], T < 226 ? 1 : 1 - ramp(T, 226, 346));
    if (T > 246 && T < 376 && Math.random() < 0.3) { v.rig.at(any(JOINTS), _a); fx.ember(_a.x, _a.y, _a.z, 1, 'ember', 0.12, 1); }
    for (const k of [272, 286, 300, 314, 330]) if (hit(k)) s.step(0, 0.3);
    if (hit(377)) { fx.shards.burst(bodyPoints(v), V(o.x, 1, 0), d); s.shatter(); c.shake(0.7); c.zoomPunch(0.8); fx.burst(o.x, 1.2, 'ember', 70, 5); fx.dust(o.x, 4); look.aberr = 1.4; }
    if (T >= 377) v.group.visible = false;
  },
};

const ilva: FinScene = {
  len: 470,
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.2, y: 1.15, dist: 3.5, yaw: d * 30, pitch: -4, roll: d * 2, speed: 0.6 }], [58, { x: mid + d * 0.3, y: 1.2, dist: 4.6, yaw: -d * 26, pitch: 4, speed: 0.6 }], [112, { x: o.x, y: 1.25, dist: 3.4, yaw: -d * 8, pitch: -7, roll: -d * 3, speed: 0.6 }],
    [160, { x: mid, y: 1.5, dist: 5.8, yaw: d * 10, pitch: -3, speed: 0.4 }], [250, { x: w.x, y: 1.3, dist: 2.5, yaw: d * 34, pitch: -3, speed: 0.6 }], [299, { x: mid + d * 0.2, y: 1.5, dist: 5.4, yaw: d * 4, pitch: -4, speed: 0.25 }], [400, { x: w.x, y: 1.14, dist: 3.2, yaw: d * 16, pitch: -4, speed: 0.7 }]],
  run({ T, hit, o, me, v, fx, s, c, d, look }) {
    if (hit(12)) s.super('volt', 0); me.u.uGlow.value = 1 + Math.min(1, T / 60) * 2.5; const oy = o.y;
    // Drähte spannen sich rund um das Opfer und verschwinden mit dem Schnippen
    for (let q = 0; q < 12; q++) { const at = 44 + q * 9; if (hit(at)) { s.wire(q); const an = q * 2.4, r = 0.75, y0 = 0.05 + (q % 4) * 0.5; fx.bolt(V(o.x + Math.cos(an) * r, y0, Math.sin(an) * r), V(o.x - Math.cos(an + 0.5) * r, y0 + 0.9 + (q % 3) * 0.35, -Math.sin(an + 0.5) * r), (300 - at) / 60, 0.016, 0.02, PALETTES.volt.mid, true); me.rig.at(q % 2 ? 'handR' : 'handL', _a); fx.bolt(_a.clone(), V(o.x + Math.cos(an) * r, y0, Math.sin(an) * r), 0.22, 0.02, 0.2); fx.ember(o.x + Math.cos(an) * r, y0, Math.sin(an) * r, 6, 'volt', 0.06, 1); } }
    if (hit(168)) { s.boom(0.5); s.special('volt', 0); c.shake(0.6); fx.hit(o.x, 1.2, d, 3, 'volt'); }
    if (T > 170 && T < 300) { if (Math.random() < 0.5) { const an = Math.random() * 6.3; v.rig.at(any(JOINTS), _a); fx.bolt(_a.clone(), V(o.x + Math.cos(an) * 0.8, oy + Math.random() * 1.9, Math.sin(an) * 0.7), 0.1, 0.014, 0.12); } fx.flashLight(o.x, 1.3 + oy, 1, PALETTES.volt.mid, 16 + Math.random() * 14, 0.1); v.u.uFlash.value.setRGB(0.01, 0.05, 0.09).multiplyScalar(1 + Math.random() * 2); }
    if (hit(300)) s.snap(); if (hit(306)) { s.dissolve(); look.white = 0.5; look.aberr = 2; c.shake(1); fx.burst(o.x, 1.2 + oy, 'volt', 160, 6); fx.slam(o.x, 3, 'volt'); }
    if (T >= 306) { v.u.uEdge.value.setRGB(1.2, 5, 7); v.u.uDissolve.value = ramp(T, 306, 384); if (T < 384) fx.ember(o.x, 1.1 + oy, 0, 5, 'volt', 0.42, 2.6); else v.group.visible = false; }
  },
};

/** Volldampf: drückt zu, bis der Druck den Gegner wie eine Rakete durchs Dach schickt */
const brockmar: FinScene = {
  len: 470,
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.2, y: 1.35, dist: 3.8, yaw: d * 28, pitch: -7, roll: d * 2, speed: 0.6 }], [40, { x: w.x + d * 0.1, y: 1.5, dist: 2.9, yaw: d * 12, pitch: -9, roll: -d * 2, speed: 0.6 }],
    [98, { x: mid, y: 1.2, dist: 6, yaw: d * 14, pitch: 3, speed: 0.4 }], [140, { x: mid, y: 1.45, dist: 4.1, yaw: -d * 14, pitch: -4, roll: d * 3, speed: 0.7 }], [204, { x: mid, y: 1.6, dist: 3.1, yaw: d * 10, pitch: -6, roll: -d * 3, speed: 0.6 }],
    [252, { x: mid, y: 1.4 + Math.max(0, o.y - 0.5) * 0.93, dist: 6.4 + Math.min(3, o.y * 0.4), yaw: d * 6, pitch: -7, speed: 0.09 }], [372, { x: w.x, y: 1.35, dist: 3.9, yaw: d * 20, pitch: -5, speed: 0.6 }]],
  run({ T, hit, w, o, me, v, fx, s, c, d, look }) {
    const press = ramp(T, 150, 250);
    if (T > 20 && T < 262) me.u.uGlow.value = 0.8 + ramp(T, 20, 90) * 2 + press * 3.5;
    for (const k of [54, 78]) if (hit(k)) { me.rig.at('chest', _a); s.slam(1, 0); fx.cloud(_a.x, _a.y + 0.2, 0.2, 8, 'steam', 0.3, 1.6); c.shake(0.25); }
    if (hit(98)) s.super('steam', 0); for (const k of [106, 116, 126]) if (hit(k)) { s.step(0, 0.4); fx.dust(w.x, 2); c.shake(0.12); }
    if (hit(142)) { s.throwGrab(0); s.slam(1, 0); c.shake(0.4); }
    // Der Druck steigt: Dampf quillt, das Opfer läuft an, alles bebt
    if (T > 142 && T < 256) { me.rig.at('chest', _a); if (Math.random() < 0.35 + press * 0.6) fx.cloud(_a.x + rnd(0.5), _a.y + 0.45, -0.1 + rnd(0.3), 1 + press * 3, 'steam', 0.2, 1 + press * 2, 0.8 + press * 0.5, 0.2); c.shake(0.012 + press * 0.05); v.u.uFlash.value.setRGB(0.05, 0.13, 0.11).multiplyScalar(press * (0.7 + 0.5 * Math.sin(T * (0.3 + press * 0.7)))); }
    for (const k of [156, 180, 200, 216, 229, 239, 246, 251]) if (hit(k)) s.valve((k - 150) / 100);
    if (hit(262)) { s.boom(0.8); s.launch(); look.white = 0.4; look.aberr = 1.8; c.shake(1); fx.slam(o.x, 3, 'steam'); fx.cloud(o.x, 0.5, 0.2, 60, 'steam', 0.5, 3.4, 1.7, 0.34); fx.burst(o.x, 1.4, 'steam', 80, 7); }
    if (T >= 262 && T < 332) { fx.cloud(o.x, Math.max(0.2, o.y + 0.3), 0, 5, 'steam', 0.14, 0.7, 1.3, 0.34); fx.ember(o.x, o.y + 0.2, 0, 4, 'steam', 0.12, 0.4); fx.flashLight(o.x, o.y + 0.4, 1, PALETTES.steam.mid, 22, 0.1); }
    if (hit(338)) { const y = o.y + 1; s.boom(0.7); s.shatter(); look.white = 0.55; look.aberr = 2; c.shake(0.9); for (const f of ['steam', 'prism', 'ember']) fx.burst(o.x, y, f, 90, 8); fx.cloud(o.x, y, 0, 46, 'steam', 0.7, 3, 2.2, 0.3); fx.wave(o.x, y, 5, 'steam', 0.6); fx.wave(o.x, y, 3, 'ember', 0.45); }
    if (T >= 338) { v.group.visible = false; if (T < 440 && Math.random() < 0.5) fx.fall(w.x + rnd(2.4), 3.4, rnd(1), T % 2 ? 'steam' : 'ember'); }
    for (const k of [382, 392, 402]) if (hit(k)) s.step(d * 0.1, 0.2);
  },
};

/** Der letzte Leuchtturm: sieben Linsen bündeln alles Licht auf einen Punkt */
function lenses() {
  const g = new THREE.Group(), rim = new THREE.TorusGeometry(0.17, 0.018, 8, 30), gl = new THREE.SphereGeometry(0.165, 20, 12); gl.scale(1, 1, 0.22);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc79a55, metalness: 0.9, roughness: 0.28 }), glass = new THREE.MeshStandardMaterial({ color: 0xcfb4ff, emissive: 0x6a34d8, emissiveIntensity: 0.9, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 7; i++) { const q = new THREE.Group(); q.add(new THREE.Mesh(rim, brass), new THREE.Mesh(gl, glass)); g.add(q); } return g;
}
const quint: FinScene = {
  len: 480,
  warm: (fx) => { fx.prop('linsen', lenses).visible = false; },
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.2, y: 1.25, dist: 3.4, yaw: d * 30, pitch: -5, roll: d * 2, speed: 0.6 }], [56, { x: mid, y: 1.45, dist: 5.4, yaw: -d * 18, pitch: 4, speed: 0.6 }], [112, { x: mid + d * 0.3, y: 1.35, dist: 4.9, yaw: d * 12, pitch: -5, speed: 0.4 }],
    [186, { x: o.x, y: 1.0 + 0.5, dist: 3.3, yaw: -d * 12, pitch: -6, roll: -d * 3, speed: 0.7 }], [268, { x: w.x + d * 0.4, y: 1.35, dist: 2.7, yaw: d * 26, pitch: -3, speed: 0.6 }], [299, { x: mid + d * 0.2, y: 1.5, dist: 5.6, yaw: d * 5, pitch: -4, speed: 0.25 }], [386, { x: w.x, y: 1.2, dist: 3.2, yaw: d * 16, pitch: -4, speed: 0.7 }]],
  run({ T, hit, w, o, me, v, fx, s, c, d, t, look }) {
    const g = fx.prop('linsen', lenses), oy = o.y, out = ramp(T, 30, 104), ease = out * out * (3 - 2 * out), gone = 1 - ramp(T, 306, 326);
    if (hit(26)) s.super('prism', 0); me.u.uGlow.value = 1 + ramp(T, 20, 100) * 2.6; g.visible = T > 24 && gone > 0;
    // Erst aus der Hand, dann im Kranz um das Opfer, im Lauf der Szene enger und schneller
    g.children.forEach((q, i) => { const k = Math.min(1, Math.max(0, ease * 1.7 - i * 0.1)), an = i * 0.898 + t * (0.35 + ramp(T, 180, 300) * 1.6), r = 1.35 - ramp(T, 190, 300) * 0.4; me.rig.at(i % 2 ? 'handL' : 'handR', _a); _b.set(o.x + Math.cos(an) * r, 1.25 + oy + Math.sin(i * 2.1) * 0.75, Math.sin(an) * r); q.position.lerpVectors(_a, _b, k); q.position.y += Math.sin(k * Math.PI) * 0.5; q.lookAt(o.x, 1.15 + oy, 0); q.scale.setScalar(Math.min(1, k * 4 + 0.05) * gone); });
    for (let i = 0; i < 7; i++) if (hit(34 + i * 10)) s.wire(i);
    if (hit(116)) { s.special('prism', 0); s.boom(0.4); c.shake(0.4); look.aberr = 1.2; }
    if (T > 112 && T < 306) { const q = g.children[T % 7]; v.rig.at('chest', _b); fx.bolt(q.position.clone(), _b.clone().add(V(rnd(0.1), rnd(0.25), 0)), 0.15, 0.022 + ramp(T, 180, 300) * 0.02, 0, T % 3 ? PALETTES.prism.mid : PALETTES.prism.hot, true); if (T % 4 === 0) { me.rig.at('handL', _a); fx.bolt(_a.clone(), q.position.clone(), 0.12, 0.012, 0, PALETTES.prism.mid, true); } fx.flashLight(o.x, 1.3 + oy, 1.1, PALETTES.prism.mid, 6 + ramp(T, 116, 300) * 9, 0.1); if (Math.random() < 0.6) fx.ember(o.x, 1.1 + oy, 0, 1, 'prism', 0.5, 1.6); c.shake(0.006 + ramp(T, 200, 300) * 0.03); }
    if (T > 176) { cast(v, oy - 0.1 + ramp(T, 180, 286) * 2.4, [0.34, 0.24, 0.62], 0.25, 0.07, [1.3, 0.8, 2.8], 1 - ramp(T, 286, 300) * 0.4); v.u.uFlash.value.setRGB(0.05, 0.03, 0.12).multiplyScalar(ramp(T, 200, 300)); } if (hit(180)) s.wire(7); for (const k of [204, 228, 250, 270]) if (hit(k)) s.wire((k / 7) | 0);
    if (hit(306)) { s.snap(); s.dissolve(); s.shatter(); look.white = 0.75; look.aberr = 2.2; c.shake(0.9); fx.burst(o.x, 1.2 + oy, 'prism', 170, 6.5); fx.slam(o.x, 3, 'prism'); fx.wave(o.x, 1.2 + oy, 4, 'prism', 0.5); for (let i = 0; i < 14; i++) { const a = i * 0.449; fx.bolt(V(o.x, 1.2 + oy, 0), V(o.x + Math.cos(a) * 4, 1.2 + oy + Math.sin(a) * 4, 0), 0.4, 0.03, 0, i % 2 ? PALETTES.prism.hot : PALETTES.prism.mid, true); } }
    if (T >= 306) { v.u.uDissolve.value = ramp(T, 306, 352); v.u.uEdge.value.setRGB(4, 3, 7); if (T < 372) fx.ember(o.x, 1.2 + oy, 0, 4, 'prism', 0.45, 2.4); if (T > 352) v.group.visible = false; } void w; void d;
  },
};

/** Der Pakt der Wurzeln: der Wald holt sich sein Pfand */
function roots() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.92 });
  for (let i = 0; i < 9; i++) {
    const a0 = i * 0.698, tw = i % 2 ? 1 : -1, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 9; k++) { const y = k / 9, a = a0 + tw * y * (3.4 + (i % 3)), r = 0.72 * (1 - y * 0.52) + Math.sin(k * 1.7 + i) * 0.045; pts.push(V(Math.cos(a) * r, y * (1.25 + (i % 4) * 0.22), Math.sin(a) * r)); }
    const c = new THREE.CatmullRomCurve3(pts), t = new THREE.TubeGeometry(c, 44, 0.062, 7), p = t.attributes.position as THREE.BufferAttribute, n = 8;
    // Zur Spitze hin dünner, dazwischen knorrig
    for (let k = 0; k < p.count; k++) { const u = Math.floor(k / n) / 44, q = c.getPointAt(Math.min(1, u)), s = (1 - u * 0.82) * (1 + 0.2 * Math.sin(u * 40 + i * 2) * (1 - u)); p.setXYZ(k, q.x + (p.getX(k) - q.x) * s, q.y + (p.getY(k) - q.y) * s, q.z + (p.getZ(k) - q.z) * s); }
    t.computeVertexNormals(); const q = new THREE.Mesh(t, m); q.castShadow = true; g.add(q);
  }
  return g;
}
function caps() {
  const g = new THREE.Group(), cap = new THREE.SphereGeometry(1, 14, 8, 0, 6.3, 0, 1.5), m = new THREE.MeshStandardMaterial({ color: 0x86b52c, emissive: 0x7fd018, emissiveIntensity: 1.6, roughness: 0.55 });
  for (let i = 0; i < 11; i++) g.add(new THREE.Mesh(cap, m)); return g;
}
const SPOTS = ['head', 'upperArmL', 'upperArmR', 'chest', 'chest', 'foreArmL', 'foreArmR', 'hips', 'thighL', 'thighR', 'head'];
const fennick: FinScene = {
  len: 480,
  warm: (fx) => { fx.prop('wurzeln', roots).visible = false; fx.prop('pilze', caps).visible = false; },
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.15, y: 1.25, dist: 2.7, yaw: d * 24, pitch: -4, roll: d * 4, speed: 0.6 }], [76, { x: mid, y: 1.35, dist: 5.6, yaw: d * 14, pitch: -4, speed: 0.4 }], [124, { x: o.x, y: 1.05, dist: 4.1, yaw: -d * 14, pitch: -7, roll: -d * 4, speed: 0.6 }],
    [226, { x: mid + d * 0.35, y: 1.25, dist: 4.4, yaw: d * 10, pitch: 1, speed: 0.6 }], [282, { x: o.x, y: 1.3, dist: 2.9, yaw: -d * 16, pitch: -3, speed: 0.7 }], [342, { x: mid, y: 1.2, dist: 4.8, yaw: d * 8, pitch: -2, speed: 0.4 }], [392, { x: w.x, y: 1.1, dist: 3.4, yaw: d * 18, pitch: -3, roll: -d * 2, speed: 0.6 }]],
  run({ T, hit, w, o, me, v, fx, s, c, d, look }) {
    const g = fx.prop('wurzeln', roots), m = fx.prop('pilze', caps), dead = ramp(T, 364, 392);
    me.u.uGlow.value = 0.8 + ramp(T, 60, 114) * 2.4; g.position.set(o.x, 0, 0); g.visible = T > 126 && dead < 1; m.visible = T > 246 && T < 366;
    if (hit(8)) s.special('mist', 0); if (T > 10 && T < 360 && Math.random() < 0.3) fx.cloud(w.x + d * Math.random() * 2.6, 0.2, rnd(0.8), 1, 'mist', 0.3, 0.5, 1.8, 0.2);
    if (hit(114)) { me.rig.at('handL', _a); s.slam(2, 0); s.boom(0.5); c.shake(0.6); fx.slam(_a.x, 2, 'mist'); fx.cloud(_a.x, 0.2, 0.2, 12, 'mist', 0.3, 1.4, 1.2); } if (T > 114 && T < 132) { const k = ramp(T, 114, 132); fx.dust(w.x + d * 0.5 + (o.x - w.x - d * 0.5) * k, 1); c.shake(0.05); }
    g.children.forEach((q, i) => { const k = ramp(T, 130 + i * 9, 162 + i * 9), e = 1 - (1 - k) ** 3; q.scale.set(1.25 - e * 0.25, Math.max(0.001, e * (1 - dead)), 1.25 - e * 0.25); q.visible = e > 0; if (hit(130 + i * 9)) { s.crack(i / 9); c.shake(0.22); fx.dust(o.x + rnd(0.4), 2); fx.burst(o.x + Math.cos(i * 0.7) * 0.6, 0.1, 'mist', 10, 3); } });
    if (T > 160) cast(v, ramp(T, 166, 258) * 2.6, [0.23, 0.15, 0.09], 0.0, 0.85, [0.9, 2.2, 0.15], 0.7 - ramp(T, 258, 300) * 0.6);
    m.children.forEach((q, i) => { const k = ramp(T, 256 + i * 6, 276 + i * 6); v.rig.at(SPOTS[i], _a); const a = i * 2.4; q.position.set(_a.x + Math.cos(a) * 0.13, _a.y + 0.06 + (i === 0 ? 0.16 : 0), _a.z + 0.1 + Math.sin(a) * 0.08); q.scale.setScalar((0.045 + (i % 3) * 0.02) * (k * (1 + 0.35 * Math.sin(k * Math.PI)))); if (hit(258 + i * 6)) s.pop(i); });
    if (T > 262 && T < 364) { fx.flashLight(o.x, 1.4, 1, PALETTES.mist.mid, 9 * ramp(T, 262, 320), 0.1); if (Math.random() < 0.4) fx.ember(o.x, 1.2, 0.2, 1, 'mist', 0.5, 1.2); }
    if (hit(361)) s.snap();
    if (hit(366)) { fx.shards.burst(bodyPoints(v), V(o.x, 1, 0), d, 0x3a2817, new THREE.Color(0.7, 2.2, 0.1), 0); s.crumble(); c.shake(0.5); look.aberr = 1; fx.cloud(o.x, 1, 0, 34, 'mist', 0.6, 1.6, 1.8, 0.34); fx.burst(o.x, 1.2, 'mist', 130, 4); fx.dust(o.x, 4); }
    if (T >= 366) { v.group.visible = false; if (T < 460) fx.ember(o.x, 0.8 + rnd(0.6), 0, 2, 'mist', 0.8, 1.6); }
  },
};

/** Stille: eine Glocke aus Klang senkt sich, drei Schläge, dann nichts mehr */
function bell() {
  const p: [number, number][] = [[1.16, 0], [1.14, 0.07], [1.02, 0.24], [0.93, 0.5], [0.86, 0.95], [0.8, 1.45], [0.7, 1.9], [0.5, 2.2], [0.24, 2.36], [0.1, 2.4], [0.1, 2.52], [0.0, 2.54]];
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60), 56);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uRing: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV, vP; uniform float uRing, uTime; void main(){ vP = position; vec3 q = position; float a = atan(q.z, q.x); q.xz *= 1.0 + uRing * 0.035 * cos(a * 4.0) * sin(uTime * 70.0) * smoothstep(2.4, 0.0, q.y); vec4 v = modelViewMatrix * vec4(q, 1.0); vV = -v.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vN, vV, vP; uniform float uA, uRing; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float rim = pow(f, 2.2); float b = smoothstep(0.022, 0.0, abs(vP.y - 0.16)) + smoothstep(0.014, 0.0, abs(vP.y - 0.24)) + smoothstep(0.018, 0.0, abs(vP.y - 1.62)) + smoothstep(0.012, 0.0, abs(vP.y - 1.7));
      float a = atan(vP.z, vP.x); float orn = smoothstep(0.1, 0.0, abs(vP.y - 0.62 - 0.12 * abs(sin(a * 5.0)))) * 0.35; vec3 c = vec3(1.5, 0.8, 0.17) * (rim * 0.55 + 0.012) + vec3(1.7, 1.05, 0.34) * (b * 0.34 + orn * 0.42) + vec3(1.5, 1.05, 0.38) * uRing * (rim * 0.5 + 0.02); gl_FragColor = vec4(c * uA, 1.0); }` }));
}
const tolvan: FinScene = {
  len: 500,
  warm: (fx) => { fx.prop('glocke', bell).visible = false; },
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.15, y: 1.25, dist: 3, yaw: d * 22, pitch: -4, speed: 0.7 }], [88, { x: mid, y: 1.9, dist: 6.8, yaw: d * 12, pitch: -6, speed: 0.5 }], [160, { x: mid, y: 1.4, dist: 4.9, yaw: d * 16, pitch: -3, speed: 0.4 }], [212, { x: o.x, y: 1.35, dist: 4.1, yaw: -d * 12, pitch: -6, roll: d * 2, speed: 0.5 }],
    [262, { x: mid, y: 1.35, dist: 4.4, yaw: d * 22, pitch: -4, roll: -d * 2, speed: 0.4 }], [304, { x: mid + d * 0.25, y: 1.4, dist: 5.2, yaw: d * 4, pitch: -3, speed: 0.5 }, true], [392, { x: w.x, y: 1.2, dist: 3.6, yaw: d * 14, pitch: -4, speed: 0.9 }]],
  run({ T, hit, w, o, me, v, fx, s, c, d, t, dt, look }) {
    const b = fx.prop('glocke', bell), u = (b.material as THREE.ShaderMaterial).uniforms, fall = ramp(T, 104, 150), end = ramp(T, 292, 330);
    if (hit(1)) u.uRing.value = 0; b.visible = T > 100 && end < 1; b.position.set(o.x, 4.6 * (1 - fall * fall), 0); b.scale.set(1 + end * 0.7, 1 + end * 0.18, 1 + end * 0.7); u.uTime.value = t; u.uA.value = ramp(T, 100, 128) * (1 - end); u.uRing.value *= Math.exp(-dt * 3.2);
    me.u.uGlow.value = 0.8 + ramp(T, 30, 110) * 1.8; if (hit(20)) s.super('klang', 0); if (hit(104)) s.whoosh(3, 0, 'klang');
    if (hit(150)) { s.slam(3, 0); s.toll(0.5); c.shake(0.8); fx.slam(o.x, 3, 'klang'); u.uRing.value = 0.6; look.aberr = 1; }
    [190, 240, 290].forEach((k, i) => { if (hit(k)) { u.uRing.value = 1 + i * 0.4; s.toll(1 + i * 0.25); c.shake(0.6 + i * 0.2); c.zoomPunch(0.6); look.white = 0.05 + i * 0.09; look.aberr = 1 + i * 0.5; const x = o.x - d * 0.9; fx.hit(x, 1.25, d, 3, 'klang'); for (let q = 0; q <= i; q++) fx.wave(o.x, 1.2, 3 + q * 1.4, 'klang', 0.4 + q * 0.16); fx.slam(o.x, 2 + (i > 0 ? 1 : 0), 'klang'); } });
    const rung = ramp(T, 190, 204) * 0.8 + ramp(T, 240, 254) * 0.8 + ramp(T, 290, 298) * 1.1; if (T > 190) cast(v, rung, [0.62, 0.4, 0.12], 0.85, 0.3, [5, 3, 0.6], 0.7);
    if (T > 150 && T < 292 && Math.random() < 0.5) fx.ember(o.x, 1.2, 0, 1, 'klang', 0.8, 1.2); if (hit(292)) s.hush(3.4);
    if (T > 300) { v.u.uEdge.value.setRGB(5, 3.2, 0.7); v.u.uDissolve.value = ramp(T, 304, 372); if (T < 372) { fx.ember(o.x, 1 + rnd(0.7), 0, 4, 'klang', 0.4, 1.1); } else v.group.visible = false; } void w;
  },
};

/** Die fehlende Karte: das Deck schließt sich um das Opfer, und wo es stand, steht eine Karte mit seinem Bild */
function missingCard() {
  const W = 512, H = Math.round(W / RATIO), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uBase: { value: tex }, uPic: { value: null }, uDev: { value: 0 }, uTime: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Druckt das Bild in drei Farben mit Schraffur: Tinte, Karmin, Papier
    fragmentShader: `varying vec2 vUv; uniform sampler2D uBase, uPic; uniform float uDev, uTime; float hs(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.2))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); } void main(){ vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y); vec3 paper = texture2D(uBase, uv).rgb;
      if (!gl_FrontFacing) { float g = step(0.5, fract((uv.x + uv.y * 1.5) * 9.0)) * step(0.5, fract((uv.x - uv.y * 1.5) * 9.0)); vec2 e = min(uv, 1.0 - uv) * vec2(${RATIO}, 1.0); float f = step(min(e.x, e.y), 0.035); gl_FragColor = vec4(mix(mix(vec3(0.03, 0.005, 0.01), vec3(0.16, 0.012, 0.03), g), vec3(0.3, 0.13, 0.04), f), 1.0); return; }
      vec2 q = (uv - vec2(0.1, 0.165)) / vec2(0.8, 0.745); vec3 c = paper; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec2 r = (q - vec2(0.5, 0.42)) * vec2(0.7, 1.0); float ray = smoothstep(0.42, 0.5, abs(fract(atan(r.y, r.x) * 3.82) - 0.5)); c = mix(paper * 0.8, vec3(0.24, 0.02, 0.035), ray * 0.55);
        vec4 p = texture2D(uPic, q); float l = dot(p.rgb, vec3(0.35, 0.45, 0.2)) + (sin((uv.x * ${RATIO} + uv.y) * 520.0) * 0.5) * 0.028; vec3 k = mix(vec3(0.012, 0.004, 0.008), vec3(0.3, 0.018, 0.035), smoothstep(0.012, 0.04, l)); k = mix(k, vec3(0.62, 0.5, 0.32), smoothstep(0.1, 0.17, l)); c = mix(c, k, smoothstep(0.3, 0.7, p.a)); }
      vec2 z = uv * vec2(6.0, 9.0); float n = clamp(length((uv - 0.5) * vec2(0.7, 1.0)) * 1.1 + (ns(z) * 0.6 + ns(z * 3.1) * 0.3 + ns(z * 8.0) * 0.1 - 0.5) * 0.7, 0.0, 1.0); float d = smoothstep(n * 0.8, n * 0.8 + 0.2, uDev); gl_FragColor = vec4(mix(vec3(0.5, 0.05, 0.085), c * 0.6, d) + vec3(2.6, 0.5, 0.45) * d * (1.0 - d) * 2.2, 1.0); }` });
  const g = new THREE.Mesh(cardShape(), m); g.renderOrder = 4;
  g.userData.label = (name: string) => { drawPaper(c, W, H); c.fillStyle = '#5a1018'; drawSymbol(c, 'joker', W * 0.17, W * 0.15, W * 0.13); drawSymbol(c, 'joker', W * 0.83, H - W * 0.15, W * 0.13, Math.PI); c.fillStyle = '#2b1210'; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = W * 0.115; do { c.font = `700 ${s}px "Grenze Gotisch", serif`; s -= 2; } while (c.measureText(name).width > W * 0.52); c.fillText(name, W * 0.44, H - W * 0.155); tex.needsUpdate = true; };
  return g;
}
const corvin: FinScene = {
  len: 500,
  warm: (fx) => { fx.prop('fehlend', missingCard).visible = false; },
  shots: ({ w, o, d, mid }) => [
    [0, { x: w.x + d * 0.2, y: 1.3, dist: 3, yaw: d * 24, pitch: -5, roll: d * 2, speed: 0.6 }], [84, { x: mid + d * 0.1, y: 1.3, dist: 5.4, yaw: -d * 16, pitch: 1, speed: 0.4 }], [132, { x: o.x, y: 1.3, dist: 4.3, yaw: d * 12, pitch: -6, roll: -d * 3, speed: 0.5 }],
    [200, { x: mid + d * 0.35, y: 1.35, dist: 4.8, yaw: d * 5, pitch: -3, speed: 0.4 }, true], [246, { x: o.x - d * 0.35, y: 1.34, dist: 5.5, yaw: d * 3, pitch: -2, speed: 0.4 }, true], [330, { x: mid, y: 1.4, dist: 4.9, yaw: d * 6, pitch: -3, speed: 0.3 }, true], [374, { x: w.x + d * 0.24, y: 1.58, dist: 2, yaw: d * 12, pitch: -2, roll: d * 2, speed: 0.6 }], [462, { x: w.x, y: 1.2, dist: 3.3, yaw: d * 16, pitch: -4, speed: 0.6 }]],
  run({ T, hit, w, o, me, v, portrait, fx, s, c, d, t, look }) {
    const b = fx.prop('fehlend', missingCard), u = (b.material as THREE.ShaderMaterial).uniforms, cards = fx.cards!, hs = d > 0 ? 'handL' : 'handR', oy = o.y, sm = (x: number) => x * x * (3 - 2 * x);
    b.visible = T >= 240 && T < 474; me.u.uGlow.value = 0.8 + ramp(T, 20, 100) * 2.4; u.uTime.value = t;
    if (hit(1)) (b.userData.label as (n: string) => void)(o.def.name);
    if (hit(12)) s.super('karte', 0); for (const k of [18, 44, 70]) if (hit(k)) s.riffle(26, 0.42);
    if (T > 10 && T < 92) spring(fx, me, t, sm(ramp(T, 12, 26)) * (1 - ramp(T, 82, 91)), 34, 0.5);
    if (hit(94)) { s.whoosh(3, 0, 'karte'); c.shake(0.3); } if (hit(118)) { s.special('karte', 0); s.boom(0.4); c.shake(0.4); } for (const k of [120, 150, 176, 198, 216, 230]) if (hit(k)) s.riffle(22, 0.3);
    // Das Deck fliegt hinüber, kreist immer schneller und legt sich zu einer Fläche zusammen
    if (T >= 88 && T < 241) for (let i = 0; i < 54; i++) {
      const go = sm(ramp(T, 90 + i * 0.8, 118 + i * 0.8)); if (go <= 0) continue; const f = sm(ramp(T, 208 + (i % 9), 236)), an = i * 2.39996 + (T * T * 0.00042 + T * 0.05) * (i % 2 ? 1 : 0.86), r = 1.02 - ramp(T, 130, 210) * 0.26, y = oy + 0.1 + ((i * 0.618) % 1) * 2.25;
      me.rig.at(i % 2 ? 'handL' : 'handR', _a); _b.set(o.x + Math.cos(an) * r, y, Math.sin(an) * r); _a.lerp(_b, go); _a.y += Math.sin(go * Math.PI) * 0.5; _b.set(o.x + ((i % 6) - 2.5) * 0.25, 0.3 + Math.floor(i / 6) * 0.265, 0.42); _a.lerp(_b, f);
      Q.setFromEuler(E.set(0, (1 - f) * (-an + Math.PI / 2 + t * 3 * (1 - go)), (1 - f) * Math.sin(i + t * 4) * 0.5, 'ZYX')); cards.put(_a, Q, 0.25 + f * 0.16, i % 5 && f < 0.5 ? 1 + (i % 4) : 0, 1.2);
    }
    if (T > 118 && T < 240) { v.u.uFlash.value.setRGB(0.09, 0.012, 0.02).multiplyScalar(ramp(T, 118, 236)); c.shake(0.006 + ramp(T, 170, 238) * 0.035); fx.flashLight(o.x, 1.3 + oy, 1.3, PALETTES.karte.mid, 3 + ramp(T, 130, 238) * 13, 0.1); if (Math.random() < 0.5) fx.ember(o.x, 0.9 + oy, 0, 1, 'karte', 0.6, 2); }
    if (hit(238)) u.uPic.value = portrait();
    if (hit(240)) { s.snap(); s.slam(3, 0); s.boom(0.7); look.white = 0.28; look.aberr = 2; c.shake(1); for (let i = 0; i < 6; i++) cards.burst(o.x + rnd(0.6), 0.4 + i * 0.36, 0.3, 8, 0, 4.4, -1, 0.2); fx.wave(o.x, 1.3, 4.4, 'karte', 0.5); fx.burst(o.x, 1.3, 'karte', 110, 6); }
    if (T >= 240) v.group.visible = false; u.uDev.value = ramp(T, 244, 292);
    if (hit(256)) s.toll(0.5); if (hit(330)) s.snap(); if (hit(334)) s.whoosh(2, 0, 'karte');
    const fly = sm(ramp(T, 334, 372)), tuck = ramp(T, 452, 472); me.rig.at(hs, _a); _a.y += 0.21; _a.x += d * 0.02; _a.z += 0.08; _b.set(o.x, 1.36, 0.34);
    b.position.lerpVectors(_b, _a, fly); b.position.y += Math.sin(fly * Math.PI) * 0.45; b.scale.setScalar((2.3 + (0.36 - 2.3) * Math.min(1, fly * 1.15)) * (1 + 0.16 * (1 - ramp(T, 240, 250))) * (1 - tuck)); b.rotation.set(0, (1 - fly) * Math.sin((T - 240) * 0.03) * 0.3 + d * 0.12 * fly, -d * fly * Math.PI * 4 - d * 0.06 * ramp(T, 373, 380));
    if (hit(373)) { s.flick(0, true); fx.burst(_a.x, _a.y, 'karte', 26, 2.6); c.shake(0.2); } if (T > 300 && T < 372 && Math.random() < 0.7) fx.ember(b.position.x, b.position.y, 0.4, 2, 'karte', 0.3 * (1 - fly) + 0.08, 1.2); if (hit(456)) { s.flick(0); s.toll(0.7); }
  },
};
const Q = new THREE.Quaternion(), E = new THREE.Euler();

export const FINISHERS: Record<string, FinScene> = { varek, ilva, brockmar, quint, fennick, tolvan, corvin };
