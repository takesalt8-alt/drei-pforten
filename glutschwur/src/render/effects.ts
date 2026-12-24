import * as THREE from 'three';
import { NOISE, lavaMaterial } from './arena';
import { cardShot } from './cardplay';
import { Cards } from './cards';

const rnd = (a = 1, b?: number) => (b === undefined ? (Math.random() - 0.5) * 2 * a : a + Math.random() * (b - a));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export interface Palette { hot: THREE.Color; mid: THREE.Color; smoke: THREE.Color }
export const PALETTES: Record<string, Palette> = {
  '': { hot: new THREE.Color(5, 4, 3), mid: new THREE.Color(3, 1.5, 0.6), smoke: new THREE.Color(0.2, 0.18, 0.17) },
  ember: { hot: new THREE.Color(7, 3.2, 0.8), mid: new THREE.Color(4.5, 1.1, 0.12), smoke: new THREE.Color(0.24, 0.12, 0.07) },
  volt: { hot: new THREE.Color(3, 6, 7), mid: new THREE.Color(0.5, 2.4, 4.6), smoke: new THREE.Color(0.1, 0.15, 0.2) },
  slam: { hot: new THREE.Color(3, 2.4, 1.9), mid: new THREE.Color(1.4, 0.9, 0.6), smoke: new THREE.Color(0.24, 0.21, 0.19) },
  steam: { hot: new THREE.Color(3, 4.4, 4.1), mid: new THREE.Color(0.75, 1.9, 1.65), smoke: new THREE.Color(0.42, 0.5, 0.49) },
  prism: { hot: new THREE.Color(5.4, 4.6, 6), mid: new THREE.Color(2.3, 1.15, 4.4), smoke: new THREE.Color(0.2, 0.16, 0.28) },
  mist: { hot: new THREE.Color(3.4, 5, 1.2), mid: new THREE.Color(1.15, 2.6, 0.22), smoke: new THREE.Color(0.13, 0.22, 0.09) },
  klang: { hot: new THREE.Color(6, 4.7, 1.9), mid: new THREE.Color(3.7, 2.1, 0.36), smoke: new THREE.Color(0.24, 0.19, 0.1) },
  karte: { hot: new THREE.Color(6, 2.6, 2.4), mid: new THREE.Color(4, 0.42, 0.7), smoke: new THREE.Color(0.24, 0.12, 0.14) },
  mond: { hot: new THREE.Color(3.6, 4.8, 6), mid: new THREE.Color(0.9, 1.9, 3.7), smoke: new THREE.Color(0.14, 0.17, 0.24) },
  turm: { hot: new THREE.Color(5.6, 4.4, 1.9), mid: new THREE.Color(3.5, 1.9, 0.4), smoke: new THREE.Color(0.25, 0.21, 0.15) },
  block: { hot: new THREE.Color(3, 3.8, 5), mid: new THREE.Color(0.8, 1.5, 3), smoke: new THREE.Color(0.14, 0.16, 0.2) },
};

