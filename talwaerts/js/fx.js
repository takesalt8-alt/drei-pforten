// Schneestaub, Skispuren, Flocken, Lawine und davonfliegende Ski
import * as T from '../vendor/three.module.min.js';
import { clamp, noise } from './util.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Mx = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler();
const N = 900, TR = 420, AV = 170;
export class Fx {
  constructor(scene) {
    const g = this.g = new T.BufferGeometry(); this.p = new Float32Array(N * 3); this.a = new Float32Array(N * 2); this.v = new Float32Array(N * 3); this.l = new Float32Array(N * 3); this.n = 0;
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('a', new T.BufferAttribute(this.a, 2));
    this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color() }, h: { value: 800 } }, vertexShader: 'attribute vec2 a;varying float o;uniform float h;void main(){o=a.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(a.x*h/-m.z,h*.3);}', fragmentShader: 'varying float o;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float k=(1.-smoothstep(.35,1.,d))*o;if(k<.01)discard;gl_FragColor=vec4(c,k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.pts = new T.Points(g, this.m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    // Spuren
    const t = this.tg = new T.BufferGeometry(); this.tp = new Float32Array(TR * 12); t.setAttribute('position', new T.BufferAttribute(this.tp, 3)); const I = []; for (let i = 0; i < TR; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); t.setIndex(I);
    this.tm = new T.MeshBasicMaterial({ transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.tr = new T.Mesh(t, this.tm); this.tr.frustumCulled = false; this.tr.renderOrder = 1; scene.add(this.tr); this.tn = 0; this.last = [null, null];
    // Flocken
    const f = new T.BufferGeometry(), fp = new Float32Array(1400 * 3).map(() => Math.random()); f.setAttribute('position', new T.BufferAttribute(fp, 3)); this.fg = f;
    this.fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { o: { value: V() }, h: { value: 800 }, al: { value: .9 } }, vertexShader: 'uniform vec3 o;uniform float h;varying float k;void main(){vec3 b=vec3(44.,26.,44.);vec3 p=(fract(position-o/b)-.5)*b+cameraPosition;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp((.045+.05*fract(position.x*37.))*h/-m.z,1.,h*.03);k=smoothstep(.6,2.5,-m.z)*smoothstep(22.,12.,-m.z);}', fragmentShader: 'varying float k;uniform float al;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,1.,1.,(1.-smoothstep(.5,1.,d))*k*al);}' });
    this.fl = new T.Points(f, this.fm); this.fl.frustumCulled = false; this.fl.renderOrder = 6; scene.add(this.fl); this.wind = V();
    // Lawine: rollende Schneeballen
    this.av = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshLambertMaterial({ color: '#fff' }), AV); this.av.frustumCulled = false; this.av.visible = false; scene.add(this.av); this.as = Array.from({ length: AV }, (_, i) => [Math.random() * 2 - 1, Math.random(), Math.random() * 6, .6 + Math.random()]);
    this.sk = []; this.scene = scene;
  }
  reset(th) { this.a.fill(0); this.l.fill(0); this.tp.fill(0); this.last = [null, null]; this.tg.attributes.position.needsUpdate = true; this.m.uniforms.c.value.set(th.snow).lerp(new T.Color(th.sun), .2).multiplyScalar(th.night ? .62 : 1); this.tm.color.set(th.night ? '#1a2c5c' : th.sky).multiplyScalar(.7); this.tm.opacity = th.night ? .4 : .24; const f = th.fall || 0; this.fl.visible = f > 0; this.fg.setDrawRange(0, Math.min(1400, 640 * f)); this.fallV = f > 2 ? 13 : 2; this.av.visible = false; this.sk.forEach(s => s.o.visible = false); }
  puff(x, y, z, vx, vy, vz, size, life, al = .8, grow = 2) { const i = this.n = (this.n + 1) % N, k = i * 3; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz; this.l[k] = life; this.l[k + 1] = life; this.l[k + 2] = grow; this.a[i * 2] = size; this.a[i * 2 + 1] = al; this.al ||= new Float32Array(N); this.al[i] = al; }
  burst(x, y, z, n, v, size = .3, dx = 0, dz = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.random() * v; this.puff(x, y + .1, z, Math.cos(a) * r + dx, Math.random() * v * .8, Math.sin(a) * r + dz, size * (.5 + Math.random()), .5 + Math.random() * .7, .85, 2.2); } }
  // Spur: k = 0 links, 1 rechts; pt = null beendet sie
  track(k, x, y, z, w) {
    const l = this.last[k]; if (x === null) { this.last[k] = null; return; } if (!l) { this.last[k] = [x, y, z, w]; return; } const dx = x - l[0], dz = z - l[2], d = Math.hypot(dx, dz); if (d < .7) return; if (d > 5) { this.last[k] = [x, y, z, w]; return; }
    const i = this.tn = (this.tn + 1) % TR, nx = -dz / d, nz = dx / d, q = i * 12, e = .02; this.tp.set([l[0] - nx * l[3], l[1] + e, l[2] - nz * l[3], l[0] + nx * l[3], l[1] + e, l[2] + nz * l[3], x - nx * w, y + e, z - nz * w, x + nx * w, y + e, z + nz * w], q); this.last[k] = [x, y, z, w]; this.tg.attributes.position.needsUpdate = true;
  }
  throwSkis(geo, mat, p) { for (let i = 0; i < 2; i++) { let s = this.sk[i]; if (!s) { s = this.sk[i] = { o: new T.Mesh(geo, mat), v: V() }; s.o.castShadow = true; this.scene.add(s.o); } s.o.material = mat; s.o.visible = true; s.o.position.set(p.x + (i - .5) * .5, p.y + .3, -p.s); s.v.set(p.vx * .7 + (i - .5) * 7, 4 + Math.random() * 3, -p.vs * (.75 + i * .2)); s.w = V(5 + Math.random() * 6, 3, 4); s.t = 0; } }
  avalanche(dt, c, s, t) {
    this.av.visible = true; const m = this.av; this.as.forEach((a, i) => {
      const w = c.at(s).w + 20, x = c.cx(s) + a[0] * w, back = a[1] * 34, ss = s - back + Math.sin(t * 2.2 + a[2]) * 2.4 - Math.abs(a[0]) * 7, R = (1.5 + back * .13) * a[3] * (1 + .12 * Math.sin(t * 5 + a[2] * 3)), y = c.base(ss) + Math.max(0, Math.abs(x - c.cx(ss)) - c.at(ss).w) * .4 + back * .17 * a[3] + Math.abs(Math.sin(t * 3.1 * a[3] + a[2])) * 1.1;
      m.setMatrixAt(i, Mx.compose(V(x, y, -ss), Q.setFromEuler(EU.set(-t * 5, a[2], 0)), V(R, R * .85, R)));
    }); m.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 3; i++) { const u = (Math.random() * 2 - 1) * (c.at(s).w + 6), x = c.cx(s) + u; this.puff(x, c.base(s) + 1, -s, (Math.random() - .5) * 4, 2 + Math.random() * 4, -20 - Math.random() * 10, 2.2 + Math.random() * 2, 1.1, .5, 3); }
  }
  update(dt, h, c) {
    this.m.uniforms.h.value = this.fm.uniforms.h.value = h; const { p, v, l, a } = this;
    for (let i = 0; i < N; i++) { const k = i * 3; if (l[k] <= 0) continue; l[k] -= dt; const d = Math.exp(-2.2 * dt); v[k] *= d; v[k + 1] = v[k + 1] * d - 4.5 * dt; v[k + 2] *= d; p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; a[i * 2] += l[k + 2] * a[i * 2] * dt; a[i * 2 + 1] = this.al[i] * clamp(l[k] / l[k + 1]); if (l[k] <= 0) a[i * 2 + 1] = 0; }
    this.g.attributes.position.needsUpdate = this.g.attributes.a.needsUpdate = true;
    this.wind.x += (this.fallV > 5 ? 9 : 1.2) * dt; this.wind.y -= this.fallV * .55 * dt - dt * .6 * (this.fallV > 5 ? 1 : 0); this.wind.z += (this.fallV > 5 ? 3 : 0) * dt; this.fm.uniforms.o.value.copy(this.camP || V()).sub(this.wind);
    for (const s of this.sk) if (s.o.visible) { s.t += dt; if (s.t > 5) { s.o.visible = false; continue; } s.v.y -= 13 * dt; s.o.position.addScaledVector(s.v, dt); const g = c.h(s.o.position.x, -s.o.position.z) + .05; if (s.o.position.y < g) { s.o.position.y = g; s.v.y = Math.abs(s.v.y) * .3; s.v.x *= .97; s.v.z *= .985; s.w.multiplyScalar(.9); } s.o.rotation.x += s.w.x * dt; s.o.rotation.y += s.w.y * dt; s.o.rotation.z += s.w.z * dt; }
  }
}
