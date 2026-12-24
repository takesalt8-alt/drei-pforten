import * as THREE from 'three';
import { Arena, NOISE } from '../arena';

type At = [number, number, number, number?, number?];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Sturmdeck: ein Schiff im Dauergewitter. Regen, schwankender Horizont, und der Fänger holt die Blitze vom Himmel. */
export class Sturmdeck extends Arena {
  protected tint = { wood: [0.42, 0.44, 0.48], metal: [0.55, 0.6, 0.68], stone: [0.2, 0.235, 0.29], cloth: [0.5, 0.52, 0.58], copper: [0.75, 0.72, 0.68] } as Record<string, [number, number, number]>;
  private next = 3; private left = 0;

  build() {
    const hi = this.level >= 2;
    // Nasses Holz spiegelt das Licht
    const wood = this.mat('wood') as THREE.MeshStandardMaterial; wood.roughness = 0.42;
    const tiles: Record<string, At[]> = { deck_a: [], deck_b: [], deck_c: [], deck_grate: [] };
    for (let iz = 0; iz < 5; iz++) for (let ix = -7; ix <= 7; ix++) { const k = (ix * 5 + iz * 7 + 91) % 10; tiles[iz === 3 && (ix === -4 || ix === 3) ? 'deck_grate' : k < 5 ? 'deck_a' : k < 8 ? 'deck_b' : 'deck_c'].push([ix * 2, 0, 4 - iz * 2, k % 2 ? 180 : 0]); }
    for (const [n, l] of Object.entries(tiles)) if (l.length) this.put(n, l, { shadow: true });
    // Unter den Gittern glimmt der Kessel des Schiffs
    for (const x of [-8, 6]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.5, 0.1) })); g.rotation.x = -Math.PI / 2; g.position.set(x, -0.5, -2); this.group.add(g); this.emitters.push({ pos: V(x, 0.1, -2), rate: 2.4, kind: 'smoke' }); }

    // Alles hinter der Reling schwankt gegen das Deck
    const far = new THREE.Group(); this.group.add(far); this.tick.push((t) => { far.rotation.z = Math.sin(t * 0.42) * 0.028; far.position.y = Math.sin(t * 0.31) * 0.35; });
    this.sky(far); this.sea(far);
    const rock = (n: string, at: At[]) => this.put(n, at, { into: far });
    rock('rock_a', [[-13, -4, -13, 30, 1.2], [15, -4, -12, 200, 1.4], [3.5, -4, -17, 90, 1.1]]); rock('rock_b', [[-6.5, -5, -18, 0, 1.3], [9.5, -5, -20, 120, 1.5], [21, -5, -19, 60, 1.6], [-20, -5, -19, 240, 1.5]]);

    // Reling, Spanten, Mast mit Segel
    const rail: At[] = []; for (let i = -7; i <= 7; i++) rail.push([i * 2, 0, -5]); this.put('rail', rail); this.put('rail_iron', rail);
    for (const n of ['rib', 'rib_iron']) this.put(n, [[-10.6, -0.4, -5.2, 0, 0.9], [11.4, -0.4, -5.2, 180, 0.9]]);
    for (const n of ['mast', 'mast_iron']) this.put(n, [[-2.7, 0, -4.1, 0, 0.92]]);
    const sail = new THREE.Group(); sail.position.set(-2.7, 7.19, -3.64); sail.scale.setScalar(0.92); this.group.add(sail); this.put('sail', [[0, 0, 0]], { into: sail }); this.tick.push((t) => { sail.rotation.x = -0.09 + Math.sin(t * 1.3) * 0.04 + Math.sin(t * 3.1) * 0.012; });
    this.put('shrouds', [[-6.0, 0, -4.7, 0, 1], [0.8, 0, -4.7, 180, 1]]);

    // Blitzfänger rechts, Galionsfigur links außen, Schornstein
    for (const n of ['catcher', 'catcher_coil', 'catcher_glow']) this.put(n, [[4.6, 0, -4.0]]);
    this.put('figurehead', [[-7.9, 0, -4.0, 24, 0.95]]);
    for (const n of ['funnel', 'funnel_band']) this.put(n, [[9.2, 0, -4.4]]); this.emitters.push({ pos: V(9.2, 5.6, -4.4), rate: 7, kind: 'smoke' });
    for (const n of ['winch', 'winch_iron']) this.put(n, [[1.5, 0, -3.7, 10, 0.9]]); for (const n of ['crates', 'crates_iron']) this.put(n, [[-5.2, 0, -3.5, -14, 0.9], [12, 0, -3, 40, 1]]);
    for (const n of ['helm', 'helm_iron']) this.put(n, [[-10.6, 0, -2.9, 30, 1]]); this.put('rope', [[2.9, 0, -3.1, 0, 1], [-3.7, 0, -3.2, 80, 0.9], [7.4, 0, -3.0, 30, 1.1]]);
    const lamps: At[] = [[-4.0, 0, -4.5], [2.9, 0, -4.6], [7.1, 0, -4.4], [-9.3, 0, -4.4]]; for (const n of ['lantern', 'lantern_glow']) this.put(n, lamps);
    lamps.forEach(([x, , z], i) => { if (i < 2 || hi) this.point(0xffa64a, 9, x + 0.52, 1.6, z + 0.45, 6.5, 0.16); });
    const coil = this.point(0x7fc4ff, 6, 4.6, 3.6, -3.2, 9); this.tick.push((t) => (coil.intensity = 5 + Math.random() * 3 + this.flash * 60 + Math.sin(t * 9) * 1));

    this.rain(); this.storm(); if (this.level > 0) this.mist([0.07, 0.1, 0.14], [0.2, 0.11, 0.04], 'smoothstep(2.6, 0.0, abs(vW.x + 4.0)) * 0.5 + smoothstep(2.6, 0.0, abs(vW.x - 2.9)) * 0.5', [-4.4, -1.6], 1.5, 0.42, 0.5);
  }

  private sky(g: THREE.Object3D) {
    const m = new THREE.ShaderMaterial({ depthWrite: false, uniforms: { uTime: { value: 0 }, uF: { value: 0 }, uX: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `${NOISE} varying vec2 vUv; uniform float uTime, uF, uX; void main(){ vec2 p = vec2(vUv.x * 7.0 + uTime * 0.05, vUv.y * 3.4); float a = fbm(p + fbm(p * 1.6 + uTime * 0.03) * 1.4), b = fbm(p * 2.7 - uTime * 0.07);
        float h = smoothstep(0.22, 0.75, vUv.y); vec3 c = mix(vec3(0.075, 0.115, 0.15), vec3(0.012, 0.018, 0.032), h); c += vec3(0.05, 0.075, 0.105) * smoothstep(0.42, 0.8, a) * (1.0 - h * 0.4) + vec3(0.03, 0.05, 0.075) * smoothstep(0.5, 0.9, b); c *= mix(1.0, 0.45, smoothstep(0.55, 0.3, a));
        float d = length((vUv - vec2(uX, 0.62)) * vec2(3.0, 1.6)); c += vec3(0.75, 0.95, 1.5) * uF * (smoothstep(0.75, 0.0, d) * (0.35 + a) + 0.05); gl_FragColor = vec4(c, 1.0); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(110, 46), m); q.position.set(0, 9, -34); q.renderOrder = -5; g.add(q); this.tick.push((t) => { m.uniforms.uTime.value = t; m.uniforms.uF.value = this.flash; m.uniforms.uX.value = this.skyX; });
  }
  private skyX = 0.5;

  /** Hohe See: Wellenkämme mit Gischt, läuft unter dem Schiff durch */
  private sea(g: THREE.Object3D) {
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uF: { value: 0 } }, vertexShader: `${NOISE} varying vec2 vP; varying float vH; uniform float uTime; void main(){ vec3 p = position; vP = p.xy; float h = sin(p.x * 0.34 + uTime * 0.9) * 0.75 + sin(p.x * 0.21 - p.y * 0.42 + uTime * 0.7) * 0.9 + vn(p.xy * 0.5 + uTime * 0.4) * 0.9; vH = h; p.z += h; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `${NOISE} varying vec2 vP; varying float vH; uniform float uTime, uF; void main(){ float n = fbm(vP * 0.9 + uTime * vec2(0.3, 0.15)), f = fbm(vP * vec2(2.2, 4.0) - uTime * 0.4); vec3 c = mix(vec3(0.006, 0.014, 0.022), vec3(0.035, 0.07, 0.09), smoothstep(-0.6, 1.9, vH) * n * 1.6); c += vec3(0.24, 0.3, 0.34) * smoothstep(1.0, 2.1, vH + f * 1.0) * smoothstep(0.42, 0.7, f); float far = smoothstep(4.0, 22.0, vP.y + 10.0); c = mix(c, vec3(0.055, 0.085, 0.115), far * 0.75); gl_FragColor = vec4(c * (1.0 + uF * 3.0), 1.0); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(100, 28, 90, 26), m); q.rotation.x = -Math.PI / 2; q.position.set(0, -3.6, -20); g.add(q); this.tick.push((t) => { m.uniforms.uTime.value = t; m.uniforms.uF.value = this.flash; });
  }

  /** Regen als Striche und kleine Aufschläge auf dem Deck, beides rechnet die Grafikkarte */
  private rain() {
    const n = [260, 700, 1300][this.level], p = new Float32Array(n * 6), e = new Float32Array(n * 2), s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 26, y = Math.random() * 9, z = -9 + Math.random() * 13, r = Math.random(); p.set([x, y, z, x, y, z], i * 6); e.set([0, 1], i * 2); s.set([r, r], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    const u = { uTime: { value: 0 }, uF: { value: 0 } };
    const l = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute float end, seed; varying float vA; uniform float uTime; void main(){ vec3 q = position; float v = 13.0 + seed * 6.0; q.y = mod(q.y - uTime * v, 9.0); q.x += (9.0 - q.y) * 0.16 - 0.7; q.y += end * (0.3 + seed * 0.34); q.x -= end * 0.07; vA = (1.0 - end) * (0.35 + 0.65 * seed); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }', fragmentShader: 'varying float vA; uniform float uF; void main(){ gl_FragColor = vec4(vec3(0.24, 0.32, 0.42) * vA * (1.0 + uF * 3.0), 1.0); }' }));
    l.frustumCulled = false; l.renderOrder = 7; this.group.add(l);
    const k = [50, 130, 240][this.level], q = new Float32Array(k * 3); for (let i = 0; i < k; i++) q.set([(Math.random() - 0.5) * 22, 0.025, -4.6 + Math.random() * 8], i * 3);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(q, 3)); const px = { value: 1 };
    const sp = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, uPx: px }, vertexShader: 'varying float vL; uniform float uTime, uPx; void main(){ float s = fract(sin(dot(position.xz, vec2(12.98, 78.23))) * 43758.5); float c = uTime * 2.6 + s * 9.0; vL = fract(c); vec3 q = position; q.x += (fract(floor(c) * 0.37 + s) - 0.5) * 3.0; vec4 v = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * 34.0 * (0.3 + vL) / -v.z; }', fragmentShader: 'varying float vL; void main(){ vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, 5.0); float r = length(p); float a = smoothstep(0.22, 0.0, abs(r - vL * 0.85)) * (1.0 - vL); gl_FragColor = vec4(vec3(0.3, 0.38, 0.48) * a, 1.0); }' }));
    sp.frustumCulled = false; sp.renderOrder = 5; this.group.add(sp); this.tick.push((t) => { u.uTime.value = t; u.uF.value = this.flash; px.value = window.innerHeight / 420; });
  }

  /** Alle paar Sekunden schlägt es ein: Himmel hell, Blitz in den Fänger, Donner */
  private storm() {
    const N = 22, pos = new Float32Array(N * 6), idx: number[] = []; for (let i = 1; i < N; i++) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 7, 10), transparent: true, side: THREE.DoubleSide, fog: false }), b = new THREE.Mesh(g, m); b.frustumCulled = false; b.visible = false; this.group.add(b);
    this.tick.push((t, dt) => {
      if (t < 0.01) this.next = 3; if (this.next - t > 14) this.next = t + 3;
      if (t > this.next) {
        this.next = t + 5 + Math.random() * 7; this.left = 0.5; const near = Math.random() < 0.6; this.skyX = near ? 0.56 : Math.random(); this.thunder = near ? 1 : 0.55; b.visible = near;
        const x0 = 4.6 + (Math.random() - 0.5) * 5, y0 = 15; let j = 0; for (let i = 0; i < N; i++) { const k = i / (N - 1); j = k === 1 ? 0 : j * 0.7 + (Math.random() - 0.5) * 0.9; const x = x0 + (4.6 - x0) * k + j, y = y0 + (5.9 - y0) * k, w = 0.05 * (1.3 - k * 0.6); pos.set([x - w, y, -4.05, x + w, y, -4.05], i * 6); } g.attributes.position.needsUpdate = true;
      }
      this.left = Math.max(0, this.left - dt); this.flash = this.left > 0 ? this.left * 2 * (Math.random() < 0.3 ? 0.35 : 1) : 0; if (this.left < 0.3) b.visible = false; m.opacity = this.flash;
    });
  }
}
