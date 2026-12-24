/**
 * Wandelt die STL-Exporte aus 3D Builds in kompakte Spielmodelle um.
 *   npx tsx tools/models.ts <stl-ordner> [id ...]
 * Ergebnis: public/models/<id>.bin (JSON-Kopf + Puffer), gelesen von src/render/model.ts
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCALE = 0.01;
type V3 = [number, number, number];

interface PartSpec { file: string; material: string; color: string; bind?: string; bones?: string[]; pose?: string; mirror?: boolean; tris?: number; note?: string }
interface Rig { id: string; height: number; joints: Record<string, V3>; chains?: { name: string; parent: string; points: V3[] }[]; eyes?: { center?: V3; radius: number }; parts: PartSpec[] }
interface Mesh { pos: Float32Array; nor: Float32Array; idx: Uint32Array; spec: PartSpec; name: string; side: '' | 'L' | 'R'; ao?: Float32Array; curv?: Float32Array; bi?: Uint8Array; bw?: Uint8Array; lod?: Uint32Array }

/** Harte Materialien behalten scharfe Kanten, weiche werden rundum geglättet */
const HARD = new Set(['metal', 'copper', 'stone', 'glass', 'glow']);

function readSTL(file: string): Float32Array {
  const b = readFileSync(file);
  if (b.subarray(0, 5).toString() === 'solid' && b.length !== 84 + b.readUInt32LE(80) * 50) {
    const v = [...b.toString().matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap((m) => [+m[1], +m[2], +m[3]]);
    return new Float32Array(v);
  }
  const n = b.readUInt32LE(80);
  const out = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) out[i * 9 + k] = b.readFloatLE(84 + i * 50 + 12 + k * 4);
  return out;
}

/** CAD (Z oben, Front -Y, mm) -> Spiel (Y oben, Front +Z, Meter) */
const conv = (p: ArrayLike<number>, i = 0): V3 => [p[i] * SCALE, p[i + 2] * SCALE, -p[i + 1] * SCALE];

function weld(soup: Float32Array): { pos: Float32Array; idx: Uint32Array } {
  const map = new Map<string, number>(), pos: number[] = [], idx: number[] = [];
  for (let t = 0; t < soup.length; t += 9) {
    const tri: number[] = [];
    for (let k = 0; k < 3; k++) {
      const p = conv(soup, t + k * 3);
      const key = `${Math.round(p[0] * 2e5)},${Math.round(p[1] * 2e5)},${Math.round(p[2] * 2e5)}`;
      let i = map.get(key);
      if (i === undefined) { i = pos.length / 3; pos.push(...p); map.set(key, i); }
      tri.push(i);
    }
    if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) idx.push(...tri);
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}

function compact(pos: Float32Array, idx: Uint32Array) {
  const remap = new Int32Array(pos.length / 3).fill(-1), out: number[] = [];
  const ni = idx.map((i) => { if (remap[i] < 0) { remap[i] = out.length / 3; out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); } return remap[i]; });
  return { pos: new Float32Array(out), idx: ni };
}

/** Größte Ausdehnung in Metern: der Vereinfacher misst seinen Fehler relativ dazu, bei langen Teilen verschwänden sonst Fenster */
function extent(p: Float32Array) { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); } return Math.max(...hi.map((v, i) => v - lo[i])); }
function simplify(pos: Float32Array, idx: Uint32Array, tris: number, err = 0.02) {
  if (idx.length / 3 <= tris) return idx;
  const [r] = MeshoptSimplifier.simplify(idx, pos, 3, tris * 3, err, ['LockBorder']);
  return new Uint32Array(r);
}

