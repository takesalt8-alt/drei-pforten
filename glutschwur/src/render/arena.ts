import * as THREE from 'three';
import { bodyUniforms, makeMaterial } from './materials';
import { loadModel, mergeParts, type ModelFile } from './model';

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

export interface ArenaDef {
  id: string; name: string; text: string;
  fog: number; fogDensity: number;
  key: { color: number; intensity: number };
  rimR: { color: number; intensity: number };
  rimL: { color: number; intensity: number };
  sky: number; ground: number; hemi: number;
}

/** Eine Arena: feste Kulisse, Lichter und bewegte Teile */
export class Arena {
  readonly group = new THREE.Group();
  readonly u = bodyUniforms();
  private readonly mats = new Map<string, THREE.Material>();
  private readonly tick: ((t: number, dt: number) => void)[] = [];
  readonly lights: THREE.PointLight[] = [];
  /** Wo Funken aufsteigen oder spritzen */
  readonly emitters: { pos: THREE.Vector3; rate: number; kind: 'splash' | 'brazier' }[] = [];
  readonly def: ArenaDef;

  private constructor(private readonly kit: ModelFile, readonly level: number) {
    this.def = {
      id: 'giesskathedrale', name: 'Gießkathedrale', text: 'Wo einst gebetet wurde, wird gegossen',
      fog: 0x0d0a10, fogDensity: 0.048,
      key: { color: 0xffe0c0, intensity: 150 }, rimR: { color: 0xff7a2c, intensity: 3.4 }, rimL: { color: 0x5f8dff, intensity: 2.6 },
      sky: 0x4a5a80, ground: 0x6a2c10, hemi: 0.5,
    };
    this.u.uRim.value.setRGB(0, 0, 0); this.u.uRim2.value.setRGB(0, 0, 0); this.u.uGlow.value = 0.42;
  }

  static async load(level: number) { const a = new Arena(await loadModel('giesskathedrale'), level); a.build(); return a; }

  private mat(kind: string) {
    let m = this.mats.get(kind);
    if (!m) {
      m = kind === 'glass'
        ? this.stainedGlass()
        : makeMaterial(kind, this.u);
      // Kulisse dunkler und kühler als die Kämpfer, damit sie sich abheben
      if (kind === 'stone') (m as THREE.MeshStandardMaterial).color.setRGB(0.3, 0.315, 0.36);
      if (kind === 'metal') (m as THREE.MeshStandardMaterial).color.setRGB(0.6, 0.62, 0.68);
      this.mats.set(kind, m);
    }
    return m;
  }

