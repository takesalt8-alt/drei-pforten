import * as THREE from 'three';
import { Animator } from '../anim/animator';
import type { ClipSet } from '../anim/build';
import { I } from '../anim/pose';
import { Rig } from '../anim/rig';
import type { Fighter } from '../sim/fighter';
import { bodyUniforms, makeMaterial, type BodyUniforms } from './materials';
import { mergeParts, type ModelFile } from './model';

export interface Look { eye: string; rimBoost?: number }

/** Ein sichtbarer Kämpfer: Netz, Knochen, Animation */
export class FighterView {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  readonly anim: Animator;
  readonly u: BodyUniforms = bodyUniforms();
  private readonly skeleton: THREE.Skeleton;
  private readonly hands: { fist: THREE.Object3D[]; open: THREE.Object3D[] }[] = [];
  private readonly mats: THREE.Material[] = [];
  readonly meshes: THREE.SkinnedMesh[] = [];
  x = 0; y = 0;

  constructor(readonly model: ModelFile, clips: ClipSet, look: Look, lod = false, cold = false) {
    this.rig = new Rig(model.joints, model.bones, model.chains, model.height);
    this.anim = new Animator(clips);
    const bones = this.rig.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; });
    const inv = this.rig.restPos.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    this.skeleton = new THREE.Skeleton(bones, inv);
    // Hände einzeln je Seite, damit eine offen und eine geschlossen sein kann
    const groups = mergeParts(model, model.parts, lod, (p) => `${p.material}|${p.pose ? p.pose + p.side : ''}`);
    this.hands = [{ fist: [], open: [] }, { fist: [], open: [] }];
    const cache = new Map<string, THREE.Material>();
    for (const g of groups) {
      const eye = g.material === 'eyes' && model.eyes ? { ...model.eyes, color: look.eye } : undefined;
      let mat = cache.get(g.material);
      if (!mat) { mat = makeMaterial(g.material, this.u, { eye }); if (cold && ['cloth', 'leather', 'hair', 'copper'].includes(g.material)) (mat as THREE.MeshStandardMaterial).color.setRGB(0.42, 0.55, 0.9); cache.set(g.material, mat); this.mats.push(mat); }
      const mesh = new THREE.SkinnedMesh(g.geo, mat);
      mesh.bindMode = THREE.DetachedBindMode;
      mesh.bind(this.skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = g.material !== 'glow' && g.material !== 'glass';
      mesh.receiveShadow = g.material !== 'glow';
      if (g.pose) {
        const side = model.parts.find((p) => p.name === g.names[0] && p.pose === g.pose)!.side;
        this.hands[side === 'R' ? 1 : 0][g.pose as 'fist' | 'open'].push(mesh);
      }
      this.meshes.push(mesh);
      this.group.add(mesh);
    }
  }

  /** Aus dem Kampfkern übernehmen. `t` = Animationszeit in Ticks, dt in Sekunden. */
  update(f: Fighter, x: number, y: number, t: number, dt: number, limit = Infinity) {
    const p = this.anim.update(f, t, dt * 60);
    const tilt = f.state === 'held' ? f.tilt : 0;
    if (tilt) p[I.T] += tilt;
    // Faust und Fuß stoppen am Körper des Gegners, statt hindurchzugehen
    const keep = LIMBS.map((k) => p[k]), max = limit / this.rig.scale;
    if (f.state === 'attack') for (const k of LIMBS) p[k] = Math.min(p[k], max);
    this.apply(p, x, y, f.facing, dt);
    LIMBS.forEach((k, i) => (p[k] = keep[i]));
    if (tilt) p[I.T] -= tilt;
  }

  apply(p: Float32Array, x: number, y: number, facing: number, dt: number) {
    this.x = x; this.y = y;
    this.rig.solve(p, x, y, facing, dt);
    const one = _one;
    this.rig.bones.forEach((b, i) => this.skeleton.bones[i].matrixWorld.compose(b.pos, b.rot, one));
    // Beim Blick nach links sind linke und rechte Knochen getauscht
    const [l, r] = facing > 0 ? [p[I.oL], p[I.oR]] : [p[I.oR], p[I.oL]];
    [l, r].forEach((o, s) => {
      for (const m of this.hands[s].fist) m.visible = o < 0.5;
      for (const m of this.hands[s].open) m.visible = o >= 0.5;
    });
  }

  dispose() { this.meshes.forEach((m) => m.geometry.dispose()); this.mats.forEach((m) => m.dispose()); this.skeleton.dispose(); }
}
/** Kanäle für die Vorwärtslage von Händen und Füßen */
const LIMBS = [I.L, I.R, I.l, I.r];
const _one = new THREE.Vector3(1, 1, 1);
