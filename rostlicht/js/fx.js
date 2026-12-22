// Partikel, Leuchtspuren, Einschläge, Trümmer
import * as THREE from '../vendor/three.module.min.js';
import { U, light, gfx } from './gfx.js';
import { rand, TAU, clamp01 } from './util.js';
import { Kit } from './kit.js';

export const T = { DOT: 0, STAR: 1, SMOKE: 2, RING: 3, FLASH: 4, STREAK: 5, SHARD: 6, SOFT: 7 };
function atlas() {
  const s = 64, c = document.createElement('canvas'); c.width = s * 4; c.height = s * 2; const g = c.getContext('2d');
  const cell = (i, f) => { g.save(); g.translate((i % 4) * s + s / 2, (i >> 2) * s + s / 2); g.beginPath(); g.rect(-s / 2, -s / 2, s, s); g.clip(); f(); g.restore(); };
  const rad = (r, st) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, a] of st) q.addColorStop(o, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(-32, -32, 64, 64); };
  cell(0, () => rad(30, [[0, 1], [.25, .9], [.5, .3], [1, 0]]));
  cell(1, () => { rad(16, [[0, 1], [.4, .6], [1, 0]]); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); const q = g.createLinearGradient(-30, 0, 30, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-30, i % 2 ? -1.2 : -2.2, 60, i % 2 ? 2.4 : 4.4); } });
  cell(2, () => { let k = 9; const R = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * 15, r = 6 + R() * 9; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); rad2(g, r, .2); g.restore(); } });
  cell(3, () => { const q = g.createRadialGradient(0, 0, 17, 0, 0, 31); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.72, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-32, -32, 64, 64); });
  cell(4, () => { g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); const n = 7; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + .3, r = i % 2 ? 8 : 20 + (i * 37 % 11); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); rad(22, [[0, 1], [.6, .4], [1, 0]]); });
  cell(5, () => { for (let y = 0; y < 64; y++) { const v = Math.abs(y - 31.5) / 32; const w = 14 * (1 - v * v); const q = g.createLinearGradient(-w, 0, w, 0); const a = (1 - v) ** .5; q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-w, y - 32, w * 2, 1); } });
  cell(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-8, -24); g.lineTo(12, -10); g.lineTo(6, 24); g.lineTo(-14, 8); g.fill(); });
  cell(7, () => rad(31, [[0, .75], [.3, .4], [.65, .1], [1, 0]]));
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; return t;
}
function rad2(g, r, a) { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); }
const PV = `precision highp float; in vec3 position; in vec4 aP; in vec4 aA; in vec4 aC; uniform mat4 viewMatrix,projectionMatrix; uniform float uAsp; out vec2 vU; out vec4 vC; out float vD; flat out float vS;
void main(){ vec2 q=position.xy; vec4 c=viewMatrix*vec4(aP.xyz,1.0); float s=aP.w; vS=0.0; float typ=floor(aC.a/2.0);
 vec4 col=aC; float al=fract(aC.a/2.0)*2.0; vec3 off; float L=length(aA.xyz);
 if(L>0.0001){ vec3 ax=mat3(viewMatrix)*aA.xyz; vec3 n=normalize(cross(ax,c.xyz)); off=n*q.x*s+ax*q.y; }
 else { float a=aA.w; off=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),0.0)*s; }
 c.xyz+=off; vD=-c.z; vU=(vec2(mod(typ,4.0),floor(typ/4.0))+vec2(q.x*0.5+0.5,q.y*0.5+0.5)*0.97+0.015)/vec2(4.0,2.0); vC=vec4(aC.rgb,al); gl_Position=projectionMatrix*c; }`;
