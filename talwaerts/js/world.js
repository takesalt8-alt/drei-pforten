// Gelände in Abschnitten von 40 m, dazu Bäume, Felsen, Tore, Schanzen, Lift, Ziel, Himmel und Berge.
import * as T from '../vendor/three.module.min.js';
import { CH, SEG } from './course.js';
import { clamp, lerp, noise, rng, smooth } from './util.js';

const V = (x, y, z) => new T.Vector3(x, y, z), C = c => new T.Color(c), Mx = new T.Matrix4(), Q = new T.Quaternion(), UP = V(0, 1, 0), EU = new T.Euler();
const IN = 24, OUT = [0, .9, 2.2, 4, 6.5, 10, 14, 19, 26, 35, 47, 62, 82], ROWS = 32, COLS = IN + (OUT.length - 1) * 2, STEP = CH / ROWS;
export const PAINT = { blau: '#1d5fc4', rot: '#d8342b', schwarz: '#20242e', gelb: '#f2b51d' };

// Farbige Einzelteile zu einem Netz mit Eckfarben zusammenfügen
export function join(parts) {
  const P = [], N = [], K = [];
  for (const [g0, col, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, c = C(col === undefined ? '#fff' : typeof col == 'function' ? '#fff' : col);
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); const q = typeof col == 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : c; K.push(q.r, q.g, q.b); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return g;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
const vc = new T.MeshLambertMaterial({ vertexColors: true });

function spruce(green) {
  const parts = [[new T.CylinderGeometry(.13, .22, 1.2, 5, 1, true), '#5b3b34', at(0, .4, 0)]], dark = C(green).multiplyScalar(.62), mid = C(green), snow = C('#ffffff'), frost = mid.clone().lerp(snow, .3);
  const T0 = [[.7, 1.75, 1.7], [1.75, 1.42, 1.6], [2.75, 1.08, 1.5], [3.65, .72, 1.35]];
  T0.forEach(([y, r, h], j) => {
    const n = 9, pos = [], ap = [0, y + h, 0], rim = i => { const a = i / n * Math.PI * 2 + j * .7, q = i % 2 ? r * .74 : r; return [Math.cos(a) * q, y + (i % 2 ? .2 : -.08), Math.sin(a) * q]; }, m = i => { const e = rim(i); return [e[0] * .5, lerp(e[1], ap[1], .5) + .05, e[2] * .5]; };
    for (let i = 0; i < n; i++) { const a = rim(i), b = rim((i + 1) % n), c = m(i), d = m((i + 1) % n); pos.push(...ap, ...d, ...c, ...c, ...d, ...b, ...c, ...b, ...a, ...a, ...b, 0, y + .25, 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    parts.push([g, (x, yy, z) => { const t = (yy - y) / h; return t < .3 ? (Math.hypot(x, z) < .05 ? dark : mid) : t > .9 ? snow : frost; }]);
  });
  return join(parts);
}
const rock = () => {
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .85 + .28 * noise(x * 1.7 + 5, z * 1.7 + y * 2.1); p.setXYZ(i, x * k * 1.15, y * k * .85, z * k); }
  return join([[g, (x, y) => y > .38 ? C('#f4f8fc') : C('#5a647c')]]);
};
const snowman = () => join([
  [new T.IcosahedronGeometry(.58, 2), '#ffffff', at(0, .48, 0)], [new T.IcosahedronGeometry(.42, 2), '#ffffff', at(0, 1.18, 0)], [new T.IcosahedronGeometry(.3, 2), '#ffffff', at(0, 1.72, 0)],
  [new T.ConeGeometry(.06, .4, 6), '#f07f22', at(0, 1.72, .45, Math.PI / 2)], [new T.CylinderGeometry(.2, .22, .32, 10), '#20242e', at(0, 2.08, 0, 0, 0, .12)], [new T.CylinderGeometry(.34, .34, .04, 12), '#20242e', at(.02, 1.94, 0, 0, 0, .12)],
  [new T.TorusGeometry(.3, .07, 5, 12), '#d8342b', at(0, 1.47, 0, Math.PI / 2)], ...[-.1, .1].map(x => [new T.IcosahedronGeometry(.035, 0), '#20242e', at(x, 1.8, .28)]), ...[1.05, 1.25].map(y => [new T.IcosahedronGeometry(.04, 0), '#20242e', at(0, y, .43)]),
  ...[-1, 1].map(q => [new T.CylinderGeometry(.02, .03, .8, 4), '#5b3b34', at(q * .65, 1.35, 0, 0, 0, -q * 1.05)])]);

const snowVert = m => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT; varying vec4 vT; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vT; varying vec3 vW; uniform vec3 uSun,uSunC; uniform float uSpark;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float u=vT.x, edge=vT.y, ice=vT.z; float pis=1.-smoothstep(-.25,.35,edge);
 float w=fwidth(u)*4.2; float cord=sin(u*26.)*clamp(1.-w*1.4,0.,1.);
 float lane=abs(fract(u/4.6)-.5); float ln=smoothstep(.485,.5,lane);
 diffuseColor.rgb*=1.-pis*(1.-ice)*(.055*cord+.05*ln+.03);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.78,.93),ice*pis*.75);
 float e2=smoothstep(.5,0.,abs(edge-.1)); diffuseColor.rgb*=1.-.07*e2; }`)
      .replace('#include <opaque_fragment>', `
 { vec3 vd=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW); vec3 cell=floor(vW*48.); float r=h3(cell); vec3 hn=normalize(vec3(h3(cell+7.)-.5,.9,h3(cell+3.)-.5));
 float sp=step(.972,r)*pow(max(dot(hn,normalize(vd+uSun)),0.),24.)*smoothstep(17.,3.,dist);
 outgoingLight+=uSunC*sp*uSpark;
 vec3 rf=reflect(-vd,vec3(0.,1.,0.)); outgoingLight+=uSunC*vT.z*pow(max(dot(rf,uSun),0.),18.)*.35;
 outgoingLight+=vec3(1.,.74,.4)*vT.w*diffuseColor.rgb; }