/** Teilchen als Rechtecke, die sich in Flugrichtung strecken */
class Particles {
  readonly mesh: THREE.Mesh;
  private readonly p: Float32Array; private readonly v: Float32Array; private readonly c: Float32Array; private readonly s: Float32Array;
  private readonly life: Float32Array; private readonly max: Float32Array; private readonly g: Float32Array; private readonly drag: Float32Array; private readonly size: Float32Array;
  private head = 0; private alive = 0;
  constructor(readonly n: number, additive: boolean) {
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.g = new Float32Array(n); this.drag = new Float32Array(n); this.size = new Float32Array(n);
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const a = (name: string, arr: Float32Array, k: number) => { const b = new THREE.InstancedBufferAttribute(arr, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); };
    a('ip', this.p, 3); a('iv', this.v, 3); a('ic', this.c, 4); a('is', this.s, 1);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 ip, iv; attribute vec4 ic; attribute float is; varying vec4 vC; varying vec2 vUv;
        void main(){ vC = ic; vUv = uv; vec4 o = viewMatrix * vec4(ip, 1.0); vec2 d = (viewMatrix * vec4(iv, 0.0)).xy; float l = length(d); vec2 x = l > 0.01 ? d / l : vec2(1.0, 0.0); float st = ${additive ? '1.0 + min(l * 0.55, 9.0)' : '1.0'};
          ${additive ? '' : 'float a = ip.x * 7.0 + ip.z * 3.0 + is; x = vec2(cos(a), sin(a));'}
          o.xy += x * position.x * is * st + vec2(-x.y, x.x) * position.y * is; gl_Position = is > 0.0 ? projectionMatrix * o : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: additive
        ? 'varying vec4 vC; varying vec2 vUv; void main(){ vec2 d = (vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, length(d)); gl_FragColor = vec4(vC.rgb * a * a * vC.a, 1.0); }'
        : `${NOISE} varying vec4 vC; varying vec2 vUv; void main(){ vec2 d = (vUv - 0.5) * 2.0; float n = fbm(vUv * 3.0 + vC.a * 2.0 + vC.r * 40.0); float a = smoothstep(1.0, 0.1, length(d) + (n - 0.5) * 0.9); gl_FragColor = vec4(vC.rgb * (0.6 + n), a * vC.a); }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 8 : 6;
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, size: number, life: number, grav: number, drag: number, alpha = 1) {
    const i = this.head; this.head = (i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([c.r, c.g, c.b, alpha], i * 4);
    this.life[i] = this.max[i] = life; this.g[i] = grav; this.drag[i] = drag; this.size[i] = size; this.s[i] = size;
  }
  update(dt: number, grow: number) {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.s[i] = 0; continue; }
      const o = i * 3, k = Math.exp(-this.drag[i] * dt), f = this.life[i] / this.max[i];
      this.v[o] *= k; this.v[o + 1] = this.v[o + 1] * k - this.g[i] * dt; this.v[o + 2] *= k;
      this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt;
      if (this.p[o + 1] < 0.015 && this.g[i] > 0) { this.p[o + 1] = 0.015; this.v[o + 1] *= -0.35; this.v[o] *= 0.6; this.v[o + 2] *= 0.6; }
      this.s[i] = this.size[i] * (grow > 0 ? 1 + (1 - f) * grow : Math.min(1, f * 2.2));
      if (grow > 0) this.c[i * 4 + 3] = Math.min(this.c[i * 4 + 3], f * 0.5);
    }
    if (any || this.alive) for (const n of ['ip', 'iv', 'ic', 'is']) (this.mesh.geometry.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
    this.alive = any ? 1 : 0; this.mesh.visible = any;
  }
  clear() { this.life.fill(0); this.s.fill(0); this.alive = 1; }
}

/** Blitz als Band zwischen zwei Punkten, zuckt alle paar Bilder neu */
class Bolt {
  readonly mesh: THREE.Mesh; private readonly pos: Float32Array; life = 0; private max = 1; private next = 0; a = V(); b = V(); width = 0.03; jag = 0.16; smooth = false; private seeds: number[] = [];
  private static N = 18;
  constructor() {
    const n = Bolt.N; this.pos = new Float32Array(n * 6); const uv = new Float32Array(n * 4), idx: number[] = [];
    for (let i = 0; i < n; i++) { uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uC: { value: new THREE.Color(0.6, 2.6, 5) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uA; uniform vec3 uC; void main(){ float d = abs(vUv.y - 0.5) * 2.0; gl_FragColor = vec4((uC * smoothstep(1.0, 0.0, d) * 0.6 + vec3(4.0,5.0,5.6) * smoothstep(0.32, 0.0, d)) * uA, 1.0); }' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 9;
  }
  fire(a: THREE.Vector3, b: THREE.Vector3, life: number, width: number, jag: number, color?: THREE.Color, smooth = false) {
    this.a.copy(a); this.b.copy(b); this.life = this.max = life; this.width = width; this.jag = jag; this.smooth = smooth; this.next = 0; this.mesh.visible = true;
    this.seeds = [rnd(), rnd(), rnd()];
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uC.value.copy(color ?? PALETTES.volt.mid);
  }
  update(dt: number, cam: THREE.Camera, t: number) {
    if (this.life <= 0) return;
    this.life -= dt; if (this.life <= 0) { this.mesh.visible = false; return; }
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uA.value = Math.min(1, (this.life / this.max) * 1.6) * (this.smooth ? 0.8 + 0.2 * Math.sin(t * 40 + this.seeds[0] * 9) : rnd(0.6, 1.2));
    this.next -= dt; if (this.next > 0) return; this.next = 0.035;
    const n = Bolt.N, d = _d.copy(this.b).sub(this.a), L = d.length(); d.normalize();
    const side = _s.copy(cam.position).sub(this.a).cross(d).normalize(), up = _u.crossVectors(d, side);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), env = Math.sin(f * Math.PI);
      const j = this.smooth ? Math.sin(f * 7 + t * 3 + this.seeds[1] * 5) * 0.03 : rnd(this.jag) * env * Math.min(1, L), k = this.smooth ? Math.sin(f * 5 - t * 2) * 0.03 : rnd(this.jag) * env * 0.6;
      _q.copy(this.a).addScaledVector(d, f * L).addScaledVector(side, j).addScaledVector(up, k);
      const w = this.width * (0.5 + env * 0.7);
      this.pos.set([_q.x + side.x * w, _q.y + side.y * w, _q.z + side.z * w, _q.x - side.x * w, _q.y - side.y * w, _q.z - side.z * w], i * 6);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
const _d = V(), _s = V(), _u = V(), _q = V(), _col = new THREE.Color();

/** Einschlagstern und Bodenring */
class Flash {
  readonly mesh: THREE.Mesh; life = 0; private max = 1; private size = 1; readonly mat: THREE.ShaderMaterial;
  constructor(readonly ring: boolean) {
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: ring, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color() }, uS: { value: 0 }, uK: { value: 1 } },
      vertexShader: ring ? 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' : 'varying vec2 vUv; void main(){ vUv = uv; vec4 o = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); o.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * o; }',
      fragmentShader: ring ? `${NOISE} varying vec2 vUv; uniform float uT, uS; uniform vec3 uC; void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x); float e = 1.0 - (1.0 - uT) * (1.0 - uT); float n = fbm(vec2(a * 3.0 + uS, r * 3.0)); float ring = smoothstep(0.16, 0.0, abs(r - e * 0.86) + n * 0.1 - 0.03); gl_FragColor = vec4(uC * ring * (1.0 - uT) * 1.2, 1.0); }`
        : `${NOISE} varying vec2 vUv; uniform float uT, uS, uK; uniform vec3 uC; void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x) + uS; float rays = pow(vn(vec2(a * 4.2, uS * 9.0)), 3.0) * 1.9; float f = 1.0 - uT; float star = smoothstep(0.1 + rays * (0.35 + 0.75 * uT), 0.0, r - uT * 0.12) * f; float core = exp(-r * r * mix(34.0, 80.0, uT)) * f * f * 1.7; float ring = smoothstep(0.05, 0.0, abs(r - sqrt(uT) * 0.9)) * f * f * mix(0.42, 0.2, uK); gl_FragColor = vec4(uC * (star * uK + ring) + vec3(1.0,0.96,0.9) * core * uK * 1.5, 1.0); }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; if (ring) this.mesh.rotation.x = -Math.PI / 2;
  }
  fire(x: number, y: number, z: number, size: number, life: number, c: THREE.Color, k = 1) { this.mat.uniforms.uK.value = k; this.mesh.position.set(x, y, z); this.size = size; this.life = this.max = life; this.mat.uniforms.uC.value.copy(c); this.mat.uniforms.uS.value = Math.random() * 6; this.mesh.visible = true; this.mesh.scale.setScalar(size); }
  update(dt: number) { if (this.life <= 0) return; this.life -= dt; this.mat.uniforms.uT.value = 1 - Math.max(0, this.life / this.max); this.mesh.scale.setScalar(this.size); if (this.life <= 0) this.mesh.visible = false; }
}

