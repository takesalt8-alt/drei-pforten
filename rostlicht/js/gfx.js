// Renderer, eigene Shader (ein einheitlicher Look für alles), Nachbearbeitung, Grafikstufen.
import * as THREE from '../vendor/three.module.min.js';
import { clamp } from './util.js';

export const NDL = 4; // bewegte Lichter gleichzeitig
const dl = []; const dc = [];
for (let i = 0; i < NDL; i++) { dl.push(new THREE.Vector4(0, -999, 0, 1)); dc.push(new THREE.Vector3()); }
function blank(r, g, b, a) { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }
export const U = {
  uTime: { value: 0 }, uLM: { value: blank(128, 128, 128, 255) }, uLD: { value: blank(128, 255, 128, 255) }, uNoise: { value: null },
  uMap: { value: new THREE.Vector4(1, 1, 0, 0) }, uAmbS: { value: new THREE.Vector3(.2, .2, .25) }, uAmbG: { value: new THREE.Vector3(.1, .08, .08) },
  uFog: { value: new THREE.Vector3(.02, .03, .04) }, uFogP: { value: new THREE.Vector4(.028, 0, .35, .25) },
  uPow: { value: new THREE.Vector3(1, 1, 1) }, uDL: { value: dl }, uDC: { value: dc },
  uLiqA: { value: new THREE.Vector3(.02, .2, .18) }, uLiqB: { value: new THREE.Vector3(.2, 1, .8) }, uExp: { value: 1 },
  uVP: { value: new THREE.Matrix4() }, uVL: { value: new THREE.Vector3(1, 1, 1) }, uVD: { value: new THREE.Vector3(0, 1, 0) }, uFloor: { value: 0 }
};
const LMS = '3.2'; // Helligkeitsumfang der Lichtkarte
export const LM_SCALE = 3.2;

const common = `precision highp float; precision highp int;
uniform float uTime,uExp; uniform vec4 uFogP; uniform vec3 uFog;
vec3 tone(vec3 c){ c*=uExp; c=c*(1.0+c*0.12)/(1.0+c*0.62); return sqrt(clamp(c,0.0,1.0)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`;

const VS = `#define VSH
${common}
in vec3 position; in vec4 normal; in vec4 color;
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
#ifdef VIEW
uniform mat4 uVP;
#endif
out vec3 vW; out vec3 vN; out vec4 vC; flat out float vT; out vec3 vO; out vec3 vCam;
uniform vec3 cameraPosition;
void main(){
  vC=color; vT=floor(normal.w*127.0+0.5); vO=position;
  vec4 w=modelMatrix*vec4(position,1.0);
  vN=mat3(modelMatrix)*normal.xyz;
#ifdef SWAY
  if(vT>6.5&&vT<7.5){ float s=sin(uTime*1.3+w.x*0.7+w.z*0.5)*0.05*(position.y>0.0?1.0:1.0); w.x+=s*color.a*3.0; w.z+=s*color.a*2.0; }
#endif
  vW=w.xyz; vCam=cameraPosition;
#ifdef VIEW
  gl_Position=uVP*(viewMatrix*w); gl_Position.z=gl_Position.z*0.04-gl_Position.w*0.95;
#else
  gl_Position=projectionMatrix*(viewMatrix*w);
#endif
}`;