/** Normalen: glatt, oder mit harten Kanten ab `crease` Grad (Ecken werden dann geteilt) */
function normals(pos: Float32Array, idx: Uint32Array, crease: number | null) {
  const nt = idx.length / 3, fn = new Float32Array(nt * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < nt; t++) {
    a.fromArray(pos, idx[t * 3] * 3); b.fromArray(pos, idx[t * 3 + 1] * 3); c.fromArray(pos, idx[t * 3 + 2] * 3);
    b.sub(a); c.sub(a); b.cross(c); b.toArray(fn, t * 3); // Länge = doppelte Fläche, also flächengewichtet
  }
  const nv = pos.length / 3;
  if (crease === null) {
    const n = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i++) for (let k = 0; k < 3; k++) n[idx[i] * 3 + k] += fn[((i / 3) | 0) * 3 + k];
    norm(n);
    return { pos, idx, nor: n };
  }
  const cos = Math.cos((crease * Math.PI) / 180);
  const faces: number[][] = Array.from({ length: nv }, () => []);
  for (let i = 0; i < idx.length; i++) faces[idx[i]].push(i);
  const unit = fn.slice(); norm(unit);
  const outP: number[] = [], outN: number[] = [], ni = new Uint32Array(idx.length);
  for (let v = 0; v < nv; v++) {
    const groups: { n: V3; dir: V3; id: number }[] = [];
    for (const corner of faces[v]) {
      const f = ((corner / 3) | 0) * 3;
      const u: V3 = [unit[f], unit[f + 1], unit[f + 2]];
      const n: V3 = [0, 0, 0];
      for (const o of faces[v]) {
        const g = ((o / 3) | 0) * 3;
        if (u[0] * unit[g] + u[1] * unit[g + 1] + u[2] * unit[g + 2] >= cos) for (let k = 0; k < 3; k++) n[k] += fn[g + k];
      }
      const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l;
      let g = groups.find((q) => q.n[0] * n[0] + q.n[1] * n[1] + q.n[2] * n[2] > 0.999);
      if (!g) { g = { n, dir: u, id: outP.length / 3 }; groups.push(g); outP.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); outN.push(...n); }
      ni[corner] = g.id;
    }
  }
  return { pos: new Float32Array(outP), idx: ni, nor: new Float32Array(outN) };
}

function norm(n: Float32Array) {
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
}

/** Nachbarschaft über Positionen hinweg, damit geteilte Ecken zusammenhängen */
function neighbours(m: Mesh) {
  const key = new Map<string, number>(), rep = new Uint32Array(m.pos.length / 3);
  for (let i = 0; i < rep.length; i++) {
    const k = `${m.pos[i * 3]},${m.pos[i * 3 + 1]},${m.pos[i * 3 + 2]}`;
    if (!key.has(k)) key.set(k, i);
    rep[i] = key.get(k)!;
  }
  const adj: Set<number>[] = Array.from({ length: rep.length }, () => new Set());
  for (let i = 0; i < m.idx.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = rep[m.idx[i + k]], b = rep[m.idx[i + ((k + 1) % 3)]];
    if (a !== b) { adj[a].add(b); adj[b].add(a); }
  }
  return { rep, adj };
}

/** Krümmung: >0 Kante (Abrieb, Glanz), <0 Kehle (Schmutz) */
function curvature(m: Mesh, scale: number) {
  const { rep, adj } = neighbours(m);
  let c = new Float32Array(rep.length);
  for (let i = 0; i < rep.length; i++) {
    if (rep[i] !== i) continue;
    let s = 0, n = 0;
    for (const j of adj[i]) {
      const d: V3 = [m.pos[j * 3] - m.pos[i * 3], m.pos[j * 3 + 1] - m.pos[i * 3 + 1], m.pos[j * 3 + 2] - m.pos[i * 3 + 2]];
      const l = Math.hypot(...d) || 1;
      s -= (d[0] * m.nor[i * 3] + d[1] * m.nor[i * 3 + 1] + d[2] * m.nor[i * 3 + 2]) / (l * Math.max(l, scale)); n++;
    }
    c[i] = n ? s / n : 0;
  }
  for (let it = 0; it < 2; it++) { const o = c.slice(); for (let i = 0; i < rep.length; i++) if (rep[i] === i && adj[i].size) { let s = c[i] * 2; for (const j of adj[i]) s += c[j]; o[i] = s / (adj[i].size + 2); } c = o; }
  const out = new Float32Array(rep.length);
  for (let i = 0; i < rep.length; i++) out[i] = Math.max(0, Math.min(1, 0.5 + c[rep[i]] * scale * 1.6));
  return out;
}

