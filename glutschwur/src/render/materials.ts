import * as THREE from 'three';
import { heightMap } from './textures';

interface Kind { rough: number; metal: number; tex: string; scale: number; bump: number; edge: number; cavity: number; rust?: number; emissive?: number; env?: number }
/** Oberflächen: Rauheit, Metall, Detailtextur, Wiederholungen je Meter, Relief, Kantenabrieb, Schmutz in Kehlen */
const KINDS: Record<string, Kind> = {
  skin: { rough: 0.66, metal: 0, tex: 'skin', scale: 13, bump: 0.42, edge: 0.04, cavity: 0.85, env: 0.55 },
  cloth: { rough: 0.94, metal: 0, tex: 'cloth', scale: 11, bump: 0.42, edge: 0.3, cavity: 0.95, env: 0.6 },
  leather: { rough: 0.62, metal: 0, tex: 'leather', scale: 10, bump: 0.5, edge: 0.6, cavity: 0.9, env: 0.7 },
  metal: { rough: 0.44, metal: 0.95, tex: 'metal', scale: 2.2, bump: 0.6, edge: 1.5, cavity: 0.9, rust: 0.55, env: 1.15 },
  copper: { rough: 0.38, metal: 1, tex: 'metal', scale: 3, bump: 0.45, edge: 0.9, cavity: 0.95, rust: 0.25, env: 1.2 },
  stone: { rough: 0.92, metal: 0, tex: 'stone', scale: 0.75, bump: 1.6, edge: 0.45, cavity: 0.75 },
  bone: { rough: 0.68, metal: 0, tex: 'stone', scale: 3, bump: 0.6, edge: 0.3, cavity: 1 },
  wood: { rough: 0.82, metal: 0, tex: 'wood', scale: 1.1, bump: 1.3, edge: 0.55, cavity: 0.85 },
  glass: { rough: 0.12, metal: 0, tex: 'metal', scale: 1, bump: 0.15, edge: 0, cavity: 0, env: 1.6 },
  hair: { rough: 0.74, metal: 0, tex: 'hair', scale: 10, bump: 0.4, edge: 0.25, cavity: 1, env: 0.3 },
  eyes: { rough: 0.12, metal: 0, tex: 'skin', scale: 1, bump: 0, edge: 0, cavity: 0, env: 1 },
  glow: { rough: 0.6, metal: 0, tex: 'stone', scale: 3, bump: 0.2, edge: 0, cavity: 0, emissive: 2.6 },
};

/** Effekte, die alle Materialien eines Kämpfers teilen */
export interface BodyUniforms {
  uFlash: { value: THREE.Color }; uRim: { value: THREE.Color }; uRim2: { value: THREE.Color };
  uGlow: { value: number };
  /** Finisher: Umwandlung in Eisen, Höhe der Front in Metern, -1 = aus */
  uCast: { value: number }; uCastCol: { value: THREE.Color }; /** Metall, Rauheit */ uCastMat: { value: THREE.Vector2 }; uCastHeat: { value: number };
  /** Zerfall 0..1 */
  uDissolve: { value: number }; uEdge: { value: THREE.Color };
  uTime: { value: number };
}
export const bodyUniforms = (): BodyUniforms => ({
  uFlash: { value: new THREE.Color(0, 0, 0) }, uRim: { value: new THREE.Color(0.5, 0.25, 0.1) }, uRim2: { value: new THREE.Color(0.1, 0.18, 0.3) }, uGlow: { value: 1 },
  uCast: { value: -1 }, uCastCol: { value: new THREE.Color(0.075, 0.068, 0.064) }, uCastMat: { value: new THREE.Vector2(0.95, 0.4) }, uCastHeat: { value: 0 }, uDissolve: { value: 0 }, uEdge: { value: new THREE.Color(8, 3, 0.6) }, uTime: { value: 0 },
});

/** Was ein Kämpfer über die Form hinaus trägt: Augenlage für die Gesichtsschattierung, Stoppeln, Schmutz, Haarlänge */
export interface SkinInfo { face: [number, number, number]; /** Stoppeln auf dem Schädel */ scalp?: number; /** Bartschatten */ jaw?: number; /** Ruß und Schmutz 0..1 */ grime?: number; hair?: THREE.ColorRepresentation }
export interface EyeInfo { center: [number, number, number]; radius: number; color: THREE.ColorRepresentation }

/**
 * Standardmaterial mit gebackenen Werten je Ecke (Verdeckung, Krümmung) und dreiseitig projiziertem
 * Relief im Ruheraum. Braucht keine UVs und rutscht beim Biegen nicht.
 */
