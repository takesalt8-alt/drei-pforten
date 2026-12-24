import * as THREE from 'three';
import { Arena, lavaMaterial, NOISE } from '../arena';

/** Gießkathedrale: Kirchenschiff als Gießerei. Schmelze unter dem Gitter, Mondlicht durch Buntglas. */
export class Giesskathedrale extends Arena {
  protected tint = { stone: [0.3, 0.315, 0.36], metal: [0.6, 0.62, 0.68] } as Record<string, [number, number, number]>;
  protected special(kind: string) { return kind === 'glass' ? this.stainedGlass() : null; }

  /** Buntglas mit Mondlicht dahinter: oben heller, fleckig, nach unten dunkel */
  private stainedGlass() {
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } },
      vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec3 vP; void main(){ vC = color; vP = position; vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: `${NOISE} varying vec3 vC; varying vec3 vP; uniform float uTime; void main(){ float n = fbm(vP.xy * 1.7), f = fbm(vP.xy * 9.0); float cloud = fbm(vP.xy * 0.35 + uTime * 0.02); float l = (0.18 + 0.95 * n * n) * (0.7 + 0.5 * f) * mix(0.35, 1.25, smoothstep(0.0, 6.0, vP.y)) * (0.45 + cloud); vec3 c = mix(vC, vC * vec3(0.55, 0.75, 1.5), 0.45); gl_FragColor = vec4(c * l * 1.25, 1.0); }` });
    this.tick.push((t) => (m.uniforms.uTime.value = t)); return m;
  }

  build() {
    const hi = this.level >= 2;
    // Boden: im Wechsel gedrehte Platten, dahinter ein Streifen Gitter über der Schmelze
    const tiles: Record<string, [number, number, number, number][]> = { floor_a: [], floor_b: [], floor_c: [], floor_grate: [] };
    for (let iz = 0; iz < 6; iz++) for (let ix = -7; ix <= 7; ix++) {
      const x = ix * 2, z = 4 - iz * 2, k = (ix * 7 + iz * 13 + 91) % 11;
      if (iz === 3 && Math.abs(ix) !== 7) tiles.floor_grate.push([x, 0, z, 0]);
      else tiles[k < 5 ? 'floor_a' : k < 8 ? 'floor_b' : 'floor_c'].push([x, 0, z, ((ix * 5 + iz * 3 + 40) % 4) * 90]);
    }
    for (const [n, l] of Object.entries(tiles)) this.put(n, l, { shadow: true });
    const lava = lavaMaterial(9, [0.02, 0.05], 0.9, 0.42);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(30, 2.4), lava);
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, -0.32, -2); this.group.add(pool);
    this.tick.push((t) => (lava.uniforms.uTime.value = t));

    // Rückwand mit Fenstern, Pfeilern und Bögen
    this.slab(34, 14, 1, 0, 6, -8.7, '#38342f');
    this.slab(1, 14, 16, -14.6, 6, -2, '#2c2926'); this.slab(1, 14, 16, 14.6, 6, -2, '#2c2926');
    const px = [-9, -3, 3, 9].map((x) => [x, 0, -6.6, 0, 0.8] as [number, number, number, number, number]);
    this.put('pillar', px); this.put('pillar_bands', px);
    this.put('arch', [[-6, 7.2, -6.6], [0, 7.2, -6.6], [6, 7.2, -6.6], [-12, 7.2, -6.6], [12, 7.2, -6.6]]);
    const win: [number, number, number, number, number][] = [[-6, 0.9, -8.1, 0, 0.86], [0, 2.3, -8.1, 0, 0.86], [6, 0.9, -8.1, 0, 0.86], [-12, 0.9, -8.1, 0, 0.86], [12, 0.9, -8.1, 0, 0.86]];
    for (const n of ['window_frame', 'window_lead', 'window_glass_ember', 'window_glass_amber', 'window_glass_night']) this.put(n, win);

    // Hochofen-Altar in der Mitte
    for (const n of ['altar_stone', 'altar_iron', 'altar_glow']) this.put(n, [[0, 0, -6.3, 0, 1]]);
    this.point(0xff8a48, 15, 0, 1.4, -4.2, 9, 0.12);

    // Wächter
    this.put('guardian', [[-6.1, 0, -5.4, 14, 0.95], [10.4, 0, -5.2, -18, 0.95]]);

    // Gießpfanne: kippt langsam, der Strahl fällt ins Gitter
    const lx = 5.7, lz = -4.5, ly = 6.5;
    const pivot = new THREE.Group(); pivot.position.set(lx, ly - 3, lz); this.group.add(pivot);
    for (const n of ['ladle_body', 'ladle_melt']) { const m = this.put(n, [[0, 3, 0]]); this.group.remove(m); pivot.add(m); }
    this.put('ladle_yoke', [[lx, ly, lz]]);
    const stream = lavaMaterial(3, [0, 2.6], 0.42, 0.36);
    const sg = new THREE.CylinderGeometry(0.075, 0.05, 1, 10, 1, true); const sm = new THREE.Mesh(sg, stream); this.group.add(sm);
    const spout = new THREE.Vector3();
    this.tick.push((t) => {
      const a = 0.34 + Math.sin(t * 0.35) * 0.035; pivot.rotation.x = a;
      spout.set(lx, ly - 3 + Math.cos(a) - 1.8 * Math.sin(a), lz + Math.sin(a) + 1.8 * Math.cos(a));
      const h = spout.y + 0.3; sm.position.set(spout.x, spout.y - h / 2, spout.z); sm.scale.set(1 + Math.sin(t * 9) * 0.08, h, 1 + Math.cos(t * 7) * 0.08);
      stream.uniforms.uTime.value = t;
    });
    this.point(0xff8a48, 15, lx, 1.3, -1.9, 8, 0.18);
    this.emitters.push({ pos: new THREE.Vector3(lx, 0.02, -2.4), rate: 34, kind: 'splash' });

    // Zahnräder an der Wand links
    const gear = (name: string, x: number, y: number, z: number, sp: number, ph: number) => { const m = this.put(name, [[0, 0, 0]]); this.group.remove(m); const g = new THREE.Group(); g.position.set(x, y, z); g.add(m); this.group.add(g); this.tick.push((t) => (g.rotation.z = ph + t * sp)); };
    gear('gear_large', -9.9, 3.1, -5.5, 0.16, 0); gear('gear_small', -8.1, 4.14, -5.5, -0.36, 0.1); gear('gear_large', 12.6, 3.4, -5.6, -0.14, 0.3);

    // Kohlebecken mit Flammen
    const br: [number, number, number][] = [[-3.3, 0, -3.9], [2.7, 0, -4.1], [-9.2, 0, -3.8], [9.0, 0, -3.8]];
    this.put('brazier', br); this.put('brazier_coals', br);
    br.forEach(([x, , z], i) => { this.flame(x, 1.62, z, 0.62); this.emitters.push({ pos: new THREE.Vector3(x, 1.45, z), rate: 3.2, kind: 'brazier' }); if (hi || i < 2) this.point(0xff9a55, 8, x, 1.9, z + 0.3, 6, 0.3); });

    // Ketten, Leuchter, Glocke, Rohre, Schutt
    const links: [number, number, number, number][] = [];
    for (const [x, z, y0] of [[-4.5, -3.4, 2.3], [7.6, -4.0, 1.7], [lx, lz, ly + 0.2], [-0.02, -4.4, 5.3], [-11, -4.2, 1.2]]) for (let i = 0; i < 44 && y0 + i * 0.15 < 8.4; i++) links.push([x, y0 + i * 0.15, z, (i % 2) * 90]);
    this.put('chain_link', links);
    for (const n of ['chandelier', 'chandelier_candles', 'chandelier_flames']) this.put(n, [[0, 5.3, -4.4]]);
    this.put('bell', [[-4.5, 2.35, -3.4, 0, 0.55]]); this.put('bell_clapper', [[-4.5, 2.35, -3.4, 0, 0.55]]);
    this.put('pipe_straight', [[-12.8, 0.6, -7.3], [-10.8, 0.6, -7.3], [4.4, 0.45, -7.4], [6.4, 0.45, -7.4], [11, 4.6, -7.3], [13, 4.6, -7.3]]);
    this.put('pipe_valve', [[7.7, 0.45, -7.4]]); this.put('valve_wheel', [[7.7, 0.45, -6.85]]);
    this.put('rubble', [[-8, 0, -5.6, 30, 0.8], [3.9, 0, -5.4, 120, 0.55], [13, 0, -4, 200, 1], [-12.6, 0, -4.2, 80, 1]]);

    this.shafts([0.32, 0.42, 0.72], [-12, -6, 0, 6, 12].flatMap((x) => [0, 1].map((o) => [x + 1.2 + o * 0.5, 2.6, -5.0 + o * 0.7] as [number, number, number])));
    if (this.level > 0) this.mist([0.05, 0.055, 0.085], [0.22, 0.085, 0.03], 'smoothstep(5.0, 0.0, abs(vW.x - 5.7)) * 0.8 + smoothstep(3.0, 0.0, abs(vW.x)) * 0.5');
    this.dust();
  }
}
