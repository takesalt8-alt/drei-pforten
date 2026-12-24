import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Farbstimmung: aus dem hellen Rohbild ein fertiges Filmbild, noch in der inneren Auflösung */
const GRADE = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tDiffuse, tBloom; uniform float uAberration, uVignette, uExposure, uDesat, uAspect;
  uniform vec3 uTint, uFlash; uniform vec2 uCenter;
  vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  vec3 src(vec2 p) { return texture2D(tDiffuse, p).rgb + texture2D(tBloom, p).rgb; }
  void main() {
    vec2 d = vUv - uCenter; vec3 c;
    if (uAberration > 0.001) {
      vec2 o = d * uAberration * 0.02;
      c = vec3(0.0); float w = 0.0;
      for (int i = 0; i < 6; i++) { float k = float(i) / 5.0; vec3 s = src(vUv - o * k * 2.2); vec3 m = vec3(1.0 - k * 0.7, 0.75, 0.3 + k * 0.7); c += s * m; w += 1.0; }
      c /= vec3(0.65, 0.75, 0.65) * w;
    } else c = src(vUv);
    c = c * uTint * uExposure + uFlash;
    float r = length((vUv - 0.5) * vec2(uAspect * 0.62, 1.0));
    c *= mix(1.0, smoothstep(1.02, 0.26, r), 0.78 * uVignette);
    c = aces(c * 0.92);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // Schatten ins Kühle, Lichter ins Warme
    c = mix(c, c * vec3(0.84, 0.97, 1.16), (1.0 - smoothstep(0.0, 0.4, l)) * 0.6);
    c = mix(c, c * vec3(1.04, 1.0, 0.93), smoothstep(0.35, 0.9, l) * 0.6);
    c = mix(vec3(l), c, 0.86 - uDesat);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.5);
    gl_FragColor = vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)), 1.0);
  }`;

/** Ausgabe in voller Bildschirmauflösung: Kanten glätten, scharf hochrechnen, feines Korn */
const OUTPUT = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uTime, uBars, uGrain, uSharp;
  float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  void main() {
    float bar = uBars * 0.105; if (vUv.y < bar || vUv.y > 1.0 - bar) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec3 m = texture2D(tDiffuse, vUv).rgb;
    vec3 nw = texture2D(tDiffuse, vUv + vec2(-0.5, -0.5) * uTexel).rgb, ne = texture2D(tDiffuse, vUv + vec2(0.5, -0.5) * uTexel).rgb;
    vec3 sw = texture2D(tDiffuse, vUv + vec2(-0.5, 0.5) * uTexel).rgb, se = texture2D(tDiffuse, vUv + vec2(0.5, 0.5) * uTexel).rgb;
    float lm = lum(m), a = lum(nw), b = lum(ne), c = lum(sw), d = lum(se);
    float lo = min(lm, min(min(a, b), min(c, d))), hi = max(lm, max(max(a, b), max(c, d))), range = hi - lo;
    vec3 col = m;
    if (range > max(0.035, hi * 0.11)) {
      vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
      float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03125, 0.0078));
      dir = clamp(dir * rcp, -6.0, 6.0) * uTexel;
      vec3 A = 0.5 * (texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
      vec3 B = A * 0.5 + 0.25 * (texture2D(tDiffuse, vUv - dir * 0.5).rgb + texture2D(tDiffuse, vUv + dir * 0.5).rgb);
      float lb = lum(B); col = (lb < lo || lb > hi) ? A : B;
    }
    vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, -1.0) * uTexel).rgb, s = texture2D(tDiffuse, vUv + vec2(0.0, 1.0) * uTexel).rgb;
    vec3 w = texture2D(tDiffuse, vUv + vec2(-1.0, 0.0) * uTexel).rgb, e = texture2D(tDiffuse, vUv + vec2(1.0, 0.0) * uTexel).rgb;
    vec3 mn = min(m, min(min(n, s), min(w, e))), mx = max(m, max(max(n, s), max(w, e)));
    col = clamp(col + (col - (n + s + w + e) * 0.25) * uSharp, mn, mx);
    col += (h(floor(gl_FragCoord.xy) + fract(uTime * 7.31) * 811.0) - 0.5) * uGrain * (1.0 - 0.6 * lum(col));
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Post {
  readonly bloom: UnrealBloomPass;
  readonly u = {
    tDiffuse: { value: null as THREE.Texture | null }, tBloom: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uAberration: { value: 0 }, uVignette: { value: 1 },
    uExposure: { value: 1 }, uDesat: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: new THREE.Color(0, 0, 0) },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uBars: { value: 0 }, uAspect: { value: 1.78 }, uGrain: { value: 0.03 },
  };
  private readonly out = { tDiffuse: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() }, uTime: this.u.uTime, uBars: this.u.uBars, uGrain: this.u.uGrain, uSharp: { value: 0.4 } };
  private readonly raw: THREE.WebGLRenderTarget; private readonly ldr: THREE.WebGLRenderTarget;
  private readonly grade: FullScreenQuad; private readonly output: FullScreenQuad;

  constructor(readonly renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.Camera, samples: number, private bloomScale: number) {
    this.raw = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.6, 1.0);
    // Das Glühen mischt GRADE dazu. Ein zweiter Durchgang ins kantengeglättete Rohbild wäre auf dem Handy teuer.
    const b = this.bloom as unknown as { _fsQuad: FullScreenQuad; blendMaterial: THREE.Material; renderTargetsHorizontal: THREE.WebGLRenderTarget[] };
    const draw = b._fsQuad.render.bind(b._fsQuad); b._fsQuad.render = (r) => { if (b._fsQuad.material !== b.blendMaterial) draw(r); };
    this.u.tDiffuse.value = this.raw.texture; this.u.tBloom.value = b.renderTargetsHorizontal[0].texture; this.out.tDiffuse.value = this.ldr.texture;
    const mat = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false }));
    this.grade = mat(this.u, GRADE); this.output = mat(this.out, OUTPUT);
  }
  /** `pr` ist die innere Auflösung je CSS-Pixel, die Leinwand darf feiner sein */
  resize(w: number, h: number, pr: number, samples: number) {
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    if (this.raw.samples !== samples) { this.raw.dispose(); this.raw.samples = samples; }
    this.raw.setSize(W, H); this.ldr.setSize(W, H); this.bloom.setSize(W * this.bloomScale, H * this.bloomScale);
    this.out.uTexel.value.set(1 / W, 1 / H); this.u.uAspect.value = w / h;
    this.out.uSharp.value = THREE.MathUtils.clamp(0.35 + (this.renderer.getPixelRatio() / pr - 1) * 0.5, 0.35, 0.8);
  }
  render(dt: number) {
    const r = this.renderer;
    r.setRenderTarget(this.raw); r.clear(); r.render(this.scene, this.camera);
    this.bloom.render(r, this.raw, this.raw, dt, false);
    r.setRenderTarget(this.ldr); this.grade.render(r);
    r.setRenderTarget(null); this.output.render(r);
  }
  dispose() { this.raw.dispose(); this.ldr.dispose(); this.bloom.dispose(); (this.grade.material as THREE.Material).dispose(); (this.output.material as THREE.Material).dispose(); this.grade.dispose(); this.output.dispose(); }
}
