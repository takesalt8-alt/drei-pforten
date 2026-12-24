import * as THREE from 'three';
import type { ChainDef } from '../anim/rig';

interface PartHead {
  name: string; material: string; color: string; pose?: string; side: string; rigid?: string;
  min: number[]; ext: number; verts: number; wide: boolean;
  pos: number; nor: number; col: number; idx: [number, number]; lod?: [number, number]; bi?: number; bw?: number;
}
export interface ModelFile {
  id: string; kind: 'fighter' | 'kit'; height: number;
  joints: Record<string, [number, number, number]>; bones: string[]; chains: ChainDef[];
  eyes?: { center: [number, number, number]; radius: number };
  parts: PartHead[]; data: ArrayBuffer; base: number;
}

/** Größen aller Modelldateien in Bytes, trägt vite.config.ts beim Bauen ein */
declare const __MODEL_SIZES__: Record<string, number>;
let got = 0, want = 0;
/** Meldet den echten Ladefortschritt von 0 bis 1 */
export const loading: { on: ((p: number) => void) | null } = { on: null };
async function read(r: Response) {
  if (!r.body) return r.arrayBuffer();
  const out: Uint8Array[] = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; got += value.length; loading.on?.(Math.min(1, got / Math.max(want, 1))); }
  const all = new Uint8Array(n); let o = 0; for (const c of out) { all.set(c, o); o += c.length; } return all.buffer;
}
const cache = new Map<string, Promise<ModelFile>>();
export function loadModel(id: string): Promise<ModelFile> {
  let p = cache.get(id);
  if (!p) {
    want += __MODEL_SIZES__[id] ?? 2e6;
    p = fetch(`./models/${id}.bin`).then(async (r) => {
      if (!r.ok) throw new Error(`Modell ${id} fehlt (${r.status})`);
      const buf = await read(r), v = new DataView(buf);
      if (v.getUint32(0, true) !== 0x4d535247) throw new Error(`Modell ${id} ist beschädigt`);
      const n = v.getUint32(4, true);
      return { ...JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), data: buf, base: 8 + n } as ModelFile;
    });
    cache.set(id, p);
  }
  return p;
}

export interface MergedGeo { material: string; pose: string; geo: THREE.BufferGeometry; names: string[] }

/** Fasst Teile gleichen Materials zusammen (Farbe steckt in den Ecken), das spart Zeichenaufrufe */
export function mergeParts(m: ModelFile, parts: PartHead[], lod: boolean, key = (p: PartHead) => `${p.material}|${p.pose ?? ''}`): MergedGeo[] {
  const groups = new Map<string, PartHead[]>();
  for (const p of parts) { const k = key(p); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(p); }
  return [...groups.values()].map((list) => {
    const nv = list.reduce((a, p) => a + p.verts, 0), sel = (p: PartHead) => (lod && p.lod ? p.lod : p.idx);
    const ni = list.reduce((a, p) => a + sel(p)[1], 0);
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), bake = new Uint8Array(nv * 4), col = new Float32Array(nv * 3);
    const bi = new Uint8Array(nv * 4), bw = new Uint8Array(nv * 4), idx = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
    let v = 0, i = 0, skinned = false;
    const c = new THREE.Color();
    for (const p of list) {
      const q = new Uint16Array(m.data, m.base + p.pos, p.verts * 4);
      c.set(p.color);
      for (let k = 0; k < p.verts; k++) {
        for (let a = 0; a < 3; a++) pos[(v + k) * 3 + a] = p.min[a] + (q[k * 4 + a] / 65535) * p.ext;
        col[(v + k) * 3] = c.r; col[(v + k) * 3 + 1] = c.g; col[(v + k) * 3 + 2] = c.b;
      }
      nor.set(new Int8Array(m.data, m.base + p.nor, p.verts * 4), v * 4);
      bake.set(new Uint8Array(m.data, m.base + p.col, p.verts * 4), v * 4);
      if (p.bi !== undefined) { skinned = true; bi.set(new Uint8Array(m.data, m.base + p.bi, p.verts * 4), v * 4); bw.set(new Uint8Array(m.data, m.base + p.bw!, p.verts * 4), v * 4); }
      const [off, n] = sel(p), src = p.wide ? new Uint32Array(m.data, m.base + off, n) : new Uint16Array(m.data, m.base + off, n);
      for (let k = 0; k < n; k++) idx[i + k] = src[k] + v;
      v += p.verts; i += n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('bake', new THREE.BufferAttribute(bake, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (skinned) { g.setAttribute('skinIndex', new THREE.BufferAttribute(bi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4, true)); }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return { material: list[0].material, pose: list[0].pose ?? '', geo: g, names: list.map((p) => p.name) };
  });
}

/** Haare als Schalen: dieselbe Fläche `n`-mal, jede weiter außen und löchriger. Ergibt Strähnen und einen weichen Umriss. */
export function furShells(g: THREE.BufferGeometry, n: number): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry(), nv = g.attributes.position.count, src = g.index!.array, idx = new Uint32Array(src.length * n), sh = new Float32Array(nv * n);
  for (const [k, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) {
    const A = a.array.constructor as new (n: number) => Float32Array, d = new A(a.array.length * n); for (let i = 0; i < n; i++) d.set(a.array as Float32Array, a.array.length * i);
    out.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize, a.normalized));
  }
  for (let i = 0; i < n; i++) { sh.fill((i + 1) / n, nv * i, nv * (i + 1)); for (let k = 0; k < src.length; k++) idx[src.length * i + k] = src[k] + nv * i; }
  out.setAttribute('shell', new THREE.BufferAttribute(sh, 1)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
