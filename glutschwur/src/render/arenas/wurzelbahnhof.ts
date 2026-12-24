import * as THREE from 'three';
import { Arena, NOISE } from '../arena';

type At = [number, number, number, number?, number?];

/** Wurzelbahnhof: verlassene Station unter der Erde. Pilze leuchten, Sporen treiben, im Wagen brennt noch Licht. */
export class Wurzelbahnhof extends Arena {
  protected tint = { stone: [0.4, 0.43, 0.38], metal: [0.55, 0.58, 0.54], wood: [0.62, 0.6, 0.55], copper: [0.7, 0.66, 0.5] } as Record<string, [number, number, number]>;
  protected special(kind: string) {
    if (kind !== 'glass') return null;
    // Beschlagene Scheiben mit warmem Licht dahinter
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: `${NOISE} varying vec3 vP; uniform float uTime; void main(){ float n = fbm(vP.xy * 2.3), d = fbm(vP.xy * vec2(9.0, 2.0)); float fl = 0.86 + 0.14 * step(0.18, vn(vec2(uTime * 7.0, floor(vP.x * 0.6)))); vec3 c = mix(vec3(0.05, 0.075, 0.03), vec3(0.62, 0.36, 0.1), smoothstep(0.25, 0.8, n) * smoothstep(3.2, 1.2, vP.y)); gl_FragColor = vec4(c * (0.5 + 0.8 * d) * fl, 1.0); }` });
    this.tick.push((t) => (m.uniforms.uTime.value = t)); return m;
  }

  build() {
    const hi = this.level >= 2, S = 0.8, R = 6 * S, gap = 8.48 * S;
    // Bahnsteig: drei Plattenarten, die aufgeworfene nur abseits der Kampflinie
    const tiles: Record<string, At[]> = { tile_a: [], tile_b: [], tile_c: [] };
    for (let iz = 0; iz < 4; iz++) for (let ix = -7; ix <= 7; ix++) { const k = (ix * 7 + iz * 11 + 90) % 9, z = 4 - iz * 2; tiles[k === 4 && (z === 4 || Math.abs(ix) > 4) ? 'tile_c' : k % 3 === 1 ? 'tile_b' : 'tile_a'].push([ix * 2, 0, z, ((ix * 3 + iz * 5 + 60) % 4) * 90]); }
    for (const [n, l] of Object.entries(tiles)) if (l.length) this.put(n, l, { shadow: true });
    this.slab(30, 1.2, 0.5, 0, -0.62, -3.1, '#5c5f50'); this.slab(30, 0.3, 6, 0, -1.25, -6, '#23241c');
    // Gleis und Wagen
    const ty = -0.92; const tr: At[] = []; for (let i = -7; i <= 7; i++) tr.push([i * 2, ty, -5]); this.put('track', tr); this.put('track_ties', tr);
    for (const n of ['wagon', 'wagon_trim', 'wagon_glass', 'wagon_glow']) this.put(n, [[-2.4, ty + 0.36, -5]]);
    const cab = this.point(0xffc06a, 9, -2.4, 1.5, -3.5, 7, 0.06); this.tick.push((t) => { if (Math.sin(t * 1.7) * Math.sin(t * 0.43) > 0.86) cab.intensity *= 0.25; });

    // Rückwand und zwei Bogenreihen
    this.slab(34, 12, 1, 0, 4.6, -8.9, '#3a4034'); this.slab(1, 12, 14, -14.6, 4.6, -3, '#2c3026'); this.slab(1, 12, 14, 14.6, 4.6, -3, '#2c3026'); this.slab(34, 0.4, 9, 0, 8.6, -5, '#1c2018');
    const cols = [-1.5, -0.5, 0.5, 1.5].flatMap((k) => [-3.35, -7.9].map((z) => [k * gap, 0, z, 0, S] as At)); this.put('column', cols); this.put('column_base', cols);
    this.put('vault', [-1, 0, 1].flatMap((k) => [-3.35, -7.9].map((z) => [k * gap, R, z, 0, S] as At)));

    // Wurzeln brechen durch Decke und Boden
    this.put('root_a', [[-8.7, 0, -2.9, 20, 0.92], [12.2, 0, -4.4, 140, 1]]); this.put('root_b', [[6.4, ty, -6.4, 8, 1.15], [-12, 0, -2.6, -24, 0.9]]);
    this.put('root_c', [[3.4, 0, -2.5, 12, 0.8], [-5.6, 0, -2.4, 190, 0.7], [10, 0, -1.8, -30, 0.9], [-11, 0, 0.6, 60, 0.9], [12, 0, 1.4, 100, 1]]);
    this.put('vines', [[-6.6, 6.4, -3.1, 0, 0.9], [0.9, 6.9, -3.2, 180, 0.8], [7.9, 6.6, -3.0, 0, 1], [-11.4, 6.6, -3.1, 0, 1.1], [3.6, 7.4, -7.6, 0, 1.2], [-4.4, 7.6, -7.6, 180, 1.2]]);

    // Der steinerne Wärter, Kiosk, Bank, Uhr, Schild
    this.put('keeper', [[7.9, 0, -2.5, -22, 0.86]]);
    for (const n of ['kiosk', 'kiosk_roof']) this.put(n, [[-5.9, 0, -2.55, 16, 0.78]]);
    for (const n of ['bench', 'bench_iron']) this.put(n, [[0.6, 0, -2.55, 0, 0.95], [11.2, 0, -2.4, 0, 0.95]]);
    for (const n of ['clock', 'clock_face', 'clock_hands']) this.put(n, [[2.1, 5.7, -3.0]]);
    for (const n of ['sign', 'sign_glow']) this.put(n, [[-2.2, 4.0, -3.0, 0, 0.9], [9.8, 4.1, -3.0, 0, 0.9]]);
    const lamps: At[] = [[-4.9, 5.0, -1.9, 0, 0.8], [4.9, 5.0, -1.9, 40, 0.8], [0, 5.5, -6.6, 0, 0.8], [-10.4, 5.0, -2, 10, 0.8], [10.6, 5.0, -2, 70, 0.8]]; for (const n of ['lamp', 'lamp_glow']) this.put(n, lamps);
    this.point(0xffc877, 9, -4.9, 3.9, -1.7, 7, 0.08); if (this.level > 0) this.point(0xffc877, 9, 4.9, 3.9, -1.7, 7, 0.08);

    // Leuchtpilze in Gruppen
    const a: At[] = [[-7.4, 0, -1.9, 0, 1], [4.5, 0, -2.6, 60, 1.05], [9.3, 0, -1.7, 200, 0.8], [-10.2, 0, -1.4, 120, 1.2], [6.2, ty, -5.4, 30, 1.6], [-8.2, ty, -5.8, 300, 1.7], [2.6, ty, -7, 80, 1.3], [12.6, 0, -0.8, 10, 1.1]];
    const b: At[] = [[-6.9, 0, -1.6, 40, 0.9], [3.7, 0, -2.3, 0, 0.8], [5.3, 0, -2.4, 120, 1], [-4.5, 0, -2.7, 200, 0.8], [1.9, 0, -2.9, 20, 0.6], [8.9, 0, -1.4, 300, 0.7], [-9.4, 0, -1.1, 90, 1.1], [7.4, ty, -4.8, 0, 1.4], [-12.4, 0, 0.8, 160, 1.2]];
    for (const n of ['shroom_a', 'shroom_a_glow']) this.put(n, a); for (const n of ['shroom_b', 'shroom_b_glow']) this.put(n, b);
    this.point(0xa6f03c, 7, -7.3, 1.1, -1.4, 6, 0.05); this.point(0xa6f03c, 7, 4.7, 1.0, -1.9, 6, 0.05); if (hi) { this.point(0x4fe0a0, 9, 5.6, 0.9, -6, 7, 0.05); this.point(0xa6f03c, 7, -10, 1.2, -4.8, 7, 0.05); }
    this.tick.push((t) => (this.u.uGlow.value = 0.62 + Math.sin(t * 0.9) * 0.12));
    for (const [x, z] of [[-7.3, -1.7], [4.6, -2.3], [9.2, -1.6], [6.2, -5.2]]) this.emitters.push({ pos: new THREE.Vector3(x, 0.9, z), rate: 2.4, kind: 'brazier', fx: 'mist' });

    // Durch ein Loch in der Decke fällt grünes Licht
    this.shafts([0.4, 0.52, 0.2], [[-0.6, 3.6, -2.6], [0.6, 3.8, -3.8], [6.4, 3.4, -4.4], [-9.6, 3.6, -3.6]], [2.6, 9], [-0.4, 0, 0.3], 0.34);
    if (this.level > 0) this.mist([0.035, 0.06, 0.035], [0.13, 0.19, 0.04], 'smoothstep(4.0, 0.0, abs(vW.x + 7.5)) * 0.7 + smoothstep(4.0, 0.0, abs(vW.x - 5.0)) * 0.8', [-5.8, -3.4, -1.2], 1.8, 0.5, 0.05);
    this.dust([1.5, 2.2, 0.35], 1.3, 0.35, 1.25);
  }
}
