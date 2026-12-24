import * as THREE from 'three';
import type { ArenaDef } from '../data/arenas';
import { bodyUniforms, makeMaterial } from './materials';
import { mergeParts, type ModelFile } from './model';

export const NOISE = /* glsl */ `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, r = 0.0; for (int i = 0; i < 4; i++) { r += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return r; }`;

/** Schmelze: fließendes Rauschen mit dunkler Kruste */
export function lavaMaterial(scale: number, speed: [number, number], gain = 1, crust = 0.5) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: gain }, uFade: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `${NOISE} varying vec2 vUv; varying vec3 vP; uniform float uTime, uGain, uFade;
      void main(){ vec2 p = vUv * vec2(${scale.toFixed(2)}, ${scale.toFixed(2)}) + uTime * vec2(${speed[0].toFixed(3)}, ${speed[1].toFixed(3)});
        float n = fbm(p + fbm(p * 1.7) * 1.2); float c = smoothstep(${(crust - 0.18).toFixed(2)}, ${(crust + 0.22).toFixed(2)}, n);
        vec3 col = mix(vec3(0.10,0.012,0.002), vec3(2.6,0.62,0.07), c) + vec3(3.0,1.9,0.6) * smoothstep(0.62, 0.85, n);
        gl_FragColor = vec4(col * uGain, uFade); }`,
  });
}

export interface Emitter { pos: THREE.Vector3; rate: number; kind: 'splash' | 'brazier' | 'smoke'; fx?: string }
type RGB = [number, number, number];

/** Grundlage aller Arenen: Bauteile setzen, Lichter, Nebel, schwebende Teilchen. Die Kulissen selbst stehen in arenas/. */
export abstract class Arena {
  readonly group = new THREE.Group();
  readonly u = bodyUniforms();
  private readonly mats = new Map<string, THREE.Material>();
  protected readonly tick: ((t: number, dt: number) => void)[] = [];
  readonly lights: THREE.PointLight[] = [];
  /** Wo Funken aufsteigen, spritzen oder Rauch quillt */
  readonly emitters: Emitter[] = [];
  /** Blitzlicht 0..1 und Stärke des nächsten Donners, liest die Stage aus */
  flash = 0; thunder = 0;
  /** Grundfarbe je Material, damit sich die Kämpfer von der Kulisse abheben */
  protected tint: Record<string, RGB> = {};

  constructor(readonly def: ArenaDef, protected readonly kit: ModelFile, readonly level: number) {
    this.u.uRim.value.setRGB(0, 0, 0); this.u.uRim2.value.setRGB(0, 0, 0); this.u.uGlow.value = def.glow ?? 0.42;
  }
  abstract build(): void;

  protected special(_kind: string): THREE.Material | null { return null; }
  protected mat(kind: string) {
    let m = this.mats.get(kind);
    if (!m) {
      m = this.special(kind) ?? makeMaterial(kind, this.u);
      const c = this.tint[kind]; if (c && 'color' in m) (m as THREE.MeshStandardMaterial).color.setRGB(...c);
      this.mats.set(kind, m);
    }
    return m;
  }