/** Umgebungsverdeckung per Strahlen gegen alle Teile zusammen */
function bakeAO(meshes: Mesh[], all: Mesh[], radius: number, rays: number, floor: boolean) {
  const geos = all.map((m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return new MeshBVH(g); });
  const dirs: THREE.Vector3[] = [];
  for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, ph = i * 2.399963; const r = Math.sqrt(u); dirs.push(new THREE.Vector3(r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - u))); }
  const ray = new THREE.Ray(), n = new THREE.Vector3(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
  for (const m of meshes) {
    const { rep, adj } = neighbours(m);
    let ao = new Float32Array(rep.length);
    for (let i = 0; i < rep.length; i++) {
      n.fromArray(m.nor, i * 3); q.setFromUnitVectors(z, n);
      let open = 0;
      for (const d of dirs) {
        ray.direction.copy(d).applyQuaternion(q);
        ray.origin.fromArray(m.pos, i * 3).addScaledVector(n, 0.003 * (radius / 0.35));
        let best = radius;
        for (const g of geos) { const h = g.raycastFirst(ray, THREE.DoubleSide, 0, best); if (h) best = Math.min(best, h.distance); }
        if (floor && ray.direction.y < 0) best = Math.min(best, ray.origin.y / -ray.direction.y);
        open += best / radius;
      }
      ao[i] = open / dirs.length;
    }
    const s = ao.slice();
    for (let i = 0; i < rep.length; i++) if (rep[i] === i && adj[i].size) { let v = ao[i] * 2; for (const j of adj[i]) v += ao[j]; s[i] = v / (adj[i].size + 2); }
    m.ao = s;
  }
}

// ------------------------------------------------------------------ Skelett

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'upperArmL', 'foreArmL', 'handL', 'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

function segments(j: Record<string, V3>) {
  const g: Record<string, V3> = {};
  for (const [k, v] of Object.entries(j)) { g[k] = conv(v); if (k.endsWith('L')) g[k.slice(0, -1) + 'R'] = conv([-v[0], v[1], v[2]]); }
  const mid = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // Je Knochen Strecken mit Radius: so gewinnt der Brustkorb die Flanken und nicht der Oberarm
  const S: Record<string, [V3, V3, number][]> = {
    hips: [[mid(g.hipL, g.hipR, 0.2), mid(g.hipL, g.hipR, 0.8), 0.09], [g.hips, g.spine, 0.1]],
    spine: [[g.spine, g.chest, 0.11]],
    chest: [[g.chest, mid(g.chest, g.neck, 0.85), 0.12], [mid(g.chest, g.shoulderL, 0.55), mid(g.chest, g.shoulderR, 0.55), 0.09]],
    neck: [[g.neck, g.head, 0.05]], head: [[g.head, g.headTop, 0.08]],
  };
  for (const s of ['L', 'R']) {
    S['clav' + s] = [[mid(g['clav' + s], g['shoulder' + s], 0.35), mid(g['clav' + s], g['shoulder' + s], 0.85), 0.045]];
    S['upperArm' + s] = [[g['shoulder' + s], g['elbow' + s], 0.05]];
    S['foreArm' + s] = [[g['elbow' + s], g['wrist' + s], 0.04]];
    S['hand' + s] = [[g['wrist' + s], g['handEnd' + s], 0.035]];
    S['thigh' + s] = [[g['hip' + s], g['knee' + s], 0.075]];
    S['shin' + s] = [[g['knee' + s], g['ankle' + s], 0.05]];
    S['foot' + s] = [[g['ankle' + s], g['toe' + s], 0.04]];
  }
  return { g, S };
}

