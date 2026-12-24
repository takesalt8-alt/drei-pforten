import * as THREE from 'three';
import { SYMBOLS } from '../data/symbols';

const rnd = (a: number, b?: number) => (b === undefined ? (Math.random() - 0.5) * 2 * a : a + Math.random() * (b - a));
/** Seitenverhältnis Breite zu Höhe */
export const RATIO = 0.66;
/** Bildfelder: 0 Rückseite, 1 Flamme, 2 Mond, 3 Turm, 4 Joker, 5 leeres Blatt */
export const FACE = { back: 0, blank: 5 } as const;
export const INKS = ['#ff7a33', '#8fc4ff', '#ffc65a', '#ff3350'];
/** Dunkle Tinte auf dem Papier, damit das Zeichen auch bei hellem Licht lesbar bleibt */
const DARK = ['#8a1d05', '#14306e', '#6b4300', '#7a0a1c'];
const NAMES = ['flamme', 'mond', 'turm', 'joker'];

/** Kartenumriss mit runden Ecken, Höhe 1, UV über die ganze Karte */
export function cardShape(ratio = RATIO, r = 0.075) {
  const w = ratio / 2, h = 0.5, s = new THREE.Shape();
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ShapeGeometry(s, 4), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / ratio + 0.5, p.getY(i) + 0.5);
  return g;
}
type Ctx = CanvasRenderingContext2D;
export function drawSymbol(c: Ctx, name: string, x: number, y: number, size: number, turn = 0) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size / 100, size / 100); c.translate(-50, -50); c.fill(new Path2D(SYMBOLS[name]), 'evenodd'); c.restore(); }
/** Altes Elfenbeinpapier mit Kupferrahmen */
export function drawPaper(c: Ctx, w: number, h: number) {
  const g = c.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, h * 0.68); g.addColorStop(0, '#d8caa4'); g.addColorStop(0.7, '#bfae86'); g.addColorStop(1, '#7d6846'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(60,38,20,${Math.random() * 0.07})`; const r = Math.random() * w * 0.05; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, r, 0, 7); c.fill(); }
  c.strokeStyle = '#8a5a2c'; c.lineWidth = w * 0.05; c.strokeRect(0, 0, w, h); c.strokeStyle = '#3a2416'; c.lineWidth = w * 0.012; c.strokeRect(w * 0.075, w * 0.075, w * 0.85, h - w * 0.15);
}
function drawBack(c: Ctx, w: number, h: number) {
  c.fillStyle = '#2a0d14'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6b1c2b'; c.lineWidth = w * 0.014;
  for (let i = -12; i < 26; i++) { c.beginPath(); c.moveTo(i * w * 0.1, 0); c.lineTo(i * w * 0.1 + h * 0.6, h); c.moveTo(i * w * 0.1, 0); c.lineTo(i * w * 0.1 - h * 0.6, h); c.stroke(); }
  c.fillStyle = '#2a0d14'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.32, w * 0.27, 0, 0, 7); c.fill(); c.strokeStyle = '#a06a34'; c.lineWidth = w * 0.02; c.stroke(); c.fillStyle = '#c88a48'; drawSymbol(c, 'joker', w / 2, h / 2, w * 0.44);
  c.strokeStyle = '#a06a34'; c.lineWidth = w * 0.06; c.strokeRect(0, 0, w, h); c.lineWidth = w * 0.014; c.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
}
const COLS = 3, ROWS = 2;
/** Alle Kartenbilder in einem Bild, dazu ein zweites nur mit dem Leuchtenden */
function atlas() {
  const w = 256, h = 384, make = () => { const c = document.createElement('canvas'); c.width = w * COLS; c.height = h * ROWS; return c.getContext('2d')!; }, a = make(), e = make();
  e.fillStyle = '#000'; e.fillRect(0, 0, w * COLS, h * ROWS);
  for (let i = 0; i < 6; i++) for (const c of [a, e]) {
    c.save(); c.translate((i % COLS) * w, Math.floor(i / COLS) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    if (c === a) { if (i === 0) drawBack(c, w, h); else drawPaper(c, w, h); }
    if (i > 0 && i < 5) {
      const n = NAMES[i - 1]; c.fillStyle = c === a ? DARK[i - 1] : INKS[i - 1]; if (c === e) { c.strokeStyle = INKS[i - 1]; c.lineWidth = w * 0.07; c.strokeRect(0, 0, w, h); c.globalAlpha = 0.22; } drawSymbol(c, n, w / 2, h / 2, w * 0.56); drawSymbol(c, n, w * 0.19, w * 0.21, w * 0.15); drawSymbol(c, n, w * 0.81, h - w * 0.21, w * 0.15, Math.PI);
    } else if (i === 0 && c === e) { c.fillStyle = '#3a1410'; drawSymbol(c, 'joker', w / 2, h / 2, w * 0.44); }
    c.restore();
  }
  return [a, e].map((c) => { const t = new THREE.CanvasTexture(c.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
}

const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
interface Loose { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; w: THREE.Vector3; face: number; size: number; life: number; phase: number }

/** Alle Karten auf der Bühne in einem Zeichenaufruf: lose, die flattern und liegen bleiben, und gesetzte, die jedes Bild neu bestimmt werden */
export class Cards {
  readonly mesh: THREE.InstancedMesh; private readonly face: THREE.InstancedBufferAttribute; private n = 0; private readonly loose: Loose[] = []; private readonly tex: THREE.Texture[];
  constructor(readonly max: number) {
    this.tex = atlas(); const g = cardShape(); this.face = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.face.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFace', this.face);
    const m = new THREE.MeshStandardMaterial({ map: this.tex[0], emissiveMap: this.tex[1], emissive: 0xffffff, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFace; varying vec2 vCard; varying vec2 vFace;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCard = uv; vFace = aFace;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCard; varying vec2 vFace;\nvec2 cardUv() { float f = gl_FrontFacing ? floor(vFace.x + 0.5) : 0.0; vec2 u = gl_FrontFacing ? vCard : vec2(1.0 - vCard.x, vCard.y); return (vec2(mod(f, ${COLS}.0), ${ROWS - 1}.0 - floor(f / ${COLS}.0)) + u) / vec2(${COLS}.0, ${ROWS}.0); }`)
        .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, cardUv());').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texture2D(emissiveMap, cardUv()).rgb * vFace.y;')
        // Papier überstrahlt nie, auch nicht direkt neben dem eigenen Licht
        .replace('#include <opaque_fragment>', 'outgoingLight = totalEmissiveRadiance + min(outgoingLight - totalEmissiveRadiance, diffuseColor.rgb * 0.85);\n#include <opaque_fragment>');
    };
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  /** Setzt eine Karte für dieses Bild. `size` ist die Höhe in Metern. */
  put(p: THREE.Vector3, q: THREE.Quaternion, size: number, face: number, glow = 1.6) {
    if (this.n >= this.max || size < 0.002) return; this.mesh.setMatrixAt(this.n, _m.compose(p, q, _s.setScalar(size))); this.face.setXY(this.n, face, glow); this.n++;
  }
  /** Karten stieben auseinander und segeln zu Boden */
  burst(x: number, y: number, z: number, n: number, dir: number, speed: number, face = -1, size = 0.13) {
    for (let i = 0; i < n; i++) { if (this.loose.length > this.max * 0.6) this.loose.shift(); this.loose.push({ p: new THREE.Vector3(x + rnd(0.1), y + rnd(0.14), z + rnd(0.1)), v: new THREE.Vector3(dir * rnd(0.2, 1) * speed + rnd(speed * 0.35), rnd(0.1, 0.9) * speed, rnd(speed * 0.45)), r: new THREE.Vector3(rnd(3), rnd(3), rnd(3)), w: new THREE.Vector3(rnd(14), rnd(14), rnd(14)), face: face >= 0 ? face : Math.random() < 0.4 ? 0 : 1 + Math.floor(Math.random() * 3), size: size * rnd(0.85, 1.15), life: rnd(1.5, 3.2), phase: rnd(9) }); }
  }
  update(dt: number) {
    // Im Stillstand bleibt das letzte Bild stehen
    if (dt <= 0) { this.n = 0; return; }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const c = this.loose[i]; c.life -= dt; if (c.life <= 0) { this.loose.splice(i, 1); continue; }
      if (c.p.y > 0.02) {
        // Papier: starker Luftwiderstand, pendelt beim Fallen seitlich
        const k = Math.exp(-dt * 2.6); c.v.multiplyScalar(k); c.v.y -= 4.4 * dt; c.v.y = Math.max(c.v.y, -1.5); c.phase += dt * 7; c.v.x += Math.cos(c.phase) * 3.2 * dt; c.v.z += Math.sin(c.phase * 0.8) * 2 * dt; c.p.addScaledVector(c.v, dt); c.w.multiplyScalar(Math.exp(-dt * 0.9)); c.r.addScaledVector(c.w, dt);
      } else { c.p.y = 0.015; const f = Math.min(1, dt * 14), flat = (Math.round((c.r.x - Math.PI / 2) / Math.PI) + 0.5) * Math.PI; c.r.x += (flat - c.r.x) * f; c.r.y += (0 - c.r.y) * f; }
      this.put(c.p, _q.setFromEuler(_e.set(c.r.x, c.r.y, c.r.z)), c.size * Math.min(1, c.life * 3), c.face, 0.9);
    }
    this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.face.needsUpdate = true; } this.n = 0;
  }
  clear() { this.loose.length = 0; this.n = 0; this.mesh.count = 0; }
  dispose() { this.tex.forEach((t) => t.dispose()); this.mesh.dispose(); }
}