export function makeMaterial(kind: string, u: BodyUniforms, opt: { eye?: EyeInfo; vertexColors?: boolean; scale?: number; body?: SkinInfo; /** Haarlänge in Metern für die Schalen */ fur?: number } = {}): THREE.MeshStandardMaterial {
  const k = KINDS[kind] ?? KINDS.stone;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: k.rough, metalness: k.metal, vertexColors: opt.vertexColors ?? true, envMapIntensity: k.env ?? 1 });
  if (kind === 'glass') { m.transparent = true; m.opacity = 0.75; }
  if (opt.fur) m.alphaToCoverage = true;
  const f = (n: number) => n.toFixed(4), b = opt.body, skin = kind === 'skin' && !!b, fabric = !!b && (kind === 'cloth' || kind === 'leather');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uDetail: { value: heightMap(k.tex) }, uMacro: { value: heightMap('macro') } }, b && { uFace: { value: new THREE.Vector3(...b.face) }, uHairCol: { value: new THREE.Color(b.hair ?? '#221a16') } });
    if (opt.eye) Object.assign(s.uniforms, { uEyeC: { value: new THREE.Vector4(...opt.eye.center, opt.eye.radius) }, uEyeCol: { value: new THREE.Color(opt.eye.color) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 bake; varying vec4 vBake; varying vec3 vBind; varying vec3 vBindN; varying vec3 vWp;' + (opt.fur ? '\nattribute float shell; varying float vShell; uniform vec3 uFace;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = bake; vBind = position; vBindN = normal;' + (opt.fur ? `\nvShell = shell; { float brow = smoothstep(0.018, 0.05, distance(vec3(abs(position.x), position.yz), uFace + vec3(0.0, 0.02, 0.0))); float L = ${f(opt.fur)} * mix(0.1, 1.0, brow); transformed += normal * L * shell + vec3(0.0, -0.75, 0.0) * L * shell * shell; }` : ''))
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gwp = instanceMatrix * gwp;
        #endif
        vWp = (modelMatrix * gwp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vBake; varying vec3 vBind; varying vec3 vBindN; varying vec3 vWp;
        uniform sampler2D uDetail, uMacro; ${opt.fur ? 'varying float vShell;' : ''} ${b ? 'uniform vec3 uFace, uHairCol;' : ''} uniform vec3 uFlash, uRim, uRim2, uEdge, uCastCol; uniform vec2 uCastMat; uniform float uGlow, uCast, uCastHeat, uDissolve, uTime;
        ${opt.eye ? 'uniform vec4 uEyeC; uniform vec3 uEyeCol;' : ''}
        float gH; float gCast; float gEdge;
        float tri(vec3 p, vec3 n) { vec3 w = pow(abs(n) + 0.001, vec3(4.0)); w /= (w.x + w.y + w.z);
          return texture2D(uDetail, p.zy).r * w.x + texture2D(uDetail, p.xz).r * w.y + texture2D(uDetail, p.xy).r * w.z; }
        float mac(vec3 p, vec3 n) { vec3 w = pow(abs(n) + 0.001, vec3(4.0)); w /= (w.x + w.y + w.z);
          return texture2D(uMacro, p.zy).r * w.x + texture2D(uMacro, p.xz).r * w.y + texture2D(uMacro, p.xy).r * w.z; }
        vec4 triG(vec3 p, vec3 n) { vec3 w = pow(abs(n) + 0.001, vec3(4.0)); w /= (w.x + w.y + w.z);
          vec3 a = texture2D(uDetail, p.zy).rgb, b = texture2D(uDetail, p.xz).rgb, c = texture2D(uDetail, p.xy).rgb;
          return vec4((vec3(0.0, a.b, a.g) - vec3(0.0, 0.5, 0.5)) * w.x + (vec3(b.g, 0.0, b.b) - vec3(0.5, 0.0, 0.5)) * w.y + (vec3(c.g, c.b, 0.0) - vec3(0.5, 0.5, 0.0)) * w.z, a.r * w.x + b.r * w.y + c.r * w.z); }
        vec3 gG;
        vec3 bumpN(vec3 n, vec3 g, float s, vec3 vp, float fd) {
          vec3 dx = dFdx(vp), dy = dFdy(vp); vec2 dh = vec2(dot(g, dFdx(vBind)), dot(g, dFdy(vBind))) * s;
          vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1) * fd;
          vec3 q = abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2); float l = dot(q, q); return l > 1e-24 ? q * inversesqrt(l) : n; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 gd = triG(vBind * ${f((opt.scale ?? 1) * k.scale)}, vBindN); gH = gd.w; gG = gd.xyz;
        float big = mac(vBind * ${f(b ? 2.3 : (opt.scale ?? 1) * k.scale * 0.17)} + 0.37, vBindN);
        ${opt.fur ? 'float fa = clamp((gH - vShell * 0.86 - 0.04) / max(fwidth(gH) * 1.2, 0.05) + 0.5, 0.0, 1.0); if (fa < 0.02) discard; diffuseColor.a = fa;' : ''}
        float edge = smoothstep(0.54, 0.78, vBake.g + (gH - 0.5) * 0.16), cav = smoothstep(0.48, 0.2, vBake.g);
        diffuseColor.rgb *= mix(0.72, 1.2, gH) * mix(0.8, 1.16, big);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.6 + 0.035, edge * ${f(Math.min(1, k.edge))});
        diffuseColor.rgb *= 1.0 - ${f(k.cavity)} * max(cav, 1.0 - smoothstep(0.1, 0.8, vBake.r)) * 0.75;
        ${!b && kind === 'stone' ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.8) * vec3(0.7, 0.72, 0.7);' : ''}
        ${kind === 'hair' ? `diffuseColor.rgb *= mix(0.45, 1.35, smoothstep(0.2, 0.85, gH)) * mix(0.75, 1.2, big)${opt.fur ? ' * mix(0.6, 1.25, vShell)' : ' * 0.62'};` : ''}
        ${fabric ? `{ float mud = smoothstep(0.62, 0.05, vBind.y + (big - 0.5) * 0.5) * 0.7, stain = smoothstep(0.56, 0.74, mac(vBind * 1.1 + 0.71, vBindN));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.058, 0.045) * (0.6 + gH * 0.8), max(mud, stain * 0.45) * ${f(b!.grime ?? 0.5)}); }` : ''}
        ${k.rust ? `float rust = smoothstep(0.5, 0.72, big + cav * 0.25 - edge * 0.4 + (gH - 0.5) * 0.3) * ${f(k.rust)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.075, 0.03) * (0.6 + gH), rust);` : ''}
        ${kind === 'skin' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 0.8, 0.72), smoothstep(0.5, 0.85, big) * 0.45 + cav * 0.5);' : ''}
        ${skin ? `{ vec3 p = vec3(abs(vBind.x), vBind.yz), e = p - uFace; float head = smoothstep(-0.2, -0.15, e.y) * smoothstep(0.16, 0.13, p.x);
          float blot = mac(vBind * 6.0, vBindN), fine = tri(vBind * 26.0, vBindN);
          // Augenhöhlen, Tränensäcke, gerötete Nase und Wangen
          float sock = smoothstep(1.25, 0.35, length(e / vec3(0.031, 0.021, 0.034))), bag = smoothstep(1.0, 0.2, length((e + vec3(0.0, 0.021, 0.0)) / vec3(0.026, 0.009, 0.03)));
          float flush = smoothstep(1.0, 0.1, length((p - uFace - vec3(-uFace.x, -0.036, 0.034)) / vec3(0.022, 0.026, 0.03))) * 0.6 + smoothstep(1.0, 0.2, length((e + vec3(-0.018, 0.036, 0.0)) / vec3(0.03, 0.022, 0.04))) * 0.35;
          diffuseColor.rgb *= 1.0 - head * (0.58 * sock + 0.25 * bag); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 0.72, 0.66), head * flush * (0.6 + blot * 0.6));
          float scalp = smoothstep(0.036, 0.062, e.y + (blot - 0.5) * 0.02 + smoothstep(0.0, -0.12, e.z) * 0.085) * smoothstep(-0.04, 0.0, e.y + smoothstep(-0.02, -0.12, e.z) * 0.11);
          float jaw = smoothstep(-0.03, -0.055, e.y + (blot - 0.5) * 0.025 - smoothstep(0.02, 0.05, p.x) * 0.012) * smoothstep(-0.17, -0.12, e.y) * smoothstep(-0.13, -0.07, e.z);
          float st = head * max(scalp * ${f(b!.scalp ?? 0)}, jaw * ${f(b!.jaw ?? 0)}); diffuseColor.rgb = mix(diffuseColor.rgb, uHairCol * 0.7 + diffuseColor.rgb * 0.1, st * mix(0.55, 1.0, fine));
          // Ruß und Schrammen, an den Armen mehr
          float soot = smoothstep(0.44, 0.7, mac(vBind * 1.7 + 0.13, vBindN) + smoothstep(0.3, 0.6, p.x) * 0.1 + cav * 0.14) * (1.0 - head * 0.65) * ${f(b!.grime ?? 0.5)};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.26 + 0.004, soot * 0.85); diffuseColor.rgb *= 0.86 * mix(0.82, 1.1, blot); }` : ''}
        ${opt.eye ? `{ vec3 c = uEyeC.xyz; c.x *= sign(vBind.x); vec3 d = normalize(vBind - c); float r = length(d.xy) / max(0.3, d.z + 0.3) ;
          float iris = smoothstep(0.40, 0.37, r), pup = smoothstep(0.17, 0.15, r);
          diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.8, 0.76, 0.72), uEyeCol * (0.5 + 0.9 * r), iris * smoothstep(-0.1, 0.3, d.z)); diffuseColor.rgb *= 1.0 - 0.97 * pup; }` : ''}
        ${kind === 'eyes' && b ? '{ float lid = (vBind.y - uFace.y) / 0.0145; diffuseColor.rgb *= mix(0.62, 0.12, smoothstep(-0.25, 0.62, lid)); }' : ''}
        gCast = 0.0; gEdge = 0.0;
        if (uCast >= 0.0) { float n = tri(vBind * 3.1, vBindN); gCast = smoothstep(uCast + 0.02, uCast - 0.04, vWp.y + (n - 0.5) * 0.22); gEdge = gCast * smoothstep(uCast - 0.42, uCast, vWp.y + (n - 0.5) * 0.22) + gCast * uCastHeat * smoothstep(0.5, 0.7, n) * 0.4;
          diffuseColor.rgb = mix(diffuseColor.rgb, uCastCol * (0.6 + n), gCast); }
        if (uDissolve > 0.0) { float n = tri(vBind * 2.3, vBindN) * 0.7 + tri(vBind * 7.0, vBindN) * 0.3; if (n < uDissolve) discard; gEdge = max(gEdge, smoothstep(uDissolve + 0.09, uDissolve, n)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (0.5 - gH) * 0.34 ${skin ? '+ (big - 0.5) * 0.3' : ''} - edge * 0.14 * ${f(Math.min(1, k.edge))} ${k.rust ? '+ rust * 0.5' : ''}, 0.05, 1.0);
        roughnessFactor = mix(roughnessFactor, clamp(uCastMat.y - 0.06 + gH * 0.2, 0.04, 1.0), gCast);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        ${k.rust ? 'metalnessFactor *= 1.0 - rust * 0.9;' : ''} metalnessFactor = mix(metalnessFactor, uCastMat.x, gCast);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${k.bump ? `normal = bumpN(normal, gG, ${f(k.bump * 0.9)}, -vViewPosition, faceDirection);` : ''}`)
      .replace('#include <aomap_fragment>', `float bao = vBake.r;
        reflectedLight.indirectDiffuse *= bao; reflectedLight.indirectSpecular *= smoothstep(0.0, 0.8, bao);
        reflectedLight.directDiffuse *= mix(0.55, 1.0, smoothstep(0.0, 0.55, bao)); reflectedLight.directSpecular *= smoothstep(0.05, 0.5, bao);
        ${kind === 'skin' ? 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.10, 0.022, 0.01) * (1.0 - abs(dot(normal, normalize(vViewPosition))));' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${k.emissive ? `totalEmissiveRadiance = diffuseColor.rgb * ${f(k.emissive)} * uGlow * (0.75 + 0.5 * gH) * (1.0 - gCast); diffuseColor.rgb *= 0.1;` : ''}
        { vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 2.6); float side = normal.x;
          totalEmissiveRadiance += (uRim * smoothstep(-0.1, 0.9, side) + uRim2 * smoothstep(-0.1, 0.9, -side) + (uRim + uRim2) * 0.25 * smoothstep(0.1, 0.9, normal.y)) * fr * vBake.r * ${kind === 'glow' || kind === 'eyes' ? '0.0' : k.metal > 0.5 ? '0.7' : '0.5'}; }
        totalEmissiveRadiance += uFlash;
        totalEmissiveRadiance += uEdge * gEdge * (uDissolve > 0.0 ? 1.0 : uCastHeat);`);
  };
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    // Ungültige Werte würden sich über das Glühen im ganzen Bild ausbreiten
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (any(isnan(gl_FragColor.rgb)) || any(isinf(gl_FragColor.rgb))) gl_FragColor.rgb = vec3(0.0); gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(24.0));');
  };
  m.customProgramCacheKey = () => `${kind}|${opt.eye ? 1 : 0}|${opt.scale ?? 1}|${opt.fur ?? 0}|${b ? [b.scalp, b.jaw, b.grime].join() : ''}`;
  return m;
}