const PF = `precision highp float; in vec2 vU; in vec4 vC; in float vD; flat in float vS; uniform sampler2D uT; uniform float uFd; uniform vec3 uFog; out vec4 o;
void main(){ vec4 t=texture(uT,vec2(vU.x,1.0-vU.y)); float a=t.a*vC.a*smoothstep(0.05,0.5,vD);
#ifdef ADD
 float f=exp(-vD*uFd*0.7); vec3 c=vC.rgb*a*f; c=c/(1.0+c*0.35); o=vec4(c,a*0.55*f);
#else
 float fd=vD*uFd; float f=exp(-fd*sqrt(fd)); o=vec4(mix(sqrt(uFog),vC.rgb,f)*a,a);
#endif
}`;
class Batch {
  constructor(max, tex, add) {
    this.max = max; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.P = A('aP'); this.A = A('aA'); this.C = A('aC');
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: PF, defines: add ? { ADD: 1 } : {}, uniforms: { uT: { value: tex }, uAsp: { value: 1 }, uFd: { value: .02 }, uFog: U.uFog }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: add ? THREE.OneFactor : THREE.ZeroFactor, blendDstAlpha: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor });
    this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.renderOrder = add ? 30 : 25; this.m.matrixAutoUpdate = false;
  }
  put(x, y, z, s, ax, ay, az, rot, r, g, b, a, t) { if (this.n >= this.max || a <= 0.004) return; const i = this.n++ * 4, P = this.P.array, A = this.A.array, C = this.C.array; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = s; A[i] = ax; A[i + 1] = ay; A[i + 2] = az; A[i + 3] = rot; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = t * 2 + (a > .999 ? .999 : a); }
  flush() { this.g.instanceCount = this.n; this.m.visible = this.n > 0; for (const a of [this.P, this.A, this.C]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.mat.uniforms.uFd.value = U.uFogP.value.x; this.n = 0; }
}
const DV = `precision highp float; in vec3 position; in vec4 aP; in vec4 aQ; in vec4 aT; uniform mat4 viewMatrix,projectionMatrix; uniform float uTime; out vec2 v; out float vA; out float vH; flat out float vK;
void main(){ vec3 n=normalize(aQ.xyz); vec3 u=normalize(abs(n.y)>0.9?cross(n,vec3(1,0,0)):cross(n,vec3(0,1,0))); vec3 w=cross(n,u); float a=aQ.w; vec2 q=vec2(position.x*cos(a)-position.y*sin(a),position.x*sin(a)+position.y*cos(a)); float age=uTime-aT.x; vA=clamp((aT.y-age)/1.5,0.0,1.0); vH=exp(-age*3.0)*aT.w; vK=aT.z; v=position.xy; vec4 c=viewMatrix*vec4(aP.xyz+(u*q.x+w*q.y)*aP.w+n*0.015,1.0); c.xyz*=0.997; gl_Position=projectionMatrix*c; }`;
const DF = `precision highp float; in vec2 v; in float vA; in float vH; flat in float vK; out vec4 o; void main(){ float r=length(v); if(vA<=0.0||r>1.0) discard; float a; if(vK<0.5){ a=smoothstep(0.55,0.25,r)*0.9+smoothstep(1.0,0.4,r)*0.45; } else if(vK<1.5){ float s=sin(atan(v.y,v.x)*9.0+r*4.0)*0.12; a=smoothstep(1.0,0.2,r+s)*0.8; } else { a=smoothstep(1.0,0.25,r)*0.6; } a*=vA; vec3 h=vec3(1.0,0.45,0.12)*vH*smoothstep(0.6,0.0,r); o=vec4(h,a*0.85); }`;