function segDist(p: V3, a: V3, b: V3) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1)));
  return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t);
}

function skin(m: Mesh, names: string[], S: Record<string, [V3, V3, number][]>, smooth: number) {
  const nv = m.pos.length / 3, nb = names.length;
  let W = new Float32Array(nv * nb);
  const sigma = 0.014;
  for (let i = 0; i < nv; i++) {
    const p: V3 = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
    const d = names.map((b) => Math.min(...S[b].map(([a, c, r]) => segDist(p, a, c) - r)));
    const min = Math.min(...d);
    let s = 0;
    for (let b = 0; b < nb; b++) s += W[i * nb + b] = Math.exp(-(((d[b] - min) / sigma) ** 2) / 2);
    for (let b = 0; b < nb; b++) W[i * nb + b] /= s;
  }
  // Über die Oberfläche weichzeichnen: weiche Übergänge an Gelenken, ohne auf fremde Gliedmaßen zu springen
  const { rep, adj } = neighbours(m);
  for (let it = 0; it < smooth; it++) {
    const o = W.slice();
    for (let i = 0; i < nv; i++) {
      if (rep[i] !== i || !adj[i].size) continue;
      for (let b = 0; b < nb; b++) { let s = 0; for (const j of adj[i]) s += W[j * nb + b]; o[i * nb + b] = W[i * nb + b] * 0.4 + (s / adj[i].size) * 0.6; }
    }
    W = o;
  }
  return packWeights(nv, nb, (i, b) => W[rep[i] * nb + b], (b) => BONE_INDEX.get(names[b])!);
}

const BONE_INDEX = new Map<string, number>();

function packWeights(nv: number, nb: number, w: (i: number, b: number) => number, id: (b: number) => number) {
  const bi = new Uint8Array(nv * 4), bw = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    const top = Array.from({ length: nb }, (_, b) => [w(i, b), b]).sort((a, c) => c[0] - a[0]).slice(0, 4);
    const s = top.reduce((a, t) => a + t[0], 0) || 1;
    let left = 255;
    top.forEach(([v, b], k) => { const q = k === top.length - 1 ? left : Math.min(left, Math.round((v / s) * 255)); bi[i * 4 + k] = id(b); bw[i * 4 + k] = q; left -= q; });
    if (left > 0) bw[i * 4] += left;
  }
  return { bi, bw };
}

// ------------------------------------------------------------------ Ausgabe

class Writer {
  chunks: Uint8Array[] = []; size = 0;
  add(a: ArrayBufferView) {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const off = this.size; this.chunks.push(u); this.size += u.length;
    const pad = (4 - (this.size % 4)) % 4; if (pad) { this.chunks.push(new Uint8Array(pad)); this.size += pad; }
    return off;
  }
}