const FS = `${common}
in vec3 vW; in vec3 vN; in vec4 vC; flat in float vT; in vec3 vO; in vec3 vCam;
uniform sampler2D uLM,uLD,uNoise; uniform vec4 uMap; uniform vec3 uAmbS,uAmbG,uPow,uLiqA,uLiqB;
uniform vec4 uDL[${NDL}]; uniform vec3 uDC[${NDL}]; uniform float uFloor;
#ifdef DYN
uniform vec4 uFlash; uniform float uSpawn; uniform vec3 uGlowC; uniform float uGlowA;
#endif
#ifdef VIEW
uniform vec3 uVL,uVD;
#endif
out vec4 o;
void main(){
  vec3 N=normalize(vN); vec3 alb=vC.rgb*vC.rgb; float glow=vC.a; float gm=glow;
  vec3 tv=vCam-vW; float dist=length(tv); vec3 V=tv/dist;
  float spec=0.0;
#ifdef DYN
  if(uSpawn<1.0){ float n=texture(uNoise,vO.xy*0.45+vO.z*0.3).r; float e=uSpawn*1.15-n; if(e<0.0) discard; glow=max(glow,smoothstep(0.12,0.0,e)); alb=mix(alb,vec3(1.0,0.5,0.15),smoothstep(0.12,0.0,e)); gm=glow; }
#endif
#ifdef VIEW
  vec3 L=uVL; vec3 ld=uVD;
  spec=0.35;
#else
  vec2 luv=(vW.xz+N.xz*0.4)*uMap.xy;
  vec3 L=texture(uLM,luv).rgb; float ao=texture(uLD,luv).a; L=L*L*${LMS}*uPow; vec3 ld=texture(uLD,luv).xyz*2.0-1.0;
#endif
#ifndef LOW
  // Material-Details aus der Rauschtextur
  if(vT>0.5&&vT<6.5){
    vec2 nu=abs(N.y)>0.6?vW.xz:(abs(N.x)>abs(N.z)?vW.zy:vW.xy);
    vec4 ns=texture(uNoise,nu*0.11);
    float g=ns.r*0.6+ns.g*0.4;
    if(vT<1.5||(vT>2.5&&vT<3.5)){ // Bodenplatten
      vec2 c=vW.xz; 
      float sz=vT<1.5?(uFloor<0.5?2.0:(uFloor<1.5?1.0:4.0)):0.25;
      vec2 f=abs(fract(c/sz)-0.5)*sz; vec2 fw=fwidth(c)*1.2+0.006;
      vec2 ln=smoothstep(vec2(sz*0.5-0.035)-fw,vec2(sz*0.5-0.02),f)*clamp(0.25*sz/fw,0.0,1.0);
      float l=max(ln.x,ln.y); alb*=1.0-l*0.55;
      float id=hash(floor(c/sz)); alb*=0.86+id*0.26; spec=(0.25+id*0.3)*(0.35+g);
      if(vT>2.5){ alb*=0.6; spec*=0.5; }
    } else if(vT<2.5){ // Wand: Laufspuren und Rost
      float run=texture(uNoise,vec2(nu.x*0.35,nu.y*0.035)).b; alb*=0.72+run*0.5; spec=0.12; }
    else if(vT<4.5){ alb*=0.6+g*0.8; }
    alb*=0.78+g*0.42;
  }
#endif
  if(vT>4.5&&vT<5.5){ // Flüssigkeit
    float a=texture(uNoise,vW.xz*0.06+vec2(uTime*0.013,uTime*0.009)).r,b=texture(uNoise,vW.xz*0.09-vec2(uTime*0.011,-uTime*0.015)).g;
    float w=smoothstep(0.42,0.75,a*0.55+b*0.6); alb=mix(uLiqA,uLiqB,w*w); glow=0.25+w*0.6; gm=w*0.8; spec=0.5;
  }
#ifdef DYN
  L=mix(vec3(dot(L,vec3(0.34))),L,0.5)*1.12;
#endif
  float up=N.y*0.5+0.5;
  vec3 amb=mix(uAmbG,uAmbS,up);
  float nl=dot(N,ld);
#ifndef VIEW
  amb*=0.45+0.55*ao;
#endif
  vec3 col=alb*(amb+L*(0.32+0.95*max(nl+0.18,0.0)));
#ifndef LOW
  // weiche Spiegelung der Lampen auf dem Boden
  #ifndef VIEW
  if(N.y>0.8&&spec>0.0){ vec3 R=reflect(-V,N); float h=3.2/max(R.y,0.12); vec2 ru=(vW.xz+R.xz*min(h,9.0))*uMap.xy; vec3 rl=texture(uLM,ru).rgb; rl*=rl; float fr=0.12+0.75*pow(1.0-max(dot(N,V),0.0),3.0); col+=rl*rl*uPow*${LMS}*fr*spec*0.8; }
  else
  #endif
  { vec3 H=normalize(ld+V+vec3(0.0,0.001,0.0)); float s=pow(max(dot(N,H),0.0),24.0); col+=L*s*(0.25+spec)*0.5; }
#endif
  for(int i=0;i<${NDL};i++){
#ifdef LOW
    if(i>1) break;
#endif
    vec3 d=uDL[i].xyz-vW; float q=dot(d,d); float r=uDL[i].w; float at=max(1.0-q/(r*r),0.0); if(at>0.0){ at*=at; col+=alb*uDC[i]*at*(0.25+0.9*max(dot(N,d*inversesqrt(q+0.01)),0.0)); }
  }
  // Randlicht für klare Silhouetten
#ifdef DYN
  float rim=pow(1.0-max(dot(N,V),0.0),3.0); col+=(L*0.5+uAmbS)*rim*0.55;
  alb=mix(alb,uGlowC,step(0.01,vC.a)*uGlowA); 
#endif
  col=mix(col,alb*(1.6+glow*2.6),smoothstep(0.0,0.6,glow));
#ifdef DYN
  col=mix(col,uFlash.rgb,uFlash.a); gm=max(gm,uFlash.a*0.5);
#endif
#ifndef VIEW
  float fd=dist*uFogP.x; float f=1.0-exp(-fd*sqrt(fd)); f=max(f,clamp((uFogP.y-vW.y)*uFogP.z,0.0,0.85)*smoothstep(0.0,8.0,dist)); f*=1.0-glow*0.45;
  col=mix(col,uFog+L*uFogP.w*0.35,clamp(f,0.0,1.0)); gm*=1.0-f*0.4;
#endif
  col=tone(col)+(hash(gl_FragCoord.xy)-0.5)/160.0;
  o=vec4(col,gm*0.9);
}`;

