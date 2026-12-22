// Endbild: Tonwertkurve, Korn, Randabdunklung, Linsenfehler, Nebel im Lichtkegel.
import * as T from '../vendor/three.module.min.js';
export class Post {
  constructor(r) {
    this.r = r; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene();
    this.m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture }, time: { value: 0 }, fear: { value: 0 }, black: { value: 1 }, gam: { value: 1 }, haze: { value: 0 }, asp: { value: 1 }, flash: { value: 0 }, grain: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `
varying vec2 v;uniform sampler2D t;uniform float time,fear,black,gam,haze,asp,flash,grain;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=v-.5;float r2=dot(c,c);vec2 u=.5+c*(1.-fear*.035*sin(time*7.)*r2*4.);float ca=(.0016+fear*.006)*r2*4.;vec3 a=vec3(texture2D(t,u+c*ca).r,texture2D(t,u).g,texture2D(t,u-c*ca).b);
vec2 q=(c-vec2(.03,-.03))*vec2(asp,1.);a+=vec3(.9,.95,1.)*haze*.0075*exp(-dot(q,q)*5.);
a=aces(a*1.25);a=mix(a,vec3(dot(a,vec3(.3,.59,.11))),.16+fear*.3);a*=mix(vec3(.93,1.,1.02),vec3(1.05,1.,.93),clamp(dot(a,vec3(.5))*2.,0.,1.));
a=pow(max(a,0.),vec3(1./(2.2*gam)));a*=1.-smoothstep(.08,.62,r2*(1.1+fear*.8))*.75;
float g=h(v*vec2(913.,517.)+fract(time)*17.)-.5;a+=g*(.05+fear*.05)*grain*(1.-a*.6);a=mix(a,vec3(.92,.97,1.),flash);gl_FragColor=vec4(a*(1.-black),1.);}` });
    this.sc.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.m));
  }
  size(w, h, s) { if (this.rt.samples !== s) { this.rt.dispose(); this.rt.samples = s; } this.rt.setSize(w, h); this.m.uniforms.asp.value = w / h; }
  render(sc, cam) { this.r.setRenderTarget(this.rt); this.r.render(sc, cam); this.r.setRenderTarget(null); this.r.render(this.sc, this.cam); }
}