  /** Setzt Bauteile an mehrere Stellen: [x, y, z, Drehung°, Maßstab] */
  protected put(name: string, at: [number, number, number, number?, number?][], opt: { scaleY?: number; shadow?: boolean; into?: THREE.Object3D } = {}) {
    const p = this.kit.parts.filter((q) => q.name === name);
    if (!p.length) throw new Error(`Bauteil ${name} fehlt`);
    const [{ geo, material }] = mergeParts(this.kit, p, this.level < 2, () => 'x');
    const m = new THREE.InstancedMesh(geo, this.mat(material), at.length);
    const d = new THREE.Object3D();
    at.forEach(([x, y, z, r = 0, s = 1], i) => { d.position.set(x, y, z); d.rotation.set(0, (r * Math.PI) / 180, 0); d.scale.set(s, s * (opt.scaleY ?? 1), s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.receiveShadow = opt.shadow ?? false;
    m.frustumCulled = false;
    (opt.into ?? this.group).add(m);
    return m;
  }
  protected has(name: string) { return this.kit.parts.some((q) => q.name === name); }

  protected slab(w: number, h: number, d: number, x: number, y: number, z: number, color: string, kind = 'stone') {
    const g = new THREE.BoxGeometry(w, h, d), n = g.attributes.position.count, c = new THREE.Color(color);
    const col = new Float32Array(n * 3), bake = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); bake.set([150, 128, 0, 255], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('bake', new THREE.BufferAttribute(bake, 4, true));
    const m = new THREE.Mesh(g, this.mat(kind)); m.position.set(x, y, z); this.group.add(m); return m;
  }

  protected point(color: number, intensity: number, x: number, y: number, z: number, dist: number, flicker = 0) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); this.group.add(l); this.lights.push(l);
    if (flicker) this.tick.push((t) => { l.intensity = intensity * (1 + flicker * (Math.sin(t * 11.3 + x) * 0.4 + Math.sin(t * 23.1 + x * 3) * 0.3 + Math.sin(t * 5.7) * 0.3)); });
    return l;
  }

  /** Lichtbahnen, die schräg durch die Fenster fallen */
  protected shafts(col: RGB, at: [number, number, number][], size: [number, number] = [2.1, 9.4], rot: [number, number, number] = [-0.62, 0, 0.22], gain = 0.3) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(...col) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NOISE} varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uCol;
        void main(){ float e = smoothstep(0.0,0.35,vUv.x) * smoothstep(1.0,0.65,vUv.x); float n = 0.45 + 0.9 * fbm(vec2(vUv.x * 7.0, vUv.y * 1.2 - uTime * 0.03)); float d = 0.55 + 0.6 * fbm(vW.xy * 1.3 + uTime * vec2(0.05,-0.08));
          gl_FragColor = vec4(uCol * e * n * d * smoothstep(0.0, 0.3, vUv.y) * (0.35 + vUv.y * 0.65) * ${gain.toFixed(3)}, 1.0); }`,
    });
    const g = new THREE.PlaneGeometry(...size);
    for (const p of at) { const m = new THREE.Mesh(g, mat); m.position.set(...p); m.rotation.set(...rot); m.renderOrder = 3; this.group.add(m); }
    this.tick.push((t) => (mat.uniforms.uTime.value = t));
  }

  /** Bodennebel. `glow` ist ein GLSL-Ausdruck für warm beleuchtete Stellen. */
  protected mist(cool: RGB, warm: RGB, glow: string, zs = [-5.0, -3.2, -1.3], height = 1.7, alpha = 0.55, drift = 0.09) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NOISE} varying vec2 vUv; varying vec3 vW; uniform float uTime;
        void main(){ float n = fbm(vW.xy * vec2(0.55, 1.1) + vec2(uTime * ${drift.toFixed(3)} + vW.z, 0.0)); float a = smoothstep(0.35, 0.85, n) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
          vec3 c = mix(vec3(${cool.join(',')}), vec3(${warm.join(',')}), clamp(${glow}, 0.0, 1.0)); gl_FragColor = vec4(c, a * ${alpha.toFixed(3)}); }`,
    });
    for (const z of zs) { const m = new THREE.Mesh(new THREE.PlaneGeometry(30, height), mat); m.position.set(0, height * 0.44, z); m.renderOrder = 2; this.group.add(m); }
    this.tick.push((t) => (mat.uniforms.uTime.value = t));
  }

  /** Schwebende Teilchen, komplett auf der Grafikkarte: Glut steigt, Sporen treiben */
  protected dust(col: RGB = [3, 0.95, 0.2], amount = 1, rise = 1, size = 1) {
    const n = Math.round((this.level > 0 ? 240 : 90) * amount), p = new Float32Array(n * 3), s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * 24, Math.random() * 6, -6 + Math.random() * 9], i * 3); s.set([Math.random(), 0.4 + Math.random()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 2));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute vec2 seed; varying float vA; uniform float uTime, uPx; void main(){ vec3 q = position; float t = uTime * (0.12 + seed.y * 0.2) * ${rise.toFixed(2)} + seed.x * 20.0; q.y = mod(q.y + t, 6.0); q.x += sin(t * 2.1 + seed.x * 40.0) * 0.45; q.z += cos(t * 1.7 + seed.x * 30.0) * 0.3;
        vA = smoothstep(0.0, 0.8, q.y) * smoothstep(6.0, 3.5, q.y) * (0.4 + 0.6 * sin(uTime * 6.0 * seed.y + seed.x * 50.0)); vec4 v = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (9.0 + 14.0 * seed.x) * ${size.toFixed(2)} / -v.z; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(${col.map((q) => q.toFixed(2)).join(',')}) * max(vA, 0.0) * smoothstep(0.5, 0.0, d), 1.0); }` });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.group.add(pts);
    this.tick.push((t) => { m.uniforms.uTime.value = t; m.uniforms.uPx.value = window.innerHeight / 420; });
  }

  private flames: THREE.ShaderMaterial | null = null;
  protected flame(x: number, y: number, z: number, s: number) {
    if (!this.flames) {
      this.flames = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
        vertexShader: 'varying vec2 vUv; varying float vS; void main(){ vUv = uv; vec4 o = modelMatrix * vec4(0.0,0.0,0.0,1.0); vS = o.x * 1.7; vec4 v = viewMatrix * o; v.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * v; }',
        fragmentShader: `${NOISE} varying vec2 vUv; varying float vS; uniform float uTime; void main(){ vec2 p = vUv; float t = uTime * 1.6 + vS; float n = fbm(vec2(p.x * 3.4 + vS, p.y * 2.4 - t * 1.5)); float w = (p.x - 0.5) * 2.0 + (n - 0.5) * 1.1 * p.y;
          float f = smoothstep(0.75 * (1.0 - p.y) + 0.06, 0.0, abs(w)) * smoothstep(0.0, 0.12, p.y) * smoothstep(1.0, 0.35, p.y + (n - 0.5) * 0.8);
          gl_FragColor = vec4(mix(vec3(1.6,0.28,0.03), vec3(3.4,1.7,0.5), f * f) * f, 1.0); }` });
      this.tick.push((t) => (this.flames!.uniforms.uTime.value = t));
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.flames); m.position.set(x, y + 0.12, z); m.scale.set(s * 1.25, s * 1.7, 1); m.frustumCulled = false; m.renderOrder = 4; this.group.add(m);
  }

  update(t: number, dt: number) { for (const f of this.tick) f(t, dt); }
  dispose() { this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose(); }); }
}