// Transparente Leuchtflächen (Lichtkegel, Scheiben, Barrieren)
const VSG = `${common}
in vec3 position; in vec4 normal; in vec4 color; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec3 cameraPosition;
out vec4 vC; out vec3 vW; out float vD; flat out float vT; out float vF;
void main(){ vC=color; vT=floor(normal.w*127.0+0.5); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vec3 d=cameraPosition-w.xyz; vD=length(d); vF=abs(dot(normalize(mat3(modelMatrix)*normal.xyz),d/vD)); gl_Position=projectionMatrix*(viewMatrix*w); }`;
const FSG = `${common}
in vec4 vC; in vec3 vW; in float vD; flat in float vT; in float vF; uniform sampler2D uNoise; uniform vec3 uPow; uniform vec4 uCol; out vec4 o;
void main(){
  vec3 c=vC.rgb*vC.rgb; float a=vC.a; c*=mix(vec3(1.0),uPow,step(vT,0.5));
  if(vT<0.5){ a*=smoothstep(0.0,0.7,vF)*smoothstep(0.3,2.5,vD); a*=0.75+0.5*texture(uNoise,vec2(vW.x+vW.z,vW.y)*0.06+uTime*0.01).r; }
  else if(vT<1.5){ a*=0.25+0.9*(1.0-vF); }              // Scheibe
  else if(vT<2.5){ float s=fract(vW.y*3.0-uTime*0.8); a*=0.45+0.55*smoothstep(0.6,1.0,s)+0.35*texture(uNoise,vW.xz*0.2+vW.y*0.3+uTime*0.15).r; } // Kraftfeld
  a*=uCol.a; c*=uCol.rgb; float f=exp(-vD*uFogP.x*0.8); c*=f;
  vec3 k=c*a*2.2; k=k/(1.0+k*0.4); o=vec4(k+(hash(gl_FragCoord.xy)-0.5)/200.0,a*0.35*f*uCol.a);
}`;

const FSQ_V = `precision highp float; in vec3 position; out vec2 v; void main(){ v=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }`;
const SKY_F = `${common}
in vec3 vD; uniform vec3 uS1,uS2,uS3; uniform vec4 uPl; uniform vec3 uPc; out vec4 o;
float h3(vec3 p){ return fract(sin(dot(p,vec3(17.1,113.5,71.7)))*43758.54); }
void main(){ vec3 d=normalize(vD); vec3 col=mix(uS1,uS2,smoothstep(-0.5,0.7,d.y+0.3*sin(d.x*3.0+d.z*2.0)));
 col+=uS3*pow(max(0.0,1.0-abs(d.y*1.3+0.35*d.x-0.25)),6.0)*0.55;
 vec3 g=d*70.0; vec3 id=floor(g); float r=h3(id); vec3 f=fract(g)-0.5; float s=step(0.94,r)*smoothstep(0.32,0.0,length(f))*(0.4+0.6*fract(r*91.0)); col+=vec3(0.9,0.95,1.0)*s*1.4;
 vec3 pc=normalize(uPl.xyz); float c=dot(d,pc); float R=uPl.w; float ang=acos(clamp(c,-1.0,1.0))/R; float gm=s*0.6;
 if(ang<1.0){ vec3 u=normalize(cross(pc,vec3(0.2,1.0,0.1))); vec3 w=cross(u,pc); vec2 q=vec2(dot(d,u),dot(d,w))/sin(R); float z=sqrt(max(0.0,1.0-dot(q,q))); vec3 n=vec3(q,z);
  float band=sin(q.y*14.0+sin(q.x*3.0+q.y*6.0)*0.6)*0.5+0.5; float li=max(dot(n,normalize(vec3(-0.6,0.45,0.35))),0.0); vec3 pcx=mix(uPc,uPc*vec3(0.55,0.4,0.42),band); col=pcx*(li*1.5+0.015)+uPc*pow(1.0-z,3.0)*0.6*(li+0.08); gm=0.12*li; }
 else col+=uPc*0.35*exp(-(ang-1.0)*9.0);
 o=vec4(tone(col)+(hash(gl_FragCoord.xy)-0.5)/160.0,gm); }`;