function writeModel(id: string, head: Record<string, unknown>, meshes: Mesh[]) {
  const w = new Writer();
  const parts = meshes.map((m) => {
    const nv = m.pos.length / 3;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.pos.length; i++) { min[i % 3] = Math.min(min[i % 3], m.pos[i]); max[i % 3] = Math.max(max[i % 3], m.pos[i]); }
    const ext = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
    const q = new Uint16Array(nv * 4), n8 = new Int8Array(nv * 4), col = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      for (let k = 0; k < 3; k++) { q[i * 4 + k] = Math.round(((m.pos[i * 3 + k] - min[k]) / ext) * 65535); n8[i * 4 + k] = Math.round(m.nor[i * 3 + k] * 127); }
      col[i * 4] = Math.round((m.ao?.[i] ?? 1) * 255); col[i * 4 + 1] = Math.round((m.curv?.[i] ?? 0.5) * 255); col[i * 4 + 3] = 255;
    }
    const I = nv < 65536 ? Uint16Array : Uint32Array;
    return {
      name: m.name, material: m.spec.material, color: m.spec.color, pose: m.spec.pose, side: m.side, rigid: m.spec.bind && m.spec.bind !== 'auto' && !m.spec.bind.startsWith('chain:') ? m.spec.bind : undefined,
      min, ext, verts: nv, wide: nv >= 65536,
      pos: w.add(q), nor: w.add(n8), col: w.add(col), idx: [w.add(new I(m.idx)), m.idx.length], lod: m.lod ? [w.add(new I(m.lod)), m.lod.length] : undefined,
      bi: m.bi ? w.add(m.bi) : undefined, bw: m.bw ? w.add(m.bw) : undefined,
    };
  });
  const json = Buffer.from(JSON.stringify({ ...head, parts }));
  const pad = (4 - (json.length % 4)) % 4;
  const h = Buffer.alloc(8); h.writeUInt32LE(0x4d535247, 0); h.writeUInt32LE(json.length + pad, 4);
  const out = Buffer.concat([h, json, Buffer.alloc(pad, 32), ...w.chunks]);
  mkdirSync(join(ROOT, 'public/models'), { recursive: true });
  writeFileSync(join(ROOT, 'public/models', id + '.bin'), out);
  const tris = meshes.reduce((a, m) => a + m.idx.length / 3, 0), lod = meshes.reduce((a, m) => a + (m.lod ?? m.idx).length / 3, 0);
  console.log(`${id}: ${meshes.length} Teile, ${Math.round(tris)} Dreiecke (klein ${Math.round(lod)}), ${(out.length / 1024).toFixed(0)} KB`);
}

function load(dir: string, spec: PartSpec, tris: number, crease: number): Mesh {
  const file = join(dir, spec.file.replace(/\.stl$/, '') + '.stl');
  const raw = weld(readSTL(file));
  const hard = HARD.has(spec.material);
  const c = compact(raw.pos, simplify(raw.pos, raw.idx, spec.tris ?? tris));
  const n = normals(c.pos, c.idx, hard ? crease : null);
  return { ...n, spec, name: spec.file, side: '' };
}

function mirrorMesh(m: Mesh): Mesh {
  const pos = m.pos.slice(), nor = m.nor.slice(), idx = m.idx.slice();
  for (let i = 0; i < pos.length; i += 3) { pos[i] *= -1; nor[i] *= -1; }
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return { pos, nor, idx, name: m.name + '_r', side: 'R', spec: { ...m.spec, bind: m.spec.bind?.replace(/L$/, 'R'), bones: m.spec.bones?.map((b) => b.replace(/L$/, 'R')) } };
}

