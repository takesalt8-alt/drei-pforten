// Feste Lampen werden in eine Lichtkarte über dem Grundriss gebacken (4 Gruppen in RGBA), mit Schatten an Wänden.
// Jedes Material liest sie im Shader; dazu kommen Schmutz, Pfützen und das Scheinwerferlicht des Zuges.
import * as T from '../vendor/three.module.min.js';
import { W, H, opaque, solid, inside, I, DOORS } from './map.js';
import { grimeTexture } from './tex.js';

export const LAMPS = [];     // {ch, x, y, z, r, p}
export const lamp = (ch, x, y, z, r, p) => { const l = { ch, x, y, z, r, p }; LAMPS.push(l); return l; };
const K = 4, LW = W * K, LH = H * K;
export const U = {
  uLM: { value: null }, uSol: { value: null }, uGr: { value: null }, uMS: { value: new T.Vector2(W, H) },
  uC0: { value: new T.Color(1, .06, .03) }, uC1: { value: new T.Color(.1, 1, .45) }, uC2: { value: new T.Color(.72, .95, .8) }, uC3: { value: new T.Color(1, .93, .76) },
  uTr: { value: new T.Vector4(-60, 45.5, 0, 0) }, uAmb: { value: new T.Color(.0016, .002, .0026) }, uT: { value: 0 },
};
export const BASE = [U.uC0, U.uC1, U.uC2, U.uC3].map(u => u.value.clone());
export function bakeLights() {
  const f = [0, 1, 2, 3].map(() => new Float32Array(LW * LH));
  const op = new Uint8Array(W * H); op.set(opaque); for (const d of DOORS) op[I(d[0], d[1])] = 1;
  for (const l of LAMPS) {
    const a = f[l.ch], x0 = Math.max(0, (l.x - l.r) * K | 0), x1 = Math.min(LW - 1, (l.x + l.r) * K | 0), z0 = Math.max(0, (l.z - l.r) * K | 0), z1 = Math.min(LH - 1, (l.z + l.r) * K | 0), h2 = (l.h || 2.2) ** 2;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const px = (i + .5) / K, pz = (j + .5) / K, dx = px - l.x, dz = pz - l.z, d = Math.sqrt(dx * dx + dz * dz); if (d > l.r) continue;
      if (solid[I(px | 0, pz | 0)]) continue;
      let vis = 1; const n = Math.ceil(d * 3); for (let s = 1; s < n; s++) { const t = s / n, cx = l.x + dx * t | 0, cz = l.z + dz * t | 0; if (inside(cx, cz) && op[I(cx, cz)]) { vis = 0; break; } }
      if (vis) { const q = 1 - d / l.r; a[j * LW + i] += l.p * q * q / (1 + d * d / h2) * 1.6; }
    }
  }
  const free = new Uint8Array(LW * LH); for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) free[j * LW + i] = solid[I(i / K | 0, j / K | 0)] ? 0 : 1;
  const tmp = new Float32Array(LW * LH);
  const blur = a => { for (let pass = 0; pass < 3; pass++) { for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) { const q = j * LW + i; let s = 0, w = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const u = i + x, v = j + y; if (u < 0 || v < 0 || u >= LW || v >= LH) continue; const e = v * LW + u; if (free[e] || pass > 1 && a[e] > 0) { s += a[e]; w++; } } tmp[q] = w ? s / w : 0; } a.set(tmp); } };
  f.forEach(blur);
  const d = new Uint8Array(LW * LH * 4); for (let i = 0; i < LW * LH; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = Math.min(255, Math.sqrt(f[c][i] / 2) * 255);
  const t = new T.DataTexture(d, LW, LH); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; U.uLM.value = t;
  // Nähe zu Wänden für weiche Eckschatten am Boden
  const S2 = 2, sw = W * S2, sh = H * S2, s = new Uint8Array(sw * sh * 4); for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { let v = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const u = (i + x) / S2 | 0, w = (j + y) / S2 | 0; v += !inside(u, w) || opaque[I(u, w)] ? 1 : 0; } s[(j * sw + i) * 4] = v / 9 * 255; s[(j * sw + i) * 4 + 3] = 255; }
  const st = new T.DataTexture(s, sw, sh); st.magFilter = st.minFilter = T.LinearFilter; st.needsUpdate = true; U.uSol.value = st;
  U.uGr.value = grimeTexture();
}
// o: {wet: Pfützen am Boden, grime: Stärke, glow: Uniform für Eigenlicht}
export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uWet: { value: o.wet || 0 }, uGrm: { value: o.grime ?? 1 }, uGlow: o.glow || { value: 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 wp=vec4(transformed,1.);mat3 wm=mat3(modelMatrix);vec3 wn=objectNormal;\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;\n#endif\nvWP=(modelMatrix*wp).xyz;vWN=normalize(wm*wn);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;varying vec3 vWN;uniform sampler2D uLM,uSol,uGr;uniform vec2 uMS;uniform vec3 uC0,uC1,uC2,uC3,uAmb;uniform vec4 uTr;uniform float uWet,uGrm,uGlow,uT;
vec3 lmc(vec2 p){vec4 t=texture2D(uLM,p/uMS);t*=t*2.;return t.r*uC0+t.g*uC1+t.b*uC2+t.a*uC3;}
float lum3(vec3 c){return dot(c,vec3(.3,.6,.1));}
float gPud=0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 gwn=normalize(vWN);vec2 guv=abs(gwn.y)>.5?vWP.xz:vec2(vWP.x+vWP.z,vWP.y*.45);
vec3 grm=texture2D(uGr,guv*.083).rgb;float grf=texture2D(uGr,guv*.31+.37).g;
if(uGrm>0.){float drip=abs(gwn.y)<.5?texture2D(uGr,vec2((vWP.x+vWP.z)*.55,vWP.y*.035)).g:grf;diffuseColor.rgb*=mix(1.,mix(.38,1.12,smoothstep(.15,.75,grm.r*.6+drip*.4)),uGrm);}
if(uWet>0.&&gwn.y>.6){gPud=smoothstep(1.-uWet*.72,1.06-uWet*.72,grm.b*.8+grf*.2);diffuseColor.rgb*=1.-gPud*.55;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.07,gPud);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal+vec3(sin(vWP.x*9.+uT*1.3),0.,cos(vWP.z*8.-uT))*.012,gPud*.96));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{vec2 lp=vWP.xz+gwn.xz*.35;vec3 L0=lmc(lp);const float e=.7;vec2 gd=vec2(lum3(lmc(lp+vec2(e,0.)))-lum3(lmc(lp-vec2(e,0.))),lum3(lmc(lp+vec2(0.,e)))-lum3(lmc(lp-vec2(0.,e))));
vec3 ld=normalize(vec3(gd/(lum3(L0)+.004)*1.4,1.).xzy);vec3 wn=inverseTransformDirection(normal,viewMatrix);
float nl=clamp(dot(wn,ld)*.62+.42,0.,1.1);
float ao=gwn.y>.5?1.-.6*texture2D(uSol,vWP.xz/uMS).r:1.;
vec3 L=L0*nl+uAmb;
float tx=vWP.x-uTr.x;if(uTr.z>0.){float ta=smoothstep(-1.5,5.,tx)*exp(-max(tx,0.)*.045)*exp(-abs(vWP.z-uTr.y)*.16);L+=vec3(1.,.93,.78)*uTr.z*ta*clamp(.35-wn.x*.9,0.05,1.2);}
reflectedLight.indirectDiffuse+=L*ao*material.diffuseColor*(1.+uGlow*6.);
if(gwn.y>.5){vec3 V=normalize(cameraPosition-vWP);vec3 R=reflect(-V,normalize(mix(wn,vec3(0.,1.,0.),.5)));float fr=.04+.96*pow(1.-max(V.y,0.),5.);vec3 sp=lmc(vWP.xz+R.xz/max(R.y,.12)*2.2);reflectedLight.indirectSpecular+=sp*fr*(1.-roughnessFactor)*(1.-roughnessFactor)*.75;}
totalEmissiveRadiance+=diffuseColor.rgb*uGlow*.5;}`);
  };
  m.customProgramCacheKey = () => 'lz';
  return m;
}