const DOWN = `precision highp float; in vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; out vec4 o;
void main(){ vec4 a=texture(t,v+px*vec2(-1,-1)),b=texture(t,v+px*vec2(1,-1)),c=texture(t,v+px*vec2(-1,1)),d=texture(t,v+px*vec2(1,1));
 if(first>0.5){ vec3 s=vec3(0.0); 
  s+=a.rgb*a.rgb*(a.a+smoothstep(0.86,1.0,max(a.r,max(a.g,a.b)))*0.25); s+=b.rgb*b.rgb*(b.a+smoothstep(0.86,1.0,max(b.r,max(b.g,b.b)))*0.25);
  s+=c.rgb*c.rgb*(c.a+smoothstep(0.86,1.0,max(c.r,max(c.g,c.b)))*0.25); s+=d.rgb*d.rgb*(d.a+smoothstep(0.86,1.0,max(d.r,max(d.g,d.b)))*0.25); o=vec4(s*0.25,1.0); }
 else o=(a+b+c+d)*0.25; }`;
const UPS = `precision highp float; in vec2 v; uniform sampler2D t,t2; uniform vec2 px; uniform float mixk; out vec4 o;
void main(){ vec4 s=texture(t,v+px*vec2(-1,-1))+texture(t,v+px*vec2(1,-1))+texture(t,v+px*vec2(-1,1))+texture(t,v+px*vec2(1,1)); s+=2.0*(texture(t,v+px*vec2(-1.6,0))+texture(t,v+px*vec2(1.6,0))+texture(t,v+px*vec2(0,1.6))+texture(t,v+px*vec2(0,-1.6))); o=s/12.0*mixk+texture(t2,v); }`;
const COMP = `precision highp float; in vec2 v; uniform sampler2D t,b; uniform float uB,uHurt,uTime,uCA,uSat; uniform vec3 uTint; out vec4 o;
void main(){ vec2 q=v-0.5; float r2=dot(q,q); vec3 c;
 if(uCA>0.001){ vec2 k=q*r2*uCA; c=vec3(texture(t,v+k).r,texture(t,v).g,texture(t,v-k).b); } else c=texture(t,v).rgb;
 vec3 bl=texture(b,v).rgb*uB; bl=sqrt(bl/(1.0+bl)); c=1.0-(1.0-c)*(1.0-bl*0.92);
 float l=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.0-2.0*c),0.35); c*=uTint;
 c*=1.0-r2*0.75; c=mix(c,vec3(0.75,0.06,0.03)*(0.3+l),clamp((r2*2.4-0.15)*uHurt,0.0,0.85));
 o=vec4(c+(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.0,vec2(12.9898,78.233)))*43758.5453)-0.5)/128.0,1.0); }`;