class Fx {
  init(scene) {
    this.scene = scene; this.tex = atlas(); this.add = new Batch(1600, this.tex, true); this.alp = new Batch(260, this.tex, false); scene.add(this.add.m, this.alp.m);
    this.ps = []; this.free = []; this.time = 0; this.scale = 1;
    // Einschusslöcher
    const N = this.dN = 80, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.dg = g; this.dA = ['aP', 'aQ', 'aT'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute(n, a); return a; }); this.di = 0; g.instanceCount = N; this.dA[2].array.fill(-100);
    for (let i = 0; i < N; i++) this.dA[1].array[i * 4 + 1] = 1;
    const dm = this.dm = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DV, fragmentShader: DF, uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })); dm.frustumCulled = false; dm.renderOrder = 12; dm.matrixAutoUpdate = false; scene.add(dm);
    // runde Bodenschatten unter Gegnern
    const SN = 48, sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', g.attributes.position); sg.setIndex([0, 1, 2, 0, 2, 3]); this.sA = ['aP', 'aQ', 'aT'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(SN * 4), 4); a.setUsage(THREE.DynamicDrawUsage); sg.setAttribute(n, a); return a; }); this.sg = sg; this.sm = new THREE.Mesh(sg, dm.material); this.sm.frustumCulled = false; this.sm.renderOrder = 11; this.sm.matrixAutoUpdate = false; scene.add(this.sm);
    this.gibs = []; this.halos = []; this.shad = []; this.shocks = [];
  }
  clear() { for (const p of this.ps) this.free.push(p); this.ps.length = 0; for (const g of this.gibs) this.scene.remove(g.m); this.gibs.length = 0; this.dA[2].array.fill(-100); this.dA[2].needsUpdate = true; this.halos = []; }
  // Partikel anlegen
  p(o) {
    const max = gfx.q.parts; if (this.ps.length >= max) { if (o.low) return null; const k = (Math.random() * 40) | 0; const q = this.ps[k]; this.ps[k] = this.ps[this.ps.length - 1]; this.ps.pop(); this.free.push(q); }
    const q = this.free.pop() || {}; q.x = o.x; q.y = o.y; q.z = o.z; q.vx = o.vx || 0; q.vy = o.vy || 0; q.vz = o.vz || 0; q.s = o.s || .1; q.s1 = o.s1 ?? q.s; q.l = q.L = o.l || .5; q.r = o.r ?? 1; q.g = o.g ?? 1; q.b = o.b ?? 1; q.a = o.a ?? 1; q.t = o.t || 0; q.gr = o.gr || 0; q.dr = o.dr || 0; q.str = o.str || 0; q.rot = o.rot ?? rand(TAU); q.vr = o.vr || 0; q.smoke = o.smoke || 0; q.bnc = o.bnc || 0; q.gy = o.gy ?? -1e9; this.ps.push(q); return q;
  }
  sprite(x, y, z, s, r, g, b, a = 1, t = 0, rot = 0) { this.add.put(x, y, z, s, 0, 0, 0, rot, r, g, b, a, t); }
  beam(ax, ay, az, bx, by, bz, w, r, g, b, a = 1, t = T.STREAK) { const ux = (bx - ax) / 2, uy = (by - ay) / 2, uz = (bz - az) / 2; this.add.put(ax + ux, ay + uy, az + uz, w, ux * 1.02, uy * 1.02, uz * 1.02, 0, r, g, b, a, t); }
  shadow(x, y, z, r, a = .5) { this.shad.push(x, y, z, r, a); }
  decal(x, y, z, nx, ny, nz, s, kind = 0, hot = 1, life = 25) { const i = this.di++ % Math.min(this.dN, gfx.q.decals), o = i * 4, [P, Q, A] = this.dA; P.array.set([x, y, z, s], o); Q.array.set([nx, ny, nz, rand(TAU)], o); A.array.set([U.uTime.value, life, kind, hot], o); for (const a of this.dA) { a.clearUpdateRanges(); a.needsUpdate = true; } }
  sparks(x, y, z, nx, ny, nz, n, o = {}) {
    n = Math.ceil(n * (gfx.q.low ? .6 : 1)); const sp = o.sp || 6, c = o.c || [3, 1.5, .5];
    for (let i = 0; i < n; i++) { const vx = nx * sp * rand(.3, 1) + rand(-1, 1) * sp * .55, vy = ny * sp * rand(.3, 1) + rand(-.4, 1) * sp * .55, vz = nz * sp * rand(.3, 1) + rand(-1, 1) * sp * .55; this.p({ x, y, z, vx, vy, vz, s: rand(.012, .026) * (o.s || 1), l: rand(.2, .6) * (o.l || 1), r: c[0], g: c[1], b: c[2], t: T.STREAK, str: .035, gr: 14, bnc: 1, gy: o.gy ?? -1e9 }); }
  }
  smoke(x, y, z, n, o = {}) { for (let i = 0; i < n; i++) this.p({ x: x + rand(-.2, .2) * (o.w || 1), y: y + rand(-.1, .2), z: z + rand(-.2, .2) * (o.w || 1), vx: rand(-.5, .5), vy: rand(.4, 1.2), vz: rand(-.5, .5), s: o.s || .25, s1: (o.s || .25) * 3, l: rand(.6, 1.3) * (o.l || 1), a: o.a || .4, r: o.c || .22, g: o.c || .2, b: o.c || .2, t: T.SMOKE, smoke: 1, vr: rand(-1, 1), dr: 1, low: 1 }); }
  flash(x, y, z, s, r, g, b, l = .08, t = T.FLASH) { this.p({ x, y, z, s, s1: s * .6, l, r, g, b, t }); }
  ring(x, y, z, s0, s1, l, r, g, b, a = 1) { this.p({ x, y, z, s: s0, s1, l, r, g, b, a, t: T.RING }); }
  // flacher Druckwellen-Ring am Boden
  shock(x, y, z, r, l, col = [3, 1.2, .3]) { this.shocks.push({ x, y, z, r, l, L: l, col }); }
  explosion(x, y, z, R = 3, col = [4, 1.7, .5]) {
    const k = R / 3; this.flash(x, y, z, 1.3 * k, 5, 4, 3, .12, T.SOFT); this.flash(x, y, z, 1.5 * k, col[0], col[1], col[2], .18); this.ring(x, y, z, .3 * k, R * .9, .3, col[0] * .6, col[1] * .6, col[2] * .6, .8);
    const n = gfx.q.low ? 5 : 10; for (let i = 0; i < n; i++) { const a = rand(TAU), u = rand(-.3, 1), d = Math.sqrt(Math.max(0, 1 - u * u)), v = rand(1, 5) * k; this.p({ x, y, z, vx: Math.cos(a) * d * v, vy: u * v + 1, vz: Math.sin(a) * d * v, s: rand(.35, .7) * k, s1: .1, l: rand(.2, .5), r: col[0], g: col[1] * rand(.6, 1), b: col[2], t: T.SMOKE, dr: 4, vr: rand(-3, 3) }); }
    this.sparks(x, y, z, 0, .6, 0, 20 * Math.min(1.6, k), { sp: 9 * Math.sqrt(k), s: 1.5, l: 1.5, c: col }); this.smoke(x, y + .3, z, gfx.q.low ? 3 : 7, { s: .55 * k, l: 1.4, a: .45, w: 3 * k }); this.lite(x, y + .3, z, R * 3.2, col[0] * 1.6, col[1] * 1.6, col[2] * 1.6, .35); this.shock(x, y, z, R * 1.2, .35, [col[0] * .5, col[1] * .5, col[2] * .5]);
  }
  lite(x, y, z, r, R, G, B, l) { (this.lits ||= []).push({ x, y, z, r, R, G, B, l, L: l }); }
  // Trümmerteil: vorhandenes Mesh mit Physik weiterfliegen lassen
  gib(mesh, vx, vy, vz, o = {}) { if (this.gibs.length >= gfx.q.gibs) { const g = this.gibs.shift(); this.scene.remove(g.m); g.done?.(); } const b = mesh.geometry.boundingSphere; this.scene.add(mesh); mesh.matrixAutoUpdate = true; const g = { m: mesh, vx, vy, vz, ax: rand(-9, 9), ay: rand(-9, 9), az: rand(-9, 9), l: o.l || rand(2.6, 4), r: Math.min(.4, (b ? b.radius : .2) * .45) * mesh.scale.x, sm: o.sm ?? .8, s: mesh.scale.x, done: o.done, rest: 0 }; this.gibs.push(g); return g; }
  chunks(x, y, z, n, sp = 5, mats, vy = 3) { if (!chunkGeo) makeChunks(); n = gfx.q.low ? Math.ceil(n * .5) : n; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(chunkGeo[(Math.random() * chunkGeo.length) | 0], mats); m.position.set(x + rand(-.2, .2), y + rand(-.2, .2), z + rand(-.2, .2)); m.rotation.set(rand(6), rand(6), rand(6)); m.scale.setScalar(rand(.6, 1.3)); m.renderOrder = 2; this.gib(m, rand(-1, 1) * sp, rand(.2, 1) * vy + 1, rand(-1, 1) * sp, { l: rand(1.6, 3), sm: 0 }); } }
  update(dt, world, cam) {
    this.time += dt; const A = this.add, B = this.alp, ps = this.ps;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i]; p.l -= dt; if (p.l <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); this.free.push(p); continue; }
      if (p.dr) { const k = Math.exp(-p.dr * dt); p.vx *= k; p.vy *= k; p.vz *= k; } p.vy -= p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; if (p.bnc && p.y < p.gy + .02) { p.y = p.gy + .02; p.vy *= -.4; p.vx *= .6; p.vz *= .6; }
      const t = 1 - p.l / p.L, s = p.s + (p.s1 - p.s) * t, a = p.a * (p.smoke ? Math.min(1, t * 6) * (1 - t) : 1 - t * t); if (p.smoke) B.put(p.x, p.y, p.z, s, 0, 0, 0, p.rot, p.r, p.g, p.b, a, p.t); else if (p.str) { const sp = p.str; A.put(p.x, p.y, p.z, s, p.vx * sp, p.vy * sp, p.vz * sp, 0, p.r, p.g, p.b, a, p.t); } else A.put(p.x, p.y, p.z, s, 0, 0, 0, p.rot, p.r, p.g, p.b, a, p.t);
    }
    for (let i = this.gibs.length - 1; i >= 0; i--) {
      const g = this.gibs[i], m = g.m, P = m.position; g.l -= dt; if (g.l <= 0 || P.y < -30) { this.scene.remove(m); this.gibs.splice(i, 1); g.done?.(); continue; }
      if (!g.rest) { g.vy -= 15 * dt; const ox = P.x, oz = P.z; P.x += g.vx * dt; P.z += g.vz * dt; if (world) { const k = world.i(Math.floor(P.x / 2), Math.floor(P.z / 2)); if (k < 0 || world.solid[k] || world.hk(k, P.x, P.z) > P.y + .4) { P.x = ox; P.z = oz; g.vx *= -.4; g.vz *= -.4; } } P.y += g.vy * dt; const fl = (world ? world.ground(P.x, P.z, P.y) : 0) + g.r; if (P.y < fl) { P.y = fl; if (g.vy < -2.5 && g.r > .1) { this.sparks(P.x, fl - g.r + .03, P.z, 0, 1, 0, 2, { sp: 2.5 }); this.onclank?.(P, Math.min(1, -g.vy / 9)); } g.vy *= -.32; g.vx *= .6; g.vz *= .6; g.ax *= .5; g.ay *= .5; g.az *= .5; if (Math.abs(g.vy) < .7) g.rest = 1; } m.rotation.x += g.ax * dt; m.rotation.y += g.ay * dt; m.rotation.z += g.az * dt; }
      if (g.sm > 0 && g.l > 1 && Math.random() < dt * 5 * g.sm) this.smoke(P.x, P.y, P.z, 1, { s: .12, a: .3 }); if (g.l < .5) m.scale.setScalar(Math.max(.01, g.s * g.l * 2));
    }
    if (this.lits) for (let i = this.lits.length - 1; i >= 0; i--) { const L = this.lits[i]; L.l -= dt; if (L.l <= 0) { this.lits.splice(i, 1); continue; } const k = (L.l / L.L) ** 2; light(L.x, L.y, L.z, L.r, L.R * k, L.G * k, L.B * k); }
    // Druckwellen als Kreis aus Strahlen
    for (let i = this.shocks.length - 1; i >= 0; i--) { const s = this.shocks[i]; s.l -= dt; if (s.l <= 0) { this.shocks.splice(i, 1); continue; } const t = 1 - s.l / s.L, R = s.r * (1 - (1 - t) ** 2), n = 18, a = (1 - t); for (let j = 0; j < n; j++) { const u = j / n * TAU, v = (j + 1) / n * TAU; this.beam(s.x + Math.cos(u) * R, s.y + .08, s.z + Math.sin(u) * R, s.x + Math.cos(v) * R, s.y + .08, s.z + Math.sin(v) * R, .12 + .2 * (1 - t), s.col[0], s.col[1], s.col[2], a, T.SOFT); } }
    if (cam) for (const h of this.halos) { const dx = h.x - cam.x, dy = h.y - cam.y, dz = h.z - cam.z, d = dx * dx + dy * dy + dz * dz; if (d > 2200) continue; const a = h.a * clamp01(1.2 - d / 2200) * (h.f ? h.f() : 1); this.sprite(h.x, h.y, h.z, h.s, h.col[0] * 1.6 * U.uPow.value.x, h.col[1] * 1.6 * U.uPow.value.y, h.col[2] * 1.6 * U.uPow.value.z, a * .5, T.SOFT); }
  }
  flush() {
    this.add.flush(); this.alp.flush(); const S = this.shad, n = Math.min(48, S.length / 5), [P, Q, A] = this.sA;
    for (let i = 0; i < n; i++) { const o = i * 4, j = i * 5; P.array[o] = S[j]; P.array[o + 1] = S[j + 1]; P.array[o + 2] = S[j + 2]; P.array[o + 3] = S[j + 3]; Q.array[o + 1] = 1; A.array[o] = U.uTime.value; A.array[o + 1] = 1.5 * S[j + 4] * 2; A.array[o + 2] = 2; }
    for (const a of this.sA) a.needsUpdate = true; this.sg.instanceCount = n; this.sm.visible = n > 0; S.length = 0;
  }
}
let chunkGeo = null;
function makeChunks() { chunkGeo = []; const C = [0xb5622a, 0x6b6a6c, 0x3a3d42, 0x8c4a26, 0xd08a2c]; for (let i = 0; i < 7; i++) { const k = new Kit(.12); k.s = 99 + i * 77; k.color(C[i % 5]); if (i % 3 === 0) { k.torus(.07, .025, 7, 4); } else if (i % 3 === 1) k.box(.18, .05, .13, .015); else { k.cyl(.035, .035, .16, 6); k.color(0x9a9488).push().tr(0, .08, 0).cyl(.06, .06, .04, 6).pop(); } chunkGeo.push(k.geometry()); } }
export const fx = new Fx();