/** Leuchtende Spur hinter Fäusten und Füßen */
export class Trail {
  readonly mesh: THREE.Mesh; private readonly pos: Float32Array; private readonly pts: { a: THREE.Vector3; b: THREE.Vector3 }[] = []; private readonly alpha: Float32Array; private fade = 0;
  static N = 12;
  constructor(color: THREE.Color) {
    const n = Trail.N; this.pos = new Float32Array(n * 6); this.alpha = new Float32Array(n * 2); const uv = new Float32Array(n * 4), idx: number[] = [];
    for (let i = 0; i < n; i++) { uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); this.pts.push({ a: V(), b: V() }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: color }, uA: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv; uniform vec3 uC; uniform float uA; void main(){ float s = 0.55 + 0.45 * sin(vUv.y * 41.0 + sin(vUv.y * 13.0) * 3.0); float a = pow(1.0 - vUv.x, 2.2) * smoothstep(0.0, 0.03, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * s * 0.7; gl_FragColor = vec4(uC * a * uA, 1.0); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  update(a: THREE.Vector3, b: THREE.Vector3, on: number, dt: number) {
    if (on > 0 && this.fade <= 0) for (const p of this.pts) { p.a.copy(a); p.b.copy(b); }
    this.fade = on > 0 ? on : Math.max(0, this.fade - dt * 7);
    this.mesh.visible = this.fade > 0.01; if (!this.mesh.visible) return;
    const last = this.pts.pop()!; last.a.copy(a); last.b.copy(b); this.pts.unshift(last);
    this.pts.forEach((p, i) => this.pos.set([p.a.x, p.a.y, p.a.z, p.b.x, p.b.y, p.b.z], i * 6));
    this.mesh.geometry.attributes.position.needsUpdate = true;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uA.value = this.fade; void this.alpha;
  }
}

/** Splitter: feste Bruchstücke mit glühenden Kanten, die auf dem Boden liegen bleiben */
class Shards {
  readonly mesh: THREE.InstancedMesh; private readonly s: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; k: number }[] = []; private readonly u = { uHeat: { value: 0 }, uHot: { value: new THREE.Color(5, 1.1, 0.12) } }; active = false; private t = 0;
  constructor(n = 220) {
    const g = new THREE.IcosahedronGeometry(1, 0); const a = g.attributes.position as THREE.BufferAttribute; const h = new Map<string, number>();
    for (let i = 0; i < a.count; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)].map((q) => q.toFixed(2)).join(); if (!h.has(k)) h.set(k, rnd(0.45, 1.2)); a.setXYZ(i, a.getX(i) * h.get(k)!, a.getY(i) * h.get(k)! * 0.7, a.getZ(i) * h.get(k)! * 0.55); } g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ color: 0x17130f, metalness: 0.9, roughness: 0.42, flatShading: true });
    m.onBeforeCompile = (s) => { s.uniforms.uHeat = this.u.uHeat; s.uniforms.uHot = this.u.uHot; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float uHeat; uniform vec3 uHot;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uHot * uHeat * smoothstep(0.1, -0.5, vL.x + vL.y * 0.6);'); };
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false;
    for (let i = 0; i < n; i++) this.s.push({ p: V(), v: V(), r: new THREE.Euler(), w: V(), k: 1 });
  }
  burst(points: THREE.Vector3[], center: THREE.Vector3, dir: number, color = 0x17130f, hot = new THREE.Color(5, 1.1, 0.12), metal = 0.9) {
    const mt = this.mesh.material as THREE.MeshStandardMaterial; mt.color.set(color); mt.metalness = metal; this.u.uHot.value.copy(hot);
    this.active = true; this.mesh.visible = true; this.t = 0; this.u.uHeat.value = 1;
    this.s.forEach((q, i) => { const p = points[i % points.length]; q.p.copy(p); q.v.copy(p).sub(center).multiplyScalar(rnd(1.6, 4)).add(V(dir * rnd(0.6, 3.4), rnd(0.4, 3), rnd(1.4))); q.r.set(rnd(3), rnd(3), rnd(3)); q.w.set(rnd(9), rnd(9), rnd(9)); q.k = rnd(0.028, 0.085); });
  }
  update(dt: number) {
    if (!this.active) return; this.t += dt; this.u.uHeat.value = Math.max(0.05, 1 - this.t * 0.4);
    this.s.forEach((q, i) => {
      q.v.y -= 11 * dt; q.p.addScaledVector(q.v, dt);
      if (q.p.y < q.k * 0.5) { q.p.y = q.k * 0.5; q.v.y = Math.abs(q.v.y) * 0.28; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.55); if (q.v.y < 0.3) q.v.y = 0; }
      q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt;
      _m.compose(q.p, _r.setFromEuler(q.r), _sc.setScalar(q.k)); this.mesh.setMatrixAt(i, _m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.active = false; this.mesh.visible = false; }
}
const _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), _sc = V();