function fighter(id: string, stl: string) {
  const rig: Rig = JSON.parse(readFileSync(join(ROOT, 'modelle', id, 'rig.json'), 'utf8'));
  const dir = join(stl, id);
  const { g, S } = segments(rig.joints);
  BONE_INDEX.clear(); BONES.forEach((b, i) => BONE_INDEX.set(b, i));
  const chains = (rig.chains ?? []).map((c) => {
    const pts = c.points.map((p) => conv(p)), bones: number[] = [];
    pts.slice(0, -1).forEach((_, i) => { BONE_INDEX.set(`${c.name}_${i}`, BONE_INDEX.size); bones.push(BONE_INDEX.size - 1); });
    return { name: c.name, parent: c.parent, points: pts, bones };
  });
  // Budget nach Rohgröße verteilen, damit große Flächen genug Dreiecke behalten
  const BUDGET = 62000, raw = rig.parts.map((p) => { const b = readFileSync(join(dir, p.file.replace(/\.stl$/, '') + '.stl')); return ((b.length - 84) / 50) * (p.mirror ? 2 : 1); });
  const weight = raw.map((r, i) => Math.sqrt(r) * (['skin', 'hair'].includes(rig.parts[i].material) ? 1.6 : 1)), sum = weight.reduce((a, b) => a + b, 0);
  const meshes: Mesh[] = [];
  rig.parts.forEach((spec, i) => {
    const m = load(dir, spec, Math.max(300, Math.round((BUDGET * weight[i]) / sum / (spec.mirror ? 2 : 1))), 38);
    if (spec.mirror) { m.side = 'L'; meshes.push(m, mirrorMesh(m)); } else meshes.push(m);
  });
  for (const m of meshes) {
    const bind = m.spec.bind ?? 'auto', nv = m.pos.length / 3;
    if (bind === 'auto') Object.assign(m, skin(m, m.spec.bones ?? BONES.filter((b) => !b.startsWith('hand') || m.spec.material !== 'skin' || true), S, 14));
    else if (bind.startsWith('chain:')) {
      const c = chains.find((q) => q.name === bind.slice(6));
      if (!c) throw new Error(`${id}/${m.name}: Kette ${bind} fehlt`);
      const names = [c.parent, ...c.bones.map((_, i) => `${c.name}_${i}`)];
      const T: Record<string, [V3, V3, number][]> = {};
      const first = c.points[0], second = c.points[1];
      const up: V3 = [first[0] * 2 - second[0], first[1] * 2 - second[1], first[2] * 2 - second[2]];
      T[c.parent] = [[up, first, 0]];
      c.bones.forEach((_, i) => (T[`${c.name}_${i}`] = [[c.points[i], c.points[i + 1], 0]]));
      Object.assign(m, skin(m, names, T, 10));
    } else {
      const b = BONE_INDEX.get(bind);
      if (b === undefined) throw new Error(`${id}/${m.name}: Knochen ${bind} unbekannt`);
      m.bi = new Uint8Array(nv * 4).fill(b); m.bw = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) m.bw[i * 4] = 255;
    }
    m.lod = simplify(m.pos, m.idx, Math.max(120, Math.round(m.idx.length / 3 * 0.35)), 0.05);
    m.curv = curvature(m, 0.012);
  }
  // Offene und geschlossene Hand nicht gegeneinander verschatten
  for (const m of meshes) bakeAO([m], meshes.filter((o) => o === m || !o.spec.pose || (o.spec.pose === 'fist' && !m.spec.pose)), 0.35, 48, false);
  writeModel(id, { id, kind: 'fighter', height: rig.height * SCALE, joints: g, bones: BONES, chains, eyes: rig.eyes?.center && { center: conv(rig.eyes.center), radius: rig.eyes.radius * SCALE } }, meshes);
}

function kit(id: string, stl: string) {
  const k: { id: string; parts: PartSpec[] } = JSON.parse(readFileSync(join(ROOT, 'modelle', id, 'kit.json'), 'utf8'));
  const dir = join(stl, id);
  const meshes = k.parts.filter((p) => { const ok = existsSync(join(dir, p.file.replace(/\.stl$/, '') + '.stl')); if (!ok) console.warn(`fehlt: ${p.file}`); return ok; }).map((p) => load(dir, p, 9000, 32));
  for (const m of meshes) {
    m.curv = curvature(m, 0.05);
    const near = meshes.filter((o) => o === m || o.name.split('_')[0] === m.name.split('_')[0]);
    bakeAO([m], near, 1.2, 40, false);
    m.lod = simplify(m.pos, m.idx, Math.max(60, Math.round(m.idx.length / 3 * 0.4)), Math.min(0.05, 0.03 / extent(m.pos)));
  }
  writeModel(id, { id, kind: 'kit' }, meshes);
}

await MeshoptSimplifier.ready;
const [stl, ...ids] = process.argv.slice(2);
if (!stl) { console.error('Aufruf: npx tsx tools/models.ts <stl-ordner> [id ...]'); process.exit(1); }
for (const id of ids.length ? ids : readdirSync(join(ROOT, 'modelle'))) {
  const base = join(ROOT, 'modelle', id);
  if (existsSync(join(base, 'rig.json'))) fighter(id, stl);
  else if (existsSync(join(base, 'kit.json'))) kit(id, stl);
}