#include <opaque_fragment>`);
  };
  return m;
};

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.r = renderer; this.root = new T.Group(); scene.add(this.root);
    this.u = { uSun: { value: V(0, 1, 0) }, uSunC: { value: C('#fff') }, uSpark: { value: 1 } };
    this.snow = new T.MeshLambertMaterial(); this.snow.userData.u = this.u; snowVert(this.snow);
    this.sun = new T.DirectionalLight('#fff', 2); this.sun.castShadow = true; const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.bias = -.0006; sh.normalBias = .06; const c = sh.camera; c.left = -48; c.right = 48; c.top = 48; c.bottom = -48; c.near = 1; c.far = 300;
    this.hemi = new T.HemisphereLight('#fff', '#fff', 1.5); this.lamp = new T.PointLight('#ffc06a', 0, 26, 1.4); scene.add(this.sun, this.sun.target, this.hemi, this.lamp);
    scene.fog = new T.Fog('#fff', 100, 400); this.chunks = []; this.buildSky();
    this.rockG = rock(); this.manG = snowman(); this.poleM = vc;
    this.lampG = join([[new T.CylinderGeometry(.08, .13, 8, 6), '#3a4256', at(0, 4, 0)], [new T.BoxGeometry(.9, .35, .35), '#fff', at(-.4, 8, 0, 0, 0, .4)]]);
    this.lampG.attributes.color.array.forEach((v, i, a) => { if (v > .95) a[i] = 1; });
    this.glow = this.sprite(['rgba(255,226,160,1)', 'rgba(255,190,100,.35)', 'rgba(255,170,80,0)']);
  }
  sprite(st) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); st.forEach((s, i) => g.addColorStop([0, .25, 1][i], s)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }

  buildSky() {
    this.skyM = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: C('#fff') }, b: { value: C('#fff') }, c: { value: C('#fff') }, sun: { value: V(0, 1, 0) }, sc: { value: C('#fff') }, ray: { value: 0 }, night: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: `varying vec3 d;uniform vec3 a,b,c,sun,sc;uniform float ray,night;
float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec3 n=normalize(d);float y=n.y;vec3 k=mix(c,b,smoothstep(-.02,.26,y));k=mix(k,a,smoothstep(.2,.85,y));
float m=dot(n,sun);vec3 r=normalize(cross(sun,vec3(0.,1.,0.))),u=cross(r,sun);float an=atan(dot(n,u),dot(n,r));
float s=smoothstep(-.12,.12,sin(an*14.));k+=sc*ray*s*smoothstep(-.1,.9,m)*(1.-smoothstep(.992,.997,m));
k+=sc*.22*pow(max(m,0.),10.);k=mix(k,sc*1.08,smoothstep(.9958,.9968,m)*(1.-night*.15));
if(night>.5){vec3 q=floor(n*170.);float t=h(q);k+=step(.9972,t)*smoothstep(.05,.4,y)*(.4+.6*h(q+3.));}
gl_FragColor=vec4(k,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    this.sky = new T.Mesh(new T.SphereGeometry(1, 32, 24), this.skyM); this.sky.scale.setScalar(2500); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.mtM = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); this.mt = new T.Mesh(new T.BufferGeometry(), this.mtM); this.mt.frustumCulled = false; this.scene.add(this.mt);
  }
  mountains(th, seed) {
    const P = [], K = [], sun = V(...th.dir).normalize(), snow = C(th.snow), rk = C(th.rock), hz = C(th.haze), sh = C(th.sky).lerp(C(th.rock), .3), sc = C(th.sun), dim = th.night ? .32 : 1;
    const ring = (r0, r1, H, A, R, hazeK, off) => {
      const p = (i, j) => { const a = (i + (j % 2) * .5) / A * Math.PI * 2, t = j / R, r = lerp(r0, r1, t), q = i % A, w = Math.cos(a) * 3.1 + off, z = Math.sin(a) * 3.1 + off; const rid = 1 - Math.abs(noise(w * 1.7 + t * .5, z * 1.7)), h = H * Math.pow(t, .85) * (.44 + .55 * rid * rid + .16 * noise(w * 7 + t * 3, z * 7 + q * 0)) * (j == 0 ? 0 : 1); return V(Math.cos(a) * r, h - 260 + (j ? noise(i * 1.3 + off, j * 2.1) * H * .05 : 0), Math.sin(a) * r); };
      for (let i = 0; i < A; i++) for (let j = 0; j < R; j++) {
        const o = j % 2, a = p(i, j), b = p(i + 1, j), c = p(i, j + 1), d = p(i + 1, j + 1);
        for (const [x, y, z] of o ? [[a, d, b], [a, c, d]] : [[a, c, b], [b, c, d]]) {
          const n = y.clone().sub(x).cross(z.clone().sub(x)).normalize(); if (n.y < 0) n.negate();
          const my = (x.y + y.y + z.y) / 3, steep = 1 - n.y, sn = clamp((my + 260) / H * 1.5 + .35 - steep * 1.15 + noise(i * .9, j * 1.7) * .3) > .42, l = clamp(n.dot(sun) * 1.15 + .1);
          const k = (sn ? sh.clone().lerp(snow.clone().multiply(sc), l) : rk.clone().multiplyScalar(.75 + .5 * l)).multiplyScalar(dim).lerp(hz, clamp(hazeK + (1 - smooth(-200, H * .55, my)) * (1 - hazeK)));
          P.push(...x.toArray(), ...y.toArray(), ...z.toArray()); for (let q = 0; q < 3; q++) K.push(k.r, k.g, k.b);
        }
      }
    };
    ring(1500, 2150, 820, 150, 9, .34, seed); ring(950, 1420, 400, 120, 7, .06, seed + 7.3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); this.mt.geometry.dispose(); this.mt.geometry = g;
    this.mtM.side = T.DoubleSide;
  }

  load(course, th) {
    this.c = course; this.th = th; this.t = 0;
    for (const m of [...this.root.children]) { this.root.remove(m); m.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && o.userData.own) o.geometry.dispose(); }); }
    this.chunks = []; this.treeG?.dispose(); this.treeG = spruce(th.tree);
    this.near = Math.ceil(th.far / CH) + 1;
    const f = this.scene.fog; f.color.set(th.haze); f.near = th.near; f.far = th.far; this.r.setClearColor(th.haze);
    const u = this.skyM.uniforms; u.a.value.set(th.top); u.b.value.set(th.mid); u.c.value.set(th.haze); u.sun.value.set(...th.dir).normalize(); u.sc.value.set(th.sun); u.ray.value = th.rays; u.night.value = th.night || 0;
    this.sd = V(...th.dir).normalize(); this.sun.color.set(th.sun); this.sun.intensity = th.sunI; this.hemi.color.set(th.sky); this.hemi.groundColor.set(th.gnd); this.hemi.intensity = th.amb; this.snow.color.set(th.snow);
    this.u.uSun.value.copy(this.sd); this.u.uSunC.value.set(th.sun); this.u.uSpark.value = th.night ? 1 : th.fall > 1 ? .5 : 1.6; this.mountains(th, course.def.seed);
    this.gm = []; if (course.gates.length) this.buildGates(); if (course.def.lift) this.buildLift(course.def.lift); if (isFinite(course.L)) this.buildFinish(); this.buildStart();
  }
  dispose(k) { this.root.remove(k.g); k.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); }

  chunk(i) {
    const c = this.c, s0 = i * CH, y0 = c.base(s0), g = new T.Group(); g.position.set(0, y0, -s0); const R = ROWS + 3, pos = new Float32Array(R * COLS * 3), H = [];
    const lit = (u, s) => { if (!this.th.night) return 0; let l = 0; for (const j of [i - 1, i, i + 1]) { const sd = j % 2 ? 1 : -1, ds = s - (j + .5) * CH, du = u - sd * (c.at((j + .5) * CH).w - 1.5); l += Math.exp(-(ds * ds / 190 + du * du / 130)); } return l * .46; };
    const aT = new Float32Array((ROWS + 1) * COLS * 4), P = new Float32Array((ROWS + 1) * COLS * 3), N = new Float32Array((ROWS + 1) * COLS * 3);
    for (let r = 0; r < R; r++) {
      const s = s0 + (r - 1) * STEP, a = c.at(s), cx = c.cx(s);
      for (let q = 0; q < COLS; q++) {
        const L = OUT.length - 1, u = q < L ? -a.w - OUT[L - q] : q > L + IN - 1 ? a.w + OUT[q - L - IN + 1] : lerp(-a.w, a.w, (q - L) / (IN - 1)), x = cx + u, k = (r * COLS + q) * 3;
        pos[k] = x; pos[k + 1] = c.ground(x, s, a, cx) - y0; pos[k + 2] = -(s - s0);
        if (r > 0 && r < R - 1) { const j = ((r - 1) * COLS + q) * 4; aT[j] = u; aT[j + 1] = Math.abs(u) - a.w; aT[j + 2] = a.ice; aT[j + 3] = lit(u, s); }
      }
    }
    for (let r = 1; r < R - 1; r++) for (let q = 0; q < COLS; q++) {
      const k = (r * COLS + q) * 3, a = q ? k - 3 : k, b = q < COLS - 1 ? k + 3 : k, m = k - COLS * 3, n = k + COLS * 3, o = ((r - 1) * COLS + q) * 3;
      const ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2], bx = pos[m] - pos[n], by = pos[m + 1] - pos[n + 1], bz = pos[m + 2] - pos[n + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (y < 0) { x = -x; y = -y; z = -z; } const l = Math.hypot(x, y, z);
      N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; P[o] = pos[k]; P[o + 1] = pos[k + 1]; P[o + 2] = pos[k + 2];
    }
    if (!this.idx) { const I = []; for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS - 1; q++) { const a = r * COLS + q; I.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS); } this.idx = new T.BufferAttribute(new Uint16Array(I), 1); }
    const G = new T.BufferGeometry(); G.setIndex(this.idx); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('aT', new T.BufferAttribute(aT, 4)); G.computeBoundingSphere();
    const m = new T.Mesh(G, this.snow); m.receiveShadow = true; m.userData.own = 1; g.add(m);
    // Bäume, Felsen, Schneemänner
    const ob = [...(c.ob[i] || []).filter(o => !o.gone), ...c.trees(i)], put = (list, geo, f, shadow = true) => {
      if (!list.length) return; const im = new T.InstancedMesh(geo, vc, list.length); im.castShadow = shadow; im.receiveShadow = false;
      list.forEach((o, n) => { f(o, n, im); }); im.computeBoundingSphere(); g.add(im); return im;
    }, y = o => c.ground(o.x, o.s) - y0, r = rng(i * 7 + 3), col = C('#fff');
    put(ob.filter(o => o.t == 't'), this.treeG, (o, n, im) => {
      const z = 1.12 * o.z; o.r = .42; im.setMatrixAt(n, Mx.compose(V(o.x, y(o) - .12, -(o.s - s0)), Q.setFromEuler(EU.set((r() - .5) * .08, r() * 6.3, (r() - .5) * .08)), V(z, z * (.95 + r() * .4), z)));
      const v = .82 + r() * .3; col.setRGB(v, v, v); if (this.th.night) { const l = lit(o.x - c.cx(o.s), o.s) * 2.6; col.setRGB(v + l, v + l * .72, v + l * .4); } im.setColorAt(n, col);
    });
    put(ob.filter(o => o.t == 'r'), this.rockG, (o, n, im) => { o.r = .95 * o.z; im.setMatrixAt(n, Mx.compose(V(o.x, y(o) + .15 * o.z, -(o.s - s0)), Q.setFromEuler(EU.set(0, r() * 6, 0)), V(o.z, o.z, o.z))); });
    const men = ob.filter(o => o.t == 'm'), im = put(men, this.manG, (o, n, im) => { o.r = .7; im.setMatrixAt(n, Mx.compose(V(o.x, y(o), -(o.s - s0)), Q.setFromEuler(EU.set(0, Math.PI - (o.x - c.cx(o.s)) * .03, 0)), V(1, 1, 1))); }); men.forEach((o, n) => { o.im = im; o.n = n; });
    // Pistenmarkierung
    const marks = []; for (const s of [s0 + 10, s0 + 30]) if (s > 12 && s < c.L - 6) for (const sd of [-1, 1]) if (c.side(sd) > 0) marks.push({ s, sd, x: c.cx(s) + sd * (c.at(s).w + .7) });
    put(marks.filter(o => o.sd < 0), this.mark(0), (o, n, im) => im.setMatrixAt(n, Mx.makeTranslation(o.x, y(o), -(o.s - s0)))); put(marks.filter(o => o.sd > 0), this.mark(1), (o, n, im) => im.setMatrixAt(n, Mx.makeTranslation(o.x, y(o), -(o.s - s0))));
    if (this.th.night) {
      const s = s0 + CH / 2, sd = i % 2 ? 1 : -1, x = c.cx(s) + sd * (c.at(s).w + 1.6), yy = c.ground(x, s) - y0, l = new T.Mesh(this.lampG, vc); l.position.set(x, yy, -CH / 2); l.scale.x = sd; const q = new T.Sprite(this.glowM ||= new T.SpriteMaterial({ map: this.glow, blending: T.AdditiveBlending, depthWrite: false, fog: false })); q.position.set(x - sd * .4, yy + 7.9, -CH / 2); q.scale.setScalar(5); g.add(l, q);
    }
    for (const sd of [-1, 1]) if (c.side(sd) < 0) g.add(this.net(s0, y0, sd));
    for (const l of [c.kick[Math.floor(s0 / SEG)], c.kick[Math.floor((s0 + CH - .01) / SEG)]].filter((v, n, a) => v && a.indexOf(v) == n)) for (const k of l) if (k.s >= s0 && k.s < s0 + CH) g.add(this.kicker(k, s0, y0));
    this.root.add(g); return { i, g, ob: ob.filter(o => !o.deco || Math.abs(o.x - c.cx(o.s)) < c.at(o.s).w + 23) };
  }
  mark(right) {
    const k = 'mk' + right + this.c.def.grade; return this[k] ||= join([[new T.CylinderGeometry(.035, .035, 1.7, 5), right ? '#f27a1a' : PAINT[this.c.def.grade], at(0, .85, 0)], [new T.CylinderGeometry(.27, .27, .05, 14), PAINT[this.c.def.grade], at(0, 1.75, 0, Math.PI / 2)]]);
  }
  net(s0, y0, sd) {
    if (!this.netM) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#e8482c'; x.lineWidth = 7; x.beginPath(); for (const [a, b, d, e] of [[0, 0, 64, 64], [64, 0, 0, 64]]) { x.moveTo(a, b); x.lineTo(d, e); } x.stroke();
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; this.netM = new T.MeshLambertMaterial({ map: t, alphaTest: .35, side: T.DoubleSide });
    }
    const c = this.c, P = [], U = [], I = [], n = 16; for (let i = 0; i <= n; i++) { const s = s0 + i * CH / n, x = c.cx(s) + sd * (c.at(s).w + 1.7), y = c.ground(x, s) - y0; P.push(x, y - .1, -(s - s0), x, y + 1.35, -(s - s0)); U.push(i * CH / n / .5, 0, i * CH / n / .5, 2.9); if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new T.Mesh(g, this.netM); m.userData.own = 1; m.castShadow = true; return m;
  }
  kicker(k, s0, y0) {
    const c = this.c, nx = 16, ns = 12, W = k.w + 3.2, P = [], K = [], I = [], sn = C(this.th.snow), bl = C('#2f7fe0'), lip = C(this.th.sky).lerp(sn, .35), add = (x, s, y, col) => { P.push(x, y - y0, -(s - s0)); K.push(col.r, col.g, col.b); };
    for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) { const s = k.s + k.L * Math.min(j / ns, .9995), x = k.x + k.d * (s - k.s) + (i / nx - .5) * W, e = Math.abs(i / nx - .5) * W; add(x, s, c.h(x, s) + .035, e < k.w / 2 && (j == ns || j > 1 && j < ns && e > k.w / 2 - .7 && j % 2 == 0) ? bl : sn); }
    for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const o = P.length / 3, S = k.s + k.L; for (let i = 0; i <= nx; i++) { const x = k.x + k.d * k.L + (i / nx - .5) * W; add(x, S, c.h(x, S - .004) + .035, lip); add(x, S + .15, c.ground(x, S) - .2, lip); }
    for (let i = 0; i < nx; i++) { const a = o + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new T.Mesh(g, this.kM ||= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; m.userData.own = 1; return m;
  }
  buildGates() {
    const pole = new T.CylinderGeometry(.035, .035, 2.1, 6), cloth = new T.PlaneGeometry(1.15, .62, 1, 1), mk = c => join([[pole, c, at(-.58, 1.05, 0)], [pole, c, at(.58, 1.05, 0)], [cloth, c, at(0, 1.5, 0)], [new T.PlaneGeometry(1.15, .13), '#fff', at(0, 1.5, .01)]]);
    this.gg ||= [mk('#e0392e'), mk('#1f63d0'), mk('#f2b51d')]; const m = this.gateM ||= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); let n = 0;
    for (const g of this.c.gates) { const k = g.side ? n++ % 2 : 2; for (const sd of [-1, 1]) { const o = new T.Mesh(this.gg[k], m), x = g.x + sd * (g.hw + .62); o.position.set(x, this.c.ground(x, g.s) - .05, -g.s); o.castShadow = true; o.visible = false; o.userData = { g, bend: 0, v: 0, x }; this.root.add(o); this.gm.push(o); } }
  }
  hitGate(x, s, v) { for (const o of this.gm) if (Math.abs(o.userData.g.s - s) < .8 && Math.abs(o.userData.x - x) < 1) { o.userData.v = -v * .55; return true; } return false; }
  buildLift(sd) {
    const c = this.c, tops = this.lt = []; const G = join([[new T.CylinderGeometry(.22, .34, 11, 7), '#8d99ad', at(0, 5.5, 0)], [new T.BoxGeometry(4.4, .28, .35), '#8d99ad', at(0, 11, 0)], [new T.BoxGeometry(.5, .3, 1.5), PAINT.gelb, at(-2, 11.1, 0)], [new T.BoxGeometry(.5, .3, 1.5), PAINT.gelb, at(2, 11.1, 0)]]);
    for (let s = -90; s < c.L + 60; s += 60) { const x = c.cx(s) + sd * (c.at(s).w + 10); tops.push(V(x, c.ground(x, s) + 11.3, -s)); }
    const im = new T.InstancedMesh(G, vc, tops.length); tops.forEach((p, i) => im.setMatrixAt(i, Mx.makeTranslation(p.x, p.y - 11.3, p.z))); im.castShadow = true; im.frustumCulled = false; this.root.add(im);
    const P = []; for (const q of [-2, 2]) for (let i = 0; i < tops.length - 1; i++) P.push(tops[i].x + q, tops[i].y, tops[i].z, tops[i + 1].x + q, tops[i + 1].y, tops[i + 1].z);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#4a546a' })); l.frustumCulled = false; l.userData.own = 1; this.root.add(l);
    const ch = join([[new T.CylinderGeometry(.04, .04, 2.4, 5), '#4a546a', at(0, -1.2, 0)], [new T.BoxGeometry(1.9, .1, .6), PAINT.rot, at(0, -2.5, -.1)], [new T.BoxGeometry(1.9, .7, .08), PAINT.rot, at(0, -2.15, .22)], [new T.BoxGeometry(1.9, .06, .06), '#4a546a', at(0, -2.7, -.65)]]);
    this.chairs = new T.InstancedMesh(ch, vc, 44); this.chairs.frustumCulled = false; this.chairs.castShadow = true; this.root.add(this.chairs);
  }
  moveLift(ps) {
    if (!this.c.def.lift) return; const L = this.lt, n = L.length - 1; for (let i = 0; i < 44; i++) {
      const up = i % 2, gap = 24, d = this.t * 2.6 * (up ? -1 : 1), k0 = Math.floor((ps - 30 - d) / gap), s = clamp((k0 + (i >> 1)) * gap + d + 90, 0, n * 60 - .1), j = Math.floor(s / 60), t = s / 60 - j;
      Mx.compose(V(lerp(L[j].x, L[j + 1].x, t) + (up ? 2 : -2), lerp(L[j].y, L[j + 1].y, t), lerp(L[j].z, L[j + 1].z, t)), Q.setFromEuler(EU.set(0, up ? 0 : Math.PI, Math.sin(this.t * 1.3 + i) * .04)), V(1, 1, 1)); this.chairs.setMatrixAt(i, Mx);
    } this.chairs.instanceMatrix.needsUpdate = true;
  }
  text(str, w, h, bg, fg, size) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `800 ${size}px Jost, Futura, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(str, w / 2, h * .53); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  arch(s, str, col) {
    const c = this.c, w = c.at(s).w + .5, x = c.cx(s), y = c.base(s), g = new T.Group(); g.position.set(x, y, -s); g.rotation.y = -Math.atan(c.dcx(s)); const mat = new T.MeshLambertMaterial({ color: col });
    for (const q of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.55, .75, 7.6, 12), mat); p.position.set(q * w, 2.6, 0); p.castShadow = true; g.add(p); const e = new T.Mesh(new T.SphereGeometry(.62, 12, 8), mat); e.position.set(q * w, 6.4, 0); g.add(e); }
    const b = new T.Mesh(new T.BoxGeometry(w * 2, 2.1, .5), [mat, mat, mat, mat, new T.MeshLambertMaterial({ map: this.text(str, 1024, 112, col, '#fff6e2', 92) }), mat]); b.position.y = 6.2; b.castShadow = true; g.add(b); this.root.add(g);
  }
  buildFinish() {
    const c = this.c, L = c.L; this.arch(L, 'ZIEL', '#d8342b'); const r = rng(9), n = 90, body = new T.InstancedMesh(new T.CapsuleGeometry(.26, .75, 3, 8), new T.MeshLambertMaterial(), n), head = new T.InstancedMesh(new T.SphereGeometry(.19, 8, 6), new T.MeshLambertMaterial(), n), cols = ['#d8342b', '#1d5fc4', '#f2b51d', '#1f7a5c', '#7a3fa0', '#f27a1a', '#20242e', '#e88fb0'];
    this.fans = []; for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1, s = L - 34 + r() * 62, x = c.cx(s) + sd * (c.at(s).w + 1.6 + r() * 3.4); this.fans.push([x, c.ground(x, s), -s, r() * 6, 2 + r() * 3]); body.setColorAt(i, C(cols[Math.floor(r() * 8)])); head.setColorAt(i, C(cols[Math.floor(r() * 8)])); }
    body.castShadow = true; body.frustumCulled = head.frustumCulled = false; this.fb = body; this.fh = head; this.root.add(body, head);
    // Zielbande, damit niemand über das Ende hinausschaut
    const s = L + 95, w = new T.Mesh(new T.BoxGeometry(44, 1.4, .5), new T.MeshLambertMaterial({ map: this.text('TALWÄRTS   TALWÄRTS   TALWÄRTS', 2048, 66, '#1d3a7a', '#fff6e2', 52) })); w.position.set(c.cx(s), c.base(s) + .6, -s); this.root.add(w);
  }
  buildStart() {
    const c = this.c, x = c.cx(0), y = c.base(0), g = new T.Group(); g.position.set(x, y, 0); const P = (geo, col, m) => [geo, col, m], w = '#7a4a34', B = (a, b, d) => new T.BoxGeometry(a, b, d);
    const m = new T.Mesh(join([P(B(.12, 1.3, .12), '#d8342b', at(-1.1, .6, .4)), P(B(.12, 1.3, .12), '#d8342b', at(1.1, .6, .4)),
    P(B(6.4, 3, 4.6), w, at(-7.6, 1.3, 8)), P(B(7.4, .3, 3.3), '#fbfcff', at(-7.6, 3.6, 6.8, .5)), P(B(7.4, .3, 3.3), '#fbfcff', at(-7.6, 3.6, 9.3, -.5)), P(B(1.2, 2, .1), '#3a231c', at(-8.8, .9, 5.66)), P(B(1.5, 1, .1), '#ffd98a', at(-6.2, 1.5, 5.66)), P(B(1.7, .1, .16), '#fbfcff', at(-6.2, .95, 5.62))]), vc); m.castShadow = true; g.add(m); this.root.add(g);
  }
  update(dt, cam, ps, py, px, budget = 1) {
    this.t += dt; const a = Math.floor((ps - 36) / CH), b = Math.floor((ps - 30) / CH) + this.near, last = isFinite(this.c.L) ? Math.floor((this.c.L + 300) / CH) : 1e9;
    this.chunks = this.chunks.filter(k => k.i >= a && k.i <= b || (this.dispose(k), false));
    for (let i = Math.max(a, -2); i <= Math.min(b, last) && budget > 0; i++) if (!this.chunks.some(k => k.i == i)) { this.chunks.push(this.chunk(i)); budget--; }
    this.sky.position.copy(cam.position); this.mt.position.set(cam.position.x, cam.position.y - 40, cam.position.z);
    // Schattenkarte rastet auf ganze Texel ein, sonst flimmern die Kanten
    const f = V(px, py, -ps - 26), l = this.sun; l.position.copy(f).addScaledVector(this.sd, 130); l.target.position.copy(f); l.target.updateMatrixWorld(); l.updateMatrixWorld();
    const sc = l.shadow.camera; sc.position.copy(l.position); sc.lookAt(f); sc.updateMatrixWorld(); const q = f.clone().applyQuaternion(sc.quaternion.clone().invert()), tx = 96 / l.shadow.mapSize.x, o = V(-(q.x % tx), -(q.y % tx), 0).applyQuaternion(sc.quaternion); l.position.add(o); l.target.position.add(o); l.target.updateMatrixWorld();
    if (this.th.night) { const j = Math.floor(ps / CH), sd = j % 2 ? 1 : -1, s = (j + .5) * CH, x = this.c.cx(s) + sd * this.c.at(s).w; this.lamp.position.set(x, this.c.base(s) + 6.5, -s); this.lamp.intensity = 90 * smooth(20, 11, Math.abs(ps - s)); } else this.lamp.intensity = 0;
    for (const m of this.gm) { const u = m.userData, d = u.g.s - ps; m.visible = d > -12 && d < 260; if (u.bend || u.v) { u.v += (-u.bend * 160 - u.v * 5) * dt; u.bend = clamp(u.bend + u.v * dt, -1.35, .6); m.rotation.x = u.bend; if (Math.abs(u.bend) + Math.abs(u.v) < .004) u.bend = u.v = 0; } }
    this.moveLift(ps);
    if (this.fans && isFinite(this.c.L)) { const on = ps > this.c.L - 420; this.fb.visible = this.fh.visible = on; if (on) { this.fans.forEach(([x, y, z, p, v], i) => { const j = Math.abs(Math.sin(this.t * v + p)) * .28; this.fb.setMatrixAt(i, Mx.makeTranslation(x, y + .68 + j, z)); this.fh.setMatrixAt(i, Mx.makeTranslation(x, y + 1.46 + j, z)); }); this.fb.instanceMatrix.needsUpdate = this.fh.instanceMatrix.needsUpdate = true; } }
  }
  *near2(s) { for (const k of this.chunks) if (Math.abs((k.i + .5) * CH - s) < CH / 2 + 4) for (const o of k.ob) if (!o.gone && Math.abs(o.s - s) < 3) yield o; }
  smash(o) { o.gone = true; if (o.im) { o.im.setMatrixAt(o.n, Mx.makeScale(0, 0, 0)); o.im.instanceMatrix.needsUpdate = true; } }
}