/** Aussehen der Geschosse: Form, Größe des Lichtbilds, Farben */
const SHOTS: Record<string, { mode: number; size: [number, number]; fx: string }> = {
  glut: { mode: 0, size: [1.9, 1.15], fx: 'ember' }, lance: { mode: 1, size: [1.7, 0.5], fx: 'prism' }, orb: { mode: 2, size: [1.5, 1.5], fx: 'prism' },
  spore: { mode: 3, size: [1.5, 1.5], fx: 'mist' }, trap: { mode: 4, size: [1.5, 1.3], fx: 'mist' }, ring: { mode: 5, size: [1.5, 2.1], fx: 'klang' },
  karte: { mode: 7, size: [2.3, 0.8], fx: 'karte' }, haus: { mode: 6, size: [1, 1], fx: 'karte' },
};
const CARD_FX = ['ember', 'mond', 'turm', 'karte'];
export const shotFx = (kind: string, card?: number) => (card !== undefined ? CARD_FX[card] : (SHOTS[kind] ?? SHOTS.glut).fx);

/** Ein Geschoss als Lichtbild, je nach Art Feuerball, Lanze, Kristall, Spore, Falle oder Schallring */
class Shot {
  readonly group = new THREE.Group(); private readonly m: THREE.ShaderMaterial; used = false; private readonly gem: THREE.Mesh; private readonly caps = new THREE.Group();
  constructor() {
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uAge: { value: 1 }, uMode: { value: 0 }, uAng: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vUv; uniform vec2 uSize; uniform float uAng; void main(){ vUv = uv; vec4 o = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); vec2 q = position.xy * uSize; float c = cos(uAng), s = sin(uAng); o.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c); gl_Position = projectionMatrix * o; }',
      fragmentShader: `${NOISE} varying vec2 vUv; uniform float uTime, uAge, uMode; uniform vec3 uA, uB; void main(){ vec2 u = vUv - 0.5; vec3 c = vec3(0.0);
        if (uMode < 0.5) { vec2 p = u * vec2(3.3, 2.0); p.x -= 0.62; float tail = smoothstep(-2.2, 0.2, p.x); float n = fbm(vec2(p.x * 1.6 + uTime * 6.0, p.y * 3.2)); float r = length(vec2(p.x > 0.0 ? p.x * 1.25 : p.x * 0.36, p.y * mix(1.9, 1.0, tail))); float f = smoothstep(0.62, 0.08, r + (n - 0.5) * 0.75 * (1.1 - tail * 0.5)); float k = smoothstep(0.34, 0.0, r + (n - 0.5) * 0.3); c = uA * 0.72 * f + uB * 0.7 * k * k; }
        else if (uMode < 1.5) { vec2 p = u * 2.0; float w = smoothstep(-1.0, 0.7, p.x) * smoothstep(1.0, 0.82, p.x); float b = exp(-abs(p.y) * 7.0 / max(w, 0.02)); float k = exp(-abs(p.y) * 34.0 / max(w, 0.02)); c = (uA * b * 0.9 + uB * k) * w * (0.85 + 0.3 * vn(vec2(p.x * 9.0 - uTime * 30.0, 1.0))); }
        else if (uMode < 2.5) { float r = length(u) * 2.0, a = atan(u.y, u.x); float rays = pow(vn(vec2(a * 3.0 + uTime * 0.7, 2.0)), 3.0); c = uA * (exp(-r * 4.5) * 0.9 + rays * smoothstep(1.0, 0.1, r) * 0.35) + uB * exp(-r * 16.0) * 0.6 + mix(uA, uB, 0.5) * smoothstep(0.05, 0.0, abs(r - 0.62)) * 0.25; }
        else if (uMode < 3.5) { float r = length(u) * 2.0, n = fbm(u * 7.0 + uTime * 1.6); c = uA * smoothstep(0.62, 0.05, r + (n - 0.5) * 0.7) * 0.7 + uB * smoothstep(0.26, 0.0, r) * 0.7; }
        else if (uMode < 4.5) { vec2 p = vec2(u.x * 2.0, vUv.y); float n = fbm(vec2(p.x * 2.4, p.y * 2.6 - uTime * 0.7)); c = uA * smoothstep(1.0, 0.0, abs(p.x)) * smoothstep(0.9, 0.0, p.y) * smoothstep(0.3, 0.75, n) * (0.55 + 0.25 * sin(uTime * 5.0)); }
        else if (uMode > 6.5) { vec2 p = u * 2.0; float w = smoothstep(-1.0, 0.0, p.x) * smoothstep(0.16, -0.02, p.x); float n = vn(vec2(p.x * 7.0 + uTime * 22.0, p.y * 9.0)); c = uA * exp(-abs(p.y) * 5.5 / max(w, 0.05)) * w * (0.2 + 0.3 * n) + uA * exp(-dot(u, u) * 60.0) * 0.12; }
        else if (uMode > 5.5) { vec2 p = u * 2.0; c = uA * exp(-dot(p, p) * 3.2) * (0.14 + 0.04 * sin(uTime * 6.0)); }
        else { vec2 p = vec2(u.x * 3.2, u.y * 2.0); float r = length(p); for (int i = 0; i < 3; i++) { float o = float(i) * 0.34; vec2 q = vec2(p.x + o, p.y); float e = length(q * vec2(1.0 + 1.6 * step(0.0, -q.x), 1.0)); c += (uA * 0.55 + uB * 0.35) * smoothstep(0.11, 0.0, abs(e - (0.86 - o * 0.45))) * smoothstep(-0.25, 0.4, q.x) * (1.0 - o * 0.8); } c *= 0.85 + 0.35 * sin(uTime * 50.0); }
        gl_FragColor = vec4(c * uAge, 1.0); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.m); q.frustumCulled = false; q.renderOrder = 9;
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0xd9c4ff, roughness: 0.08, metalness: 0.1, flatShading: true, emissive: 0x6a3cc8, emissiveIntensity: 0.9 })); this.gem.scale.set(0.8, 1.35, 0.8);
    // Pilze der Nebelfalle
    const cap = new THREE.SphereGeometry(1, 14, 7, 0, 6.3, 0, 1.45), stem = new THREE.CylinderGeometry(0.16, 0.26, 1, 7), glow = new THREE.MeshStandardMaterial({ color: 0x86b52c, emissive: 0x7fd018, emissiveIntensity: 1.3, roughness: 0.6 }), pale = new THREE.MeshStandardMaterial({ color: 0xc9c2a0, roughness: 0.8 });
    for (const [x, z, h, r] of [[0, 0, 0.42, 0.15], [0.2, 0.1, 0.27, 0.1], [-0.19, 0.06, 0.3, 0.11], [0.08, -0.17, 0.33, 0.1], [-0.09, 0.2, 0.18, 0.07], [0.33, -0.06, 0.16, 0.07], [-0.34, -0.06, 0.2, 0.08]]) { const a = new THREE.Mesh(cap, glow), b = new THREE.Mesh(stem, pale); a.position.set(x, h, z); a.scale.set(r, r * 0.8, r); b.position.set(x, h / 2, z); b.scale.set(r, h, r); this.caps.add(a, b); }
    this.group.add(q, this.gem, this.caps); this.group.visible = false;
  }
  set(p: ShotView, t: number) {
    const k = SHOTS[p.kind] ?? SHOTS.glut, u = this.m.uniforms, pal = PALETTES[shotFx(p.kind, p.card)], grow = Math.min(1, p.age / 9); this.group.visible = this.used = true; this.group.position.set(p.x, p.y, 0.05);
    u.uTime.value = t; u.uMode.value = k.mode; u.uA.value.copy(pal.mid); u.uB.value.copy(pal.hot); u.uSize.value.set(k.size[0], k.size[1]).multiplyScalar(p.w * (k.mode === 1 ? 1.5 : 1.75) * (k.mode === 5 ? 1 : 0.4 + grow * 0.6));
    if (k.mode === 5) u.uSize.value.set(1.35, p.h * 1.5); if (k.mode === 4) u.uSize.value.set(1.5, 1.2); if (k.mode === 6) u.uSize.value.set(1.5, 2.3);
    u.uAng.value = k.mode === 1 ? Math.atan2(p.vy, p.vx) : k.mode === 0 || k.mode === 5 ? (p.vx < 0 ? Math.PI : 0) : 0; u.uAge.value = Math.min(1, p.left / 8);
    this.gem.visible = k.mode === 2; if (this.gem.visible) this.gem.rotation.set(t * 0.9, t * 2.1, 0.3);
    this.caps.visible = k.mode === 4; if (this.caps.visible) { this.caps.position.y = -p.y; this.caps.scale.setScalar(grow * (1 + Math.sin(t * 5) * 0.04) * Math.min(1, p.left / 10)); }
  }
}
export interface ShotView { x: number; y: number; vx: number; vy: number; w: number; h: number; kind: string; age: number; left: number; card?: number }

export class Effects {
  readonly group = new THREE.Group();
  private readonly sparks: Particles; private readonly smoke: Particles;
  private readonly bolts: Bolt[] = []; private readonly stars: Flash[] = []; private readonly rings: Flash[] = []; private readonly balls: Shot[] = [];
  readonly shards = new Shards(); readonly light: THREE.PointLight; readonly ballLight: THREE.PointLight; private lightLife = 0; private lightMax = 1; private lightPow = 0;
  readonly trails: Trail[];
  /** Säule aus Schmelze für Vareks Finisher */
  readonly pillar: THREE.Mesh; private readonly pillarMat: THREE.ShaderMaterial; readonly crack: THREE.Mesh; private readonly crackMat: THREE.ShaderMaterial;

  /** Nur vorhanden, wenn ein Kartenkämpfer auf der Bühne steht. `joker` ist der Index der Jokerkarte. */
  readonly cards: Cards | null = null;

  constructor(readonly level: number, colors: [string, string], readonly joker = 0) {
    if (joker) { this.cards = new Cards([110, 170, 230][level]); this.group.add(this.cards.mesh); }
    this.sparks = new Particles(level > 1 ? 1100 : level > 0 ? 700 : 350, true); this.smoke = new Particles(level > 0 ? 160 : 60, false);
    this.group.add(this.sparks.mesh, this.smoke.mesh, this.shards.mesh);
    for (let i = 0; i < 26; i++) { const b = new Bolt(); this.bolts.push(b); this.group.add(b.mesh); }
    for (let i = 0; i < 6; i++) { const a = new Flash(false), b = new Flash(true); this.stars.push(a); this.rings.push(b); this.group.add(a.mesh, b.mesh); }
    for (let i = 0; i < 4; i++) { const b = new Shot(); this.balls.push(b); this.group.add(b.group); }
    this.light = new THREE.PointLight(0xffffff, 0, 8, 1.7); this.ballLight = new THREE.PointLight(0xff7a22, 0, 6, 1.7); this.group.add(this.light, this.ballLight);
    this.trails = colors.map((c) => { const t = new Trail(new THREE.Color(c).multiplyScalar(1.5)); this.group.add(t.mesh); return t; });
    this.pillarMat = lavaMaterial(3.2, [0.25, -1.9], 0.42, 0.52); this.pillarMat.side = THREE.DoubleSide; this.pillarMat.transparent = true;
    this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.86, 1, 28, 12, true), this.pillarMat); this.pillar.visible = false; this.group.add(this.pillar);
    const pp = this.pillar.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < pp.count; i++) { const k = 1 + rnd(0.07); pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); }
    this.crackMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: 0 }, uA: { value: 1 }, uTime: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `${NOISE} varying vec2 vUv; uniform float uP, uA, uTime; void main(){ float x = vUv.x; float c = 0.5 + (fbm(vec2(x * 7.0, 3.0)) - 0.47) * 0.75; float d = abs(vUv.y - c); float w = 0.035 + 0.06 * vn(vec2(x * 30.0, 1.0)); float b = smoothstep(0.03, 0.0, abs(vUv.y - (c + (fract(x * 6.0) - 0.5) * 0.7 * (vn(vec2(floor(x * 6.0), 9.0)) - 0.5) * 2.0))) * 0.6; float on = smoothstep(uP, uP - 0.06, x); float g = smoothstep(w, 0.0, d) + b + smoothstep(0.4, 0.0, d) * 0.1; gl_FragColor = vec4(vec3(4.5,1.15,0.14) * g * on * uA * (0.8 + 0.3 * vn(vec2(uTime * 9.0, x * 5.0))), 1.0); }` });
    this.crack = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.crackMat); this.crack.rotation.x = -Math.PI / 2; this.crack.visible = false; this.crack.renderOrder = 5; this.group.add(this.crack);
  }

  /** Blendschutz: Jeder Blitz senkt die Stärke der nächsten. Mehrfachtreffer bleiben so lesbar. */
  private glare = 0;
  private star(x: number, y: number, z: number, size: number, life: number, c: THREE.Color, weight = 1) { const k = 1 / (1 + this.glare * 1.5); this.glare += weight; this.free(this.stars).fire(x, y, z, size * (0.55 + 0.45 * k), life, _col.copy(c).multiplyScalar(k * Math.min(1, 3 / Math.max(c.r, c.g, c.b))), k); return k; }
  private free<T extends { life: number }>(l: T[]) { return l.reduce((a, b) => (b.life < a.life ? b : a)); }
  flashLight(x: number, y: number, z: number, c: THREE.Color, power: number, life: number) { this.light.position.set(x, y, z); this.light.color.copy(c).multiplyScalar(1 / Math.max(c.r, c.g, c.b)); this.lightPow = power; this.lightLife = this.lightMax = life; }

  hit(x: number, y: number, dir: number, power: number, fx: string) {
    const p = PALETTES[fx] ?? PALETTES[''], q = this.level > 0 ? 1 : 0.5;
    // Kurzer, kleiner Lichtkern. Die Wucht tragen Funken, Staub und Hitstop, nicht ein großer Stern.
    const k = this.star(x, y, 0.32, fx ? 0.55 + power * 0.26 : 0.34 + power * 0.2, 0.07 + power * 0.02, p.mid, power / 3 + 0.35);
    const n = Math.round([0, 18, 38, 72][power] * q);
    for (let i = 0; i < n; i++) { const a = rnd(1.15), s = rnd(2, 5 + power * 2.6); this.sparks.add(x, y, 0.2, Math.cos(a) * s * dir + rnd(0.8), Math.sin(a) * s + 1.2, rnd(2.2), Math.random() < 0.4 ? p.hot : p.mid, rnd(0.01, 0.028), rnd(0.16, 0.5 + power * 0.18), 11, 2.4); }
    for (let i = 0; i < (2 + power * 3) * q; i++) this.smoke.add(x, y, 0.15, dir * rnd(0.4, 2.4), rnd(0.1, 1.2), rnd(0.7), p.smoke, rnd(0.12, 0.34), rnd(0.35, 0.8), -0.4, 3.4, 0.3);
    if (fx === 'volt') for (let i = 0; i < power + 1; i++) { const a = rnd(3.1); this.bolt(V(x, y, 0.2), V(x + Math.cos(a) * rnd(0.4, 1), y + Math.sin(a) * rnd(0.4, 0.9), rnd(0.3)), 0.16, 0.022, 0.12); }
    if (fx === 'steam') this.cloud(x, y, 0.15, power * 5, 'steam', 0.2, 1.2 + power * 0.4, 1.1, 0.3);
    if (fx === 'mist') this.cloud(x, y, 0.1, power * 3, 'mist', 0.2, 0.8, 1.2, 0.34);
    if (fx === 'klang') this.wave(x, y, 1.3 + power * 0.7);
    if (fx === 'prism') for (let i = 0; i < power + 2; i++) { const a = (i / (power + 2)) * 6.28 + rnd(0.3), l = rnd(0.5, 1) * (0.5 + power * 0.25); this.bolt(V(x, y, 0.2), V(x + Math.cos(a) * l, y + Math.sin(a) * l, 0.2 + rnd(0.2)), 0.13, 0.014, 0, i % 2 ? p.hot : p.mid); }
    this.flashLight(x, y, 1, p.mid, (3 + power * 3.2) * k, 0.1 + power * 0.03);
  }
  block(x: number, y: number, dir: number, power: number, fx: string) {
    const p = PALETTES.block; this.star(x, y, 0.34, 0.36 + power * 0.12, 0.09, p.mid, 0.5);
    for (let i = 0; i < 8 + power * 5; i++) { const a = rnd(1.5); this.sparks.add(x, y, 0.25, -Math.cos(a) * rnd(1, 4.5) * dir, Math.sin(a) * rnd(1, 4), rnd(1.6), i % 3 ? p.mid : (PALETTES[fx] ?? p).hot, rnd(0.014, 0.03), rnd(0.12, 0.34), 7, 3); }
    this.flashLight(x, y, 1, p.mid, 6, 0.12);
  }
  dust(x: number, power: number, dir = 0) { const c = PALETTES.slam.smoke; for (let i = 0; i < power * 5; i++) this.smoke.add(x + rnd(0.2), 0.08, rnd(0.25), rnd(1 + power * 0.8) + dir, rnd(0.1, 0.5), rnd(0.6), c, rnd(0.16, 0.26 + power * 0.07), rnd(0.35, 0.75), -0.25, 3.4, 0.2); }
  slam(x: number, power: number, fx = 'slam') { this.free(this.rings).fire(x, 0.03, 0, 1.6 + power * 0.8, 0.42, (PALETTES[fx] ?? PALETTES.slam).mid); this.dust(x, power + 1); for (let i = 0; i < power * 9; i++) this.sparks.add(x + rnd(0.3), 0.05, rnd(0.3), rnd(3), rnd(1, 4), rnd(1.5), PALETTES[fx]?.mid ?? PALETTES.slam.mid, rnd(0.016, 0.032), rnd(0.25, 0.6), 10, 1.5); }
  bolt(a: THREE.Vector3, b: THREE.Vector3, life: number, width = 0.03, jag = 0.16, c?: THREE.Color, smooth = false) { this.free(this.bolts).fire(a, b, life, width, jag, c, smooth); }
  ember(x: number, y: number, z: number, n: number, fx: string, spread = 0.12, up = 1.4) { const p = PALETTES[fx] ?? PALETTES.ember; for (let i = 0; i < n; i++) this.sparks.add(x + rnd(spread), y + rnd(spread), z + rnd(spread), rnd(0.7), rnd(0.2, up), rnd(0.6), i % 3 ? p.mid : p.hot, rnd(0.012, 0.028), rnd(0.25, 0.8), -0.8, 1.4); }
  splash(x: number, y: number, z: number) { this.sparks.add(x + rnd(0.08), y, z + rnd(0.08), rnd(1.5), rnd(1.2, 3.6), rnd(1.3), Math.random() < 0.4 ? PALETTES.ember.hot : PALETTES.ember.mid, rnd(0.014, 0.034), rnd(0.35, 0.9), 9.8, 0.5); }
  burst(x: number, y: number, fx: string, n: number, speed: number) { const p = PALETTES[fx] ?? PALETTES['']; for (let i = 0; i < n; i++) { const d = _d.set(rnd(), rnd(), rnd()).normalize().multiplyScalar(rnd(0.3, 1) * speed); this.sparks.add(x, y, 0.1, d.x, d.y + 0.6, d.z, i % 3 ? p.mid : p.hot, rnd(0.02, 0.05), rnd(0.3, 1), 5, 2); } const k = this.star(x, y, 0.35, 1.9, 0.24, p.mid); this.flashLight(x, y, 1.2, p.mid, 20 * k, 0.32); }

  /** Geschosse zeichnen */
  shots(list: ShotView[], t: number, dt: number) {
    this.balls.forEach((b) => (b.used = false)); this.ballLight.intensity = 0;
    list.slice(0, 4).forEach((p, i) => {
      this.balls[i].set(p, t); if (p.kind === 'karte' || p.kind === 'haus') cardShot(this, p, t, this.joker); const fx = shotFx(p.kind, p.card), c = PALETTES[fx], d = Math.sign(p.vx);
      if (Math.random() < dt * (p.kind === 'trap' || p.kind === 'haus' ? 9 : p.kind === 'orb' ? 20 : 48)) this.sparks.add(p.x - d * 0.2 + rnd(p.kind === 'trap' ? 0.35 : 0.06), p.kind === 'trap' ? 0.25 : p.y + rnd(0.14), rnd(0.12), p.vx * 0.2 + rnd(0.6), rnd(0.8) + (p.kind === 'trap' ? 0.6 : 0), rnd(0.5), c.mid, rnd(0.014, 0.034), rnd(0.2, 0.6), p.kind === 'trap' ? -0.6 : 1, 1);
      this.ballLight.position.set(p.x, p.y, 0.7); this.ballLight.color.copy(c.mid).multiplyScalar(1 / Math.max(c.mid.r, c.mid.g, c.mid.b)); this.ballLight.intensity = p.kind === 'trap' || p.kind === 'haus' ? 2.6 : 7;
    });
    this.balls.forEach((b) => (b.group.visible = b.used));
  }

  /** Dampf- oder Nebelstoß */
  cloud(x: number, y: number, z: number, n: number, fx: string, spread = 0.3, speed = 1, size = 1, a = 0.24) { const c = (PALETTES[fx] ?? PALETTES.steam).smoke; for (let i = 0; i < n * (this.level > 0 ? 1 : 0.5); i++) this.smoke.add(x + rnd(spread), y + rnd(spread), z + rnd(spread * 0.6), rnd(1.4) * speed, rnd(0.2, 1.4) * speed, rnd(0.8) * speed, c, rnd(0.18, 0.42) * size, rnd(0.45, 1.1), -0.5, 2.4, a); }
  /** Ein Funke, der langsam herabrieselt */
  fall(x: number, y: number, z: number, fx: string) { const c = PALETTES[fx] ?? PALETTES.steam; this.sparks.add(x, y, z, rnd(0.2), -0.4, rnd(0.2), c.mid, rnd(0.014, 0.03), 1.8, 0.6, 1.2); }
  /** Senkrechte Schallwelle */
  wave(x: number, y: number, size: number, fx = 'klang', life = 0.36) { this.free(this.stars).fire(x, y, 0.2, size, life, _col.copy((PALETTES[fx] ?? PALETTES.klang).mid).multiplyScalar(0.8), 0); }

  private readonly beams: (THREE.Mesh | null)[] = [null, null];
  /** Lichtstrahl von x0 nach x1. `w` 0 blendet ihn aus. */
  beam(i: number, x0: number, x1: number, y: number, w: number, t: number) {
    if (w <= 0.01) { const o = this.beams[i]; if (o) o.visible = false; return; }
    if (!this.beams[i]) {
      const bm = this.beams[i] = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uA: { value: PALETTES.prism.mid }, uB: { value: PALETTES.prism.hot } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `${NOISE} varying vec2 vUv; uniform float uTime; uniform vec3 uA, uB; void main(){ float y = abs(vUv.y - 0.5) * 2.0; float s = smoothstep(0.0, 0.03, vUv.x); float n = fbm(vec2(vUv.x * 14.0 - uTime * 16.0, vUv.y * 3.0)); float open = mix(0.25, 1.0, smoothstep(0.0, 0.12, vUv.x)); y /= open; float k = smoothstep(0.34, 0.0, y), g = smoothstep(1.0, 0.0, y + (n - 0.5) * 0.5); vec3 rb = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + vUv.y * 1.6 + vUv.x)); gl_FragColor = vec4((uA * g * 0.16 + rb * g * (1.0 - k) * 0.3 + uB * k * k * 0.3) * s, 1.0); }` })); bm.frustumCulled = false; bm.renderOrder = 9; this.group.add(bm);
    }
    const m = this.beams[i]!; m.visible = true; m.position.set((x0 + x1) / 2, y, 0.12); m.scale.set(x1 - x0, w, 1); (m.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
    this.flashLight(x0 + (x1 - x0) * 0.25, y, 1.1, PALETTES.prism.mid, 9, 0.1);
  }

  /** Einmal gebaute Requisiten der Finisher, beim Neustart ausgeblendet */
  private readonly props = new Map<string, THREE.Object3D>();
  prop<T extends THREE.Object3D>(name: string, build: () => T): T { let o = this.props.get(name); if (!o) { o = build(); this.props.set(name, o); this.group.add(o); } o.visible = true; return o as T; }

  setPillar(x: number, h: number, w: number, t: number, fade = 1) { this.pillar.visible = h > 0.02 && fade > 0.01; this.pillar.position.set(x, h / 2, 0); this.pillar.scale.set(w, Math.max(0.01, h), w); this.pillar.rotation.y = t * 1.3; this.pillarMat.uniforms.uTime.value = t; this.pillarMat.uniforms.uFade.value = fade; }
  setCrack(x0: number, x1: number, p: number, a: number, t: number) { this.crack.visible = a > 0.01 && p > 0; const d = x1 - x0; this.crack.position.set((x0 + x1) / 2, 0.022, 0); this.crack.scale.set(Math.abs(d), 1.1, 1); this.crack.rotation.z = d < 0 ? Math.PI : 0; this.crackMat.uniforms.uP.value = p * 1.06; this.crackMat.uniforms.uA.value = a; this.crackMat.uniforms.uTime.value = t; }

  /** `fast`: Lichtblitze verglühen auch in Zeitlupe zügig */
  update(dt: number, cam: THREE.Camera, t: number, fast = dt) {
    this.cards?.update(dt); this.sparks.update(dt, 0); this.smoke.update(dt, 1.8); this.shards.update(dt);
    this.glare *= Math.exp(-dt * 2.6); for (const b of this.bolts) b.update(dt, cam, t); for (const s of this.stars) s.update(fast); for (const r of this.rings) r.update(fast);
    if (this.lightLife > 0) { this.lightLife -= fast; const f = Math.max(0, this.lightLife / this.lightMax); this.light.intensity = this.lightPow * f * f; } else this.light.intensity = 0;
  }
  dispose() { this.cards?.dispose(); this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (m.material as THREE.Material).dispose(); }); }
  clear() { this.cards?.clear(); this.sparks.clear(); this.smoke.clear(); this.shards.clear(); this.pillar.visible = false; this.crack.visible = false; for (const b of this.bolts) { b.life = 0; b.mesh.visible = false; } for (const o of this.props.values()) o.visible = false; for (const b of this.beams) if (b) b.visible = false; }
}
