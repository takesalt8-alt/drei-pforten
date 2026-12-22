'use strict';
/* Hintergrund: Himmel, Hügel, Wolken und Wasser in einem Shader. Ohne WebGL zeichnet game.js einfache Verläufe. */
const Sky = (() => {
  const FS = `
precision highp float;
uniform vec2 uR; uniform vec3 uC; uniform float uT; uniform vec3 uP[8];
uniform vec4 uA; uniform vec3 uSun; uniform sampler2D uW; uniform float uWW; uniform float uD; uniform float uFl;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
float dots(vec2 p,float cell,float dens,float r){vec2 i=floor(p/cell),f=p-(i+.5)*cell;float h=h2(i+3.7);
 if(h>dens)return 0.;vec2 o=(vec2(h2(i+11.),h2(i+23.))-.5)*cell*.7;float d=length(f-o);
 float tw=.6+.4*sin(uT*(1.+h*40.)+h*400.);return smoothstep(r,0.,d)*tw;}
void main(){
 vec2 p=uC.xy+(gl_FragCoord.xy-.5*uR)*vec2(1.,-1.)/uC.z;
 float sf=(texture2D(uW,vec2(p.x/uWW,.5)).r-.5)*160.;
 float w=1./uC.z; float h=-p.y; vec3 c;
 vec3 top=uP[0],mid=uP[1],hor=uP[2],sun=uP[3];
 // Himmel
 vec3 s=mix(hor,mid,smoothstep(0.,560.,h));
 s=mix(s,top,smoothstep(320.,1500.,h));
 s=mix(s,vec3(.015,.015,.05),smoothstep(1700.,4200.,h)*.85);
 float vw=uR.x/uC.z;
 vec2 q=vec2(p.x-uC.x-uSun.x*vw*1.5, p.y-(uSun.y+min(uC.y,0.)*.62));
 float ds=length(q);
 float disc=smoothstep(uSun.z,uSun.z-2.5*w-1.,ds);
 float st=uA.x*smoothstep(80.,900.,h);
 vec2 sp=vec2(p.x-uC.x*.88,p.y-uC.y*.8);
 s+=vec3(1.,.96,.88)*(dots(sp,46.,.5,2.4)*.55+dots(sp+91.,120.,.4,4.)*.9)*st*(1.-disc);
 s+=sun*(exp(-ds/(uSun.z*2.6))*.42+exp(-ds/(uSun.z*7.))*.2);
 float cr=fbm(q/uSun.z*1.7+5.);
 float ni=smoothstep(.46,.52,uA.x);
 s=mix(s,mix(vec3(1.12,1.08,.94),min(sun*1.18,1.)*(1.03-.07*smoothstep(.45,.62,cr)),ni),disc);
 // Wolken
 if(uA.y>.01){
  vec2 a=vec2(p.x-uC.x*.72+uT*7.,p.y-uC.y*.35);
  float k=fbm(a*vec2(.0021,.0062));
  float band=smoothstep(-40.,160.,h)*smoothstep(1500.,420.,h);
  float cl=smoothstep(.52,.86,k+.1*(uA.y-.5))*band*min(uA.y,1.);
  vec3 cc=mix(mix(hor,sun,.35),mid,smoothstep(100.,900.,h));
  float un=fbm(a*vec2(.0021,.0062)+vec2(0.,.09));
  cc=mix(cc,cc*.72,smoothstep(.0,.16,un-k));
  s=mix(s,cc,cl*.8);
  if(uA.y>1.1){float g=smoothstep(.35,.7,fbm(vec2(p.x-uC.x*.5+uT*24.,p.y*1.6)*.0024+40.))*smoothstep(260.,900.,h);
   s=mix(s,top*.75,g*.7);}
 }
 s+=uFl*vec3(.55,.6,.7)*(.5+.5*smoothstep(0.,900.,h));
 // Inselketten am Horizont
 float x1=p.x-uC.x*.82,x2=p.x-uC.x*.62;
 float m1=(n1(x1*.0031)*.65+n1(x1*.011+7.)*.25+n1(x1*.04)*.06)*210.-34.;
 float m2=(n1(x2*.0042+31.)*.7+n1(x2*.017+3.)*.22+n1(x2*.07)*.06)*150.-52.;
 s=mix(s,mix(uP[7],hor,.55),smoothstep(-w,w,m1-h));
 vec3 c2=mix(uP[7],hor,.16*smoothstep(0.,90.,h)+.04);
 s=mix(s,c2,smoothstep(-w,w,m2-h));
 // Meer
 float d=max(p.y-sf,0.);
 vec3 e=mix(uP[4],uP[5],smoothstep(0.,480.,d));
 e=mix(e,uP[6],smoothstep(330.,uD*1.05,d));
 float xr=p.x+d*.42+uC.x*-.25;
 float r=n1(xr*.0085+uT*.07)*n1(xr*.021-uT*.11+9.);
 e+=mix(sun,uP[4],.45)*pow(r,1.7)*exp(-d/430.)*.85;
 float b1=n1((p.x-uC.x*.62)*.0036+80.)*.7+n1((p.x-uC.x*.62)*.013)*.25;
 float b2=n1((p.x-uC.x*.4)*.0046+130.)*.7+n1((p.x-uC.x*.4)*.019)*.25;
 float g1=uD-60.-b1*560.,g2=uD+20.-b2*430.;
 e=mix(e,mix(uP[5],uP[6],.55),smoothstep(-w*3.,w*3.+10.,p.y-g1)*.75);
 e=mix(e,uP[6]*1.05,smoothstep(-w*3.,w*3.+5.,p.y-g2)*.8);
 float k1=1.-abs(2.*n2(vec2(p.x*.011+uT*.22,d*.026-uT*.12))-1.),k2=1.-abs(2.*n2(vec2(p.x*.016-uT*.19,d*.034+4.+uT*.1))-1.);
 e+=mix(uP[4],vec3(1.),.35)*pow(k1*k2,3.5)*exp(-d/110.)*.6;
 vec2 pk=vec2(p.x-uC.x*.3+sin(uT*.3+p.y*.01)*8.,p.y-uC.y*.3-uT*5.);
 e+=mix(uP[4],vec3(1.),.5)*dots(pk,74.,.35,3.)*.3*smoothstep(20.,140.,d);
 e+=mix(sun,hor,.5)*exp(-d/9.)*.32;
 c=mix(s,e,smoothstep(-w,w,p.y-sf));
 vec2 v=gl_FragCoord.xy/uR-.5; c*=1.-dot(v,v)*.42;
 c+=(h2(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014;
 gl_FragColor=vec4(c,1.);
}`;
  let gl, U = {}, tex, cv, scale = 1, buf = new Uint8Array(256 * 4), okay = false;
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  const P = new Float32Array(24), PT = new Float32Array(24), A = [0, 0, 0, 0];
  let sun = [0, 0, 1], pal = null;
  function init(canvas) {
    cv = canvas;
    try { gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch (e) {}
    if (!gl) return false;
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    try {
      const pr = gl.createProgram();
      gl.attachShader(pr, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error('link');
      for (const n of ['uR','uC','uT','uP','uA','uSun','uW','uWW','uD','uFl']) U[n] = gl.getUniformLocation(pr, n);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      okay = true;
    } catch (e) { console.warn('Shader:', e.message); okay = false; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); okay = false; });
    cv.addEventListener('webglcontextrestored', () => init(cv));
    return okay;
  }
  return {
    init, hex, get ok() { return okay; }, get scale() { return scale; }, set scale(v) { scale = v; },
    palette(p, snap) { pal = p; p.c.forEach((c, i) => PT.set(hex(c), i * 3)); if (snap) P.set(PT); A[0] = p.stars; A[1] = p.cloud; sun = p.sun; },
    draw(w, h, cam, z, t, W, depth, heights, flash) {
      if (!okay) return;
      const k = scale, cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      gl.viewport(0, 0, cw, ch);
      for (let i = 0; i < 24; i++) P[i] += (PT[i] - P[i]) * .04;
      for (let i = 0; i < 256; i++) { const v = Math.max(0, Math.min(255, heights[i] / 160 * 255 + 127.5)); buf[i * 4] = v; buf[i * 4 + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      gl.uniform2f(U.uR, cw, ch); gl.uniform3f(U.uC, cam.x, cam.y, z * cw / w); gl.uniform1f(U.uT, t % 1000);
      gl.uniform3fv(U.uP, P); gl.uniform4f(U.uA, A[0], A[1], 0, 0); gl.uniform3f(U.uSun, sun[0], sun[1], sun[2]);
      gl.uniform1f(U.uWW, W); gl.uniform1f(U.uD, depth); gl.uniform1f(U.uFl, flash);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    css() { return pal; }
  };
})();