  /** Buntglas mit Mondlicht dahinter: oben heller, fleckig, nach unten dunkel */
  private stainedGlass() {
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } },
      vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vP; void main(){ vC = color; vP = position; vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: `${NOISE} varying vec3 vC; varying vec3 vP; uniform float uTime; void main(){ float n = fbm(vP.xy * 1.7), f = fbm(vP.xy * 9.0); float cloud = fbm(vP.xy * 0.35 + uTime * 0.02); float l = (0.18 + 0.95 * n * n) * (0.7 + 0.5 * f) * mix(0.35, 1.25, smoothstep(0.0, 6.0, vP.y)) * (0.45 + cloud); vec3 c = mix(vC, vC * vec3(0.55, 0.75, 1.5), 0.45); gl_FragColor = vec4(c * l * 1.25, 1.0); }` });
    this.tick.push((t) => (m.uniforms.uTime.value = t)); return m;
  }

  /** Setzt Bauteile an mehrere Stellen: [x, y, z, Drehung°, Maßstab] */
  private put(name: string, at: [number, number, number, number?, number?][], opt: { scaleY?: number; shadow?: boolean } = {}) {
    const p = this.kit.parts.filter((q) => q.name === name);
    if (!p.length) throw new Error(`Bauteil ${name} fehlt`);
    const [{ geo, material }] = mergeParts(this.kit, p, this.level < 2, () => 'x');
    const m = new THREE.InstancedMesh(geo, this.mat(material), at.length);
    const d = new THREE.Object3D();
    at.forEach(([x, y, z, r = 0, s = 1], i) => { d.position.set(x, y, z); d.rotation.set(0, (r * Math.PI) / 180, 0); d.scale.set(s, s * (opt.scaleY ?? 1), s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.receiveShadow = opt.shadow ?? false;
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  private slab(w: number, h: number, d: number, x: number, y: number, z: number, color: string, kind = 'stone') {
    const g = new THREE.BoxGeometry(w, h, d), n = g.attributes.position.count, c = new THREE.Color(color);
    const col = new Float32Array(n * 3), bake = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); bake.set([150, 128, 0, 255], i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('bake', new THREE.BufferAttribute(bake, 4, true));
    const m = new THREE.Mesh(g, this.mat(kind)); m.position.set(x, y, z); this.group.add(m); return m;
  }

  private point(color: number, intensity: number, x: number, y: number, z: number, dist: number, flicker = 0) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); this.group.add(l); this.lights.push(l);
    if (flicker) this.tick.push((t) => { l.intensity = intensity * (1 + flicker * (Math.sin(t * 11.3 + x) * 0.4 + Math.sin(t * 23.1 + x * 3) * 0.3 + Math.sin(t * 5.7) * 0.3)); });
    return l;
  }

  private build() {
    const hi = this.level >= 2;
    // Boden: im Wechsel gedrehte Platten, dahinter ein Streifen Gitter über der Schmelze
    const tiles: Record<string, [number, number, number, number][]> = { floor_a: [], floor_b: [], floor_c: [], floor_grate: [] };
    for (let iz = 0; iz < 6; iz++) for (let ix = -7; ix <= 7; ix++) {
      const x = ix * 2, z = 4 - iz * 2, k = (ix * 7 + iz * 13 + 91) % 11;
      if (iz === 3 && Math.abs(ix) !== 7) tiles.floor_grate.push([x, 0, z, 0]);
      else tiles[k < 5 ? 'floor_a' : k < 8 ? 'floor_b' : 'floor_c'].push([x, 0, z, ((ix * 5 + iz * 3 + 40) % 4) * 90]);
    }
    for (const [n, l] of Object.entries(tiles)) this.put(n, l, { shadow: true });
    const lava = lavaMaterial(9, [0.02, 0.05], 0.9, 0.42);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(30, 2.4), lava);
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, -0.32, -2); this.group.add(pool);
    this.tick.push((t) => (lava.uniforms.uTime.value = t));

    // Rückwand mit Fenstern, Pfeilern und Bögen
    this.slab(34, 14, 1, 0, 6, -8.7, '#38342f');
    this.slab(1, 14, 16, -14.6, 6, -2, '#2c2926'); this.slab(1, 14, 16, 14.6, 6, -2, '#2c2926');
    const px = [-9, -3, 3, 9].map((x) => [x, 0, -6.6, 0, 0.8] as [number, number, number, number, number]);
    this.put('pillar', px); this.put('pillar_bands', px);
    this.put('arch', [[-6, 7.2, -6.6], [0, 7.2, -6.6], [6, 7.2, -6.6], [-12, 7.2, -6.6], [12, 7.2, -6.6]]);
    const win: [number, number, number, number, number][] = [[-6, 0.9, -8.1, 0, 0.86], [0, 2.3, -8.1, 0, 0.86], [6, 0.9, -8.1, 0, 0.86], [-12, 0.9, -8.1, 0, 0.86], [12, 0.9, -8.1, 0, 0.86]];
    for (const n of ['window_frame', 'window_lead', 'window_glass_ember', 'window_glass_amber', 'window_glass_night']) this.put(n, win);

    // Hochofen-Altar in der Mitte
    for (const n of ['altar_stone', 'altar_iron', 'altar_glow']) this.put(n, [[0, 0, -6.3, 0, 1]]);
    this.point(0xff8a48, 15, 0, 1.4, -4.2, 9, 0.12);

    // Wächter
    this.put('guardian', [[-6.1, 0, -5.4, 14, 0.95], [10.4, 0, -5.2, -18, 0.95]]);

    // Gießpfanne: kippt langsam, der Strahl fällt ins Gitter
    const lx = 5.7, lz = -4.5, ly = 6.5;
    const pivot = new THREE.Group(); pivot.position.set(lx, ly - 3, lz); this.group.add(pivot);
    for (const n of ['ladle_body', 'ladle_melt']) { const m = this.put(n, [[0, 3, 0]]); this.group.remove(m); pivot.add(m); }
    this.put('ladle_yoke', [[lx, ly, lz]]);
    const stream = lavaMaterial(3, [0, 2.6], 0.42, 0.36);
    const sg = new THREE.CylinderGeometry(0.075, 0.05, 1, 10, 1, true); const sm = new THREE.Mesh(sg, stream); this.group.add(sm);
    const spout = new THREE.Vector3();
    this.tick.push((t) => {
      const a = 0.34 + Math.sin(t * 0.35) * 0.035; pivot.rotation.x = a;
      spout.set(lx, ly - 3 + Math.cos(a) - 1.8 * Math.sin(a), lz + Math.sin(a) + 1.8 * Math.cos(a));
      const h = spout.y + 0.3; sm.position.set(spout.x, spout.y - h / 2, spout.z); sm.scale.set(1 + Math.sin(t * 9) * 0.08, h, 1 + Math.cos(t * 7) * 0.08);
      stream.uniforms.uTime.value = t;
    });
    this.point(0xff8a48, 15, lx, 1.3, -1.9, 8, 0.18);
    this.emitters.push({ pos: new THREE.Vector3(lx, 0.02, -2.4), rate: 34, kind: 'splash' });

    // Zahnräder an der Wand links
    const gear = (name: string, x: number, y: number, z: number, sp: number, ph: number) => { const m = this.put(name, [[0, 0, 0]]); this.group.remove(m); const g = new THREE.Group(); g.position.set(x, y, z); g.add(m); this.group.add(g); this.tick.push((t) => (g.rotation.z = ph + t * sp)); };
    gear('gear_large', -9.9, 3.1, -5.5, 0.16, 0); gear('gear_small', -8.1, 4.14, -5.5, -0.36, 0.1); gear('gear_large', 12.6, 3.4, -5.6, -0.14, 0.3);

    // Kohlebecken mit Flammen
    const br: [number, number, number][] = [[-3.3, 0, -3.9], [2.7, 0, -4.1], [-9.2, 0, -3.8], [9.0, 0, -3.8]];
    this.put('brazier', br); this.put('brazier_coals', br);
    br.forEach(([x, , z], i) => { this.flame(x, 1.62, z, 0.62, i); this.emitters.push({ pos: new THREE.Vector3(x, 1.45, z), rate: 3.2, kind: 'brazier' }); if (hi || i < 2) this.point(0xff9a55, 8, x, 1.9, z + 0.3, 6, 0.3); });

    // Ketten, Leuchter, Glocke, Rohre, Schutt
    const links: [number, number, number, number][] = [];
    for (const [x, z, y0] of [[-4.5, -3.4, 2.3], [7.6, -4.0, 1.7], [lx, lz, ly + 0.2], [-0.02, -4.4, 5.3], [-11, -4.2, 1.2]]) for (let i = 0; i < 44 && y0 + i * 0.15 < 8.4; i++) links.push([x, y0 + i * 0.15, z, (i % 2) * 90]);
    this.put('chain_link', links);
    for (const n of ['chandelier', 'chandelier_candles', 'chandelier_flames']) this.put(n, [[0, 5.3, -4.4]]);
    this.put('bell', [[-4.5, 2.35, -3.4, 0, 0.55]]); this.put('bell_clapper', [[-4.5, 2.35, -3.4, 0, 0.55]]);
    this.put('pipe_straight', [[-12.8, 0.6, -7.3], [-10.8, 0.6, -7.3], [4.4, 0.45, -7.4], [6.4, 0.45, -7.4], [11, 4.6, -7.3], [13, 4.6, -7.3]]);
    this.put('pipe_valve', [[7.7, 0.45, -7.4]]); this.put('valve_wheel', [[7.7, 0.45, -6.85]]);
    this.put('rubble', [[-8, 0, -5.6, 30, 0.8], [3.9, 0, -5.4, 120, 0.55], [13, 0, -4, 200, 1], [-12.6, 0, -4.2, 80, 1]]);

    this.shafts(); if (this.level > 0) this.mist(); this.dust();
  }

  /** Lichtbahnen, die schräg durch die Fenster fallen */
  private shafts() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(0.32, 0.42, 0.72) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NOISE} varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uCol;
        void main(){ float e = smoothstep(0.0,0.35,vUv.x) * smoothstep(1.0,0.65,vUv.x); float n = 0.45 + 0.9 * fbm(vec2(vUv.x * 7.0, vUv.y * 1.2 - uTime * 0.03)); float d = 0.55 + 0.6 * fbm(vW.xy * 1.3 + uTime * vec2(0.05,-0.08));
          gl_FragColor = vec4(uCol * e * n * d * smoothstep(0.0, 0.3, vUv.y) * (0.35 + vUv.y * 0.65) * 0.30, 1.0); }`,
    });
    for (const x of [-12, -6, 0, 6, 12]) for (const o of [0, 1]) {
      const g = new THREE.PlaneGeometry(2.1, 9.4); const m = new THREE.Mesh(g, mat);
      m.position.set(x + 1.2 + o * 0.5, 2.6, -5.0 + o * 0.7); m.rotation.set(-0.62, 0, 0.22); m.renderOrder = 3; this.group.add(m);
    }
    this.tick.push((t) => (mat.uniforms.uTime.value = t));
  }

  /** Bodennebel */
  private mist() {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${NOISE} varying vec2 vUv; varying vec3 vW; uniform float uTime;
        void main(){ float n = fbm(vW.xy * vec2(0.55, 1.1) + vec2(uTime * 0.09 + vW.z, 0.0)); float a = smoothstep(0.35, 0.85, n) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
          vec3 c = mix(vec3(0.05,0.055,0.085), vec3(0.22,0.085,0.03), smoothstep(5.0, 0.0, abs(vW.x - 5.7)) * 0.8 + smoothstep(3.0, 0.0, abs(vW.x)) * 0.5); gl_FragColor = vec4(c, a * 0.55); }`,
    });
    for (const z of [-5.0, -3.2, -1.3]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 1.7), mat); m.position.set(0, 0.75, z); m.renderOrder = 2; this.group.add(m); }
    this.tick.push((t) => (mat.uniforms.uTime.value = t));
  }

  /** Schwebende Glut, komplett auf der Grafikkarte */
  private dust() {
    const n = this.level > 0 ? 240 : 90, p = new Float32Array(n * 3), s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * 24, Math.random() * 6, -6 + Math.random() * 9], i * 3); s.set([Math.random(), 0.4 + Math.random()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 2));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute vec2 seed; varying float vA; uniform float uTime, uPx; void main(){ vec3 q = position; float t = uTime * (0.12 + seed.y * 0.2) + seed.x * 20.0; q.y = mod(q.y + t, 6.0); q.x += sin(t * 2.1 + seed.x * 40.0) * 0.45; q.z += cos(t * 1.7 + seed.x * 30.0) * 0.3;
        vA = smoothstep(0.0, 0.8, q.y) * smoothstep(6.0, 3.5, q.y) * (0.4 + 0.6 * sin(uTime * 6.0 * seed.y + seed.x * 50.0)); vec4 v = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (9.0 + 14.0 * seed.x) / -v.z; }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(3.0,0.95,0.2) * max(vA, 0.0) * smoothstep(0.5, 0.0, d), 1.0); }' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.group.add(pts);
    this.tick.push((t) => { m.uniforms.uTime.value = t; m.uniforms.uPx.value = window.innerHeight / 420; });
  }

  private flames: THREE.ShaderMaterial | null = null;
  private flame(x: number, y: number, z: number, s: number, seed: number) {
    if (!this.flames) {
      this.flames = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
        vertexShader: 'varying vec2 vUv; varying float vS; void main(){ vUv = uv; vec4 o = modelMatrix * vec4(0.0,0.0,0.0,1.0); vS = o.x * 1.7; vec4 v = viewMatrix * o; v.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * v; }',
        fragmentShader: `${NOISE} varying vec2 vUv; varying float vS; uniform float uTime; void main(){ vec2 p = vUv; float t = uTime * 1.6 + vS; float n = fbm(vec2(p.x * 3.4 + vS, p.y * 2.4 - t * 1.5)); float w = (p.x - 0.5) * 2.0 + (n - 0.5) * 1.1 * p.y;
          float f = smoothstep(0.75 * (1.0 - p.y) + 0.06, 0.0, abs(w)) * smoothstep(0.0, 0.12, p.y) * smoothstep(1.0, 0.35, p.y + (n - 0.5) * 0.8);
          gl_FragColor = vec4(mix(vec3(1.6,0.28,0.03), vec3(3.4,1.7,0.5), f * f) * f, 1.0); }` });
      this.tick.push((t) => (this.flames!.uniforms.uTime.value = t));
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.flames); m.position.set(x, y + 0.12, z); m.scale.set(s * 1.25, s * 1.7, 1); m.frustumCulled = false; m.renderOrder = 4; this.group.add(m); void seed;
  }

  update(t: number, dt: number) { for (const f of this.tick) f(t, dt); }
}
