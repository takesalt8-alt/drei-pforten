import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const FINAL = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uAberration: { value: 0 }, uVignette: { value: 1 },
    uExposure: { value: 1 }, uDesat: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: new THREE.Color(0, 0, 0) },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uBars: { value: 0 }, uAspect: { value: 1.78 }, uGrain: { value: 0.035 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uTime, uAberration, uVignette, uExposure, uDesat, uBars, uAspect, uGrain;
    uniform vec3 uTint, uFlash; uniform vec2 uCenter;
    vec3 aces(vec3 x) { // Narkowicz, etwas sanfter in den Lichtern
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - uCenter; vec3 c;
      if (uAberration > 0.001) {
        vec2 o = d * uAberration * 0.02;
        c = vec3(0.0); float w = 0.0;
        for (int i = 0; i < 6; i++) { float k = float(i) / 5.0; vec3 s = texture2D(tDiffuse, vUv - o * k * 2.2).rgb; vec3 m = vec3(1.0 - k * 0.7, 0.75, 0.3 + k * 0.7); c += s * m; w += 1.0; }
        c /= vec3(0.65, 0.75, 0.65) * w;
      } else c = texture2D(tDiffuse, vUv).rgb;
      c = c * uTint * uExposure + uFlash;
      float r = length((vUv - 0.5) * vec2(uAspect * 0.62, 1.0));
      c *= mix(1.0, smoothstep(1.02, 0.28, r), 0.72 * uVignette);
      c = aces(c * 0.95);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // Schatten ins Kühle, Lichter ins Warme
      c = mix(c, c * vec3(0.86, 0.97, 1.16), (1.0 - smoothstep(0.0, 0.4, l)) * 0.55);
      c = mix(c, c * vec3(1.05, 1.0, 0.92), smoothstep(0.35, 0.9, l) * 0.6);
      c = mix(vec3(l), c, 0.95 - uDesat);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
      c = pow(max(c, 0.0), vec3(1.0 / 2.2));
      c += (h(vUv * 917.0 + fract(uTime) * 61.7) - 0.5) * uGrain;
      float bar = uBars * 0.105; if (vUv.y < bar || vUv.y > 1.0 - bar) c = vec3(0.0);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Post {
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  readonly final: ShaderPass;
  readonly u: typeof FINAL.uniforms;

  constructor(readonly renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number, private bloomScale: number) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.6, 1.0);
    this.composer.addPass(this.bloom);
    this.final = new ShaderPass(FINAL);
    this.u = this.final.uniforms as typeof FINAL.uniforms;
    this.composer.addPass(this.final);
  }
  resize(w: number, h: number, pr: number) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.bloom.setSize(w * pr * this.bloomScale, h * pr * this.bloomScale);
    this.u.uAspect.value = w / h;
  }
  render(dt: number) { this.composer.render(dt); }
  dispose() { this.composer.dispose(); }
}