export const QUAL = {
  low: { name: 'Niedrig', cap: 1, low: true, bloom: false, msaa: 0, parts: 260, decals: 24, gibs: 26 },
  mid: { name: 'Mittel', cap: 1.5, low: false, bloom: true, msaa: 0, parts: 520, decals: 48, gibs: 48 },
  high: { name: 'Hoch', cap: 2, low: false, bloom: true, msaa: 4, parts: 900, decals: 80, gibs: 80 }
};
const allMats = [];
export function worldMat(defs = {}, extra = {}) {
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, defines: { ...defs }, uniforms: { ...U, ...extra } });
  if (gfx.q && gfx.q.low) m.defines.LOW = 1;
  allMats.push(m); return m;
}
export function dynMat(view = false) {
  const m = worldMat(view ? { DYN: 1, VIEW: 1 } : { DYN: 1 }, { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uSpawn: { value: 1 }, uGlowC: { value: new THREE.Vector3(1, 1, 1) }, uGlowA: { value: 0 } });
  return m;
}
export function freeMat(m) { const i = allMats.indexOf(m); if (i >= 0) allMats.splice(i, 1); m.dispose(); }
export function glowMat(col = [1, 1, 1, 1], side = THREE.DoubleSide) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VSG, fragmentShader: FSG, uniforms: { ...U, uCol: { value: new THREE.Vector4(...col) } }, transparent: true, depthWrite: false, side,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor
  });
}
function noiseTex() {
  // kachelbares Rauschen: R grob, G fein, B Streifen, A Körnung
  const n = 128, d = new Uint8Array(n * n * 4); let s = 77;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = (per) => { const g = []; for (let i = 0; i < per * per; i++) g.push(R()); return (x, y) => { x = x / n * per; y = y / n * per; const xi = x | 0, yi = y | 0; let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const q = (a, b) => g[(a % per) + (b % per) * per]; return (q(xi, yi) * (1 - fx) + q(xi + 1, yi) * fx) * (1 - fy) + (q(xi, yi + 1) * (1 - fx) + q(xi + 1, yi + 1) * fx) * fy; }; };
  const a = layer(4), b = layer(8), c = layer(16), e = layer(32), f = layer(64);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    d[i] = 255 * (a(x, y) * .45 + b(x, y) * .3 + c(x, y) * .25); d[i + 1] = 255 * (c(x, y) * .5 + e(x, y) * .3 + f(x, y) * .2);
    d[i + 2] = 255 * (e(x, y) * .55 + b(x, y) * .45); d[i + 3] = 255 * R();
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
class Gfx {
  init(canvas) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    const r = this.r; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping;
    const gl = r.getContext(); this.hf = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); U.uNoise.value = noiseTex();
    this.scene = new THREE.Scene(); this.scene.matrixAutoUpdate = false;
    this.cam = new THREE.PerspectiveCamera(62, 2, 0.08, 220);
    this.vfov = 62; this.scale = 1; this.auto = true; this.ftAvg = 16; this.stT = 0; this.goodT = 0; this.maxScale = 1; this.hurt = 0; this.ca = 0; this.sat = 1.08; this.tint = new THREE.Vector3(1, 1, 1); this.bloomK = 1.15;
    this.fsq = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
    this.fsq.frustumCulled = false; this.fcam = new THREE.Camera(); this.fsc = new THREE.Scene(); this.fsc.add(this.fsq);
    const M = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ_V, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.mDown = M(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = M(UPS, { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, mixk: { value: 1 } });
    this.mComp = M(COMP, { t: { value: null }, b: { value: null }, uB: { value: 1 }, uHurt: { value: 0 }, uTime: U.uTime, uCA: { value: 0 }, uSat: { value: 1 }, uTint: { value: this.tint } });
    this.sky = new THREE.Mesh(new THREE.IcosahedronGeometry(150, 2), new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'precision highp float; in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position.z=gl_Position.w*0.99999; }',
      fragmentShader: SKY_F, uniforms: { ...U, uS1: { value: new THREE.Vector3(.01, .012, .03) }, uS2: { value: new THREE.Vector3(.03, .02, .05) }, uS3: { value: new THREE.Vector3(.1, .05, .12) }, uPl: { value: new THREE.Vector4(.6, .35, -1, .55) }, uPc: { value: new THREE.Vector3(.8, .4, .2) } }
    }));
    this.sky.frustumCulled = false; this.sky.renderOrder = 5; this.scene.add(this.sky);
    this.setQuality('mid'); this.resize();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.onlost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.resize(); this.onrestored?.(); });
  }
  setQuality(k) {
    this.qk = k; this.q = QUAL[k]; this.scale = 1; this.maxScale = 1; this.goodT = 0;
    for (const m of allMats) { const had = !!m.defines.LOW; if (this.q.low !== had) { if (this.q.low) m.defines.LOW = 1; else delete m.defines.LOW; m.needsUpdate = true; } }
    if (this.w) this.resize();
  }
  resize() {
    const el = document.documentElement; const w = Math.max(2, window.innerWidth || el.clientWidth), h = Math.max(2, window.innerHeight || el.clientHeight);
    this.w = w; this.h = h; const pr = Math.min(window.devicePixelRatio || 1, this.q.cap) * this.scale;
    this.r.setPixelRatio(1); const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    this.r.setSize(W, H, false); this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.cam.aspect = w / h; this.W = W; this.H = H;
    this.freeRT();
    if (this.q.bloom) {
      const o = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: true, samples: this.q.msaa };
      this.rt = new THREE.WebGLRenderTarget(W, H, o); this.bl = [];
      let bw = W >> 2, bh = H >> 2; for (let i = 0; i < 4; i++) { const p = { type: this.hf ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false }; this.bl.push({ d: new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), p), u: i < 3 ? new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), p) : null }); bw >>= 1; bh >>= 1; }
    }
  }
  freeRT() { this.rt?.dispose(); this.rt = null; if (this.bl) for (const b of this.bl) { b.d.dispose(); b.u?.dispose(); } this.bl = null; }
  // Auflösung an die Bildrate anpassen
  adapt(ms) {
    if (!this.auto || ms > 250) return; this.ftAvg += (ms - this.ftAvg) * 0.05; this.stT += ms;
    if (this.stT < 1600) return;
    if (this.ftAvg > 19.2 && this.scale > 0.5) { this.maxScale = Math.max(0.5, this.scale - 0.02); this.scale = clamp(this.scale - (this.ftAvg > 26 ? 0.2 : 0.1), 0.5, 1); this.stT = 0; this.goodT = 0; this.resize(); }
    else if (this.ftAvg > 27 && this.scale <= 0.5) { this.slowT = (this.slowT || 0) + ms; if (this.slowT > 5000) { this.slowT = 0; this.stT = 0; this.onslow?.(); } }
    else if (this.ftAvg < 17.4 && this.scale < 1) { this.goodT += ms; if (this.goodT > 12000) { this.goodT = 0; this.scale = Math.min(1, this.scale + 0.08); this.stT = 0; this.resize(); } }
    else { this.goodT = 0; this.slowT = 0; }
  }
  pass(m, target) { this.fsq.material = m; this.r.setRenderTarget(target); this.r.render(this.fsc, this.fcam); }
  render() {
    if (this.lost) return; const r = this.r; r.info.reset();
    this.cam.fov = this.vfov; this.cam.updateProjectionMatrix();
    if (!this.q.bloom) { r.setRenderTarget(null); r.clear(true, true, false); r.render(this.scene, this.cam); return; }
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(this.scene, this.cam);
    const b = this.bl; let src = this.rt;
    for (let i = 0; i < 4; i++) { const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.mDown, b[i].d); src = b[i].d; }
    for (let i = 2; i >= 0; i--) { const u = this.mUp.uniforms; u.t.value = src.texture; u.t2.value = b[i].d.texture; u.px.value.set(1 / src.width, 1 / src.height); u.mixk.value = 0.95; this.pass(this.mUp, b[i].u); src = b[i].u; }
    const u = this.mComp.uniforms; u.t.value = this.rt.texture; u.b.value = src.texture; u.uB.value = this.bloomK; u.uHurt.value = this.hurt; u.uCA.value = this.ca; u.uSat.value = this.sat;
    this.pass(this.mComp, null);
  }
}
export const gfx = new Gfx();

// Bewegte Lichter: pro Bild gesammelt, die stärksten gewinnen
const cand = []; let cn = 0;
export function light(x, y, z, r, R, G, B) { let c = cand[cn]; if (!c) c = cand[cn] = {}; c.x = x; c.y = y; c.z = z; c.r = r; c.R = R; c.G = G; c.B = B; cn++; }
export function flushLights(cam) {
  for (let i = 0; i < cn; i++) { const c = cand[i]; const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z); c.s = (c.R + c.G + c.B) * c.r / (4 + d); }
  for (let k = 0; k < NDL; k++) {
    let b = -1; for (let i = 0; i < cn; i++) if (cand[i].s > 0 && (b < 0 || cand[i].s > cand[b].s)) b = i;
    if (b < 0) { dl[k].set(0, -999, 0, 1); dc[k].set(0, 0, 0); } else { const c = cand[b]; dl[k].set(c.x, c.y, c.z, c.r); dc[k].set(c.R, c.G, c.B); c.s = 0; }
  } cn = 0;
}
