import * as THREE from 'three';
import { I, type Pose } from './pose';

const V = () => new THREE.Vector3();
const Qn = () => new THREE.Quaternion();
const RAD = Math.PI / 180, ONE = new THREE.Vector3(1, 1, 1);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export interface ChainDef { name: string; parent: string; points: [number, number, number][]; bones: number[] }

interface BoneState { pos: THREE.Vector3; rot: THREE.Quaternion }

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Basis aus Hauptachse d und Scharniernormale n */
function basis(d: THREE.Vector3, n: THREE.Vector3, out: THREE.Quaternion) {
  const z = _b1.copy(n).addScaledVector(d, -n.dot(d)).normalize();
  const y = _b2.crossVectors(z, d);
  return out.setFromRotationMatrix(_m.makeBasis(d, y, z));
}
const _b1 = V(), _b2 = V(), _m = new THREE.Matrix4();
const _q1 = Qn(), _q2 = Qn(), _q3 = Qn(), _e = V(), _d = V(), _p = V(), _n = V(), _t = V(), _u = V(), _w = V();

/**
 * Löst Haltungen in Knochenstellungen auf. Alles wird in einem festen Raum gerechnet (Blick nach +X)
 * und für die andere Seite gespiegelt, damit die Brust immer zur Kamera offen bleibt.
 */
export class Rig {
  readonly bones: BoneState[];
  readonly index = new Map<string, number>();
  readonly scale: number;
  private readonly rest: Record<string, THREE.Vector3> = {};
  private readonly len: Record<string, number> = {};
  private readonly restBasis: Record<string, THREE.Quaternion> = {};
  readonly restPos: THREE.Vector3[] = [];
  /** Größe je Knochen, gemessen von seinem Gelenk aus */
  readonly sizes: THREE.Vector3[];
  private readonly work: BoneState[];
  private readonly chains: { def: ChainDef; pts: THREE.Vector3[]; old: THREE.Vector3[]; rest: THREE.Vector3[]; len: number[]; stiff: number }[] = [];
  private fresh = true;

  constructor(joints: Record<string, [number, number, number]>, names: string[], chains: ChainDef[], height: number) {
    this.scale = height / 1.82;
    for (const [k, v] of Object.entries(joints)) this.rest[k] = new THREE.Vector3(...v);
    names.forEach((n, i) => this.index.set(n, i));
    const r = this.rest;
    const start: Record<string, string> = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head' };
    for (const s of ['L', 'R']) Object.assign(start, { ['clav' + s]: 'clav' + s, ['upperArm' + s]: 'shoulder' + s, ['foreArm' + s]: 'elbow' + s, ['hand' + s]: 'wrist' + s, ['thigh' + s]: 'hip' + s, ['shin' + s]: 'knee' + s, ['foot' + s]: 'ankle' + s });
    names.forEach((n) => this.restPos.push(r[start[n]].clone()));
    for (const s of ['L', 'R']) {
      const seg = (a: string, b: string, key: string, pole: THREE.Vector3) => {
        const d = r[b + s].clone().sub(r[a + s]);
        this.len[key + s] = d.length();
        d.normalize();
        this.restBasis[key + s] = basis(d, new THREE.Vector3().crossVectors(d, pole), Qn()).clone().invert();
      };
      const back = new THREE.Vector3(0, 0, -1), front = new THREE.Vector3(0, 0, 1);
      seg('shoulder', 'elbow', 'upperArm', back); seg('elbow', 'wrist', 'foreArm', back);
      seg('hip', 'knee', 'thigh', front); seg('knee', 'ankle', 'shin', front);
    }
    for (const c of chains) {
      const pts = c.points.map((p) => new THREE.Vector3(...p));
      c.bones.forEach((_, i) => { this.index.set(`${c.name}_${i}`, names.length + this.restPos.length - names.length); this.restPos.push(pts[i].clone()); });
      this.chains.push({ def: c, pts: pts.map((p) => p.clone()), old: pts.map((p) => p.clone()), rest: pts, len: pts.slice(1).map((p, i) => p.distanceTo(pts[i])), stiff: /braid|hair|sash/i.test(c.name) ? 0.05 : 0.12 });
    }
    this.sizes = this.restPos.map(() => new THREE.Vector3(1, 1, 1));
    this.bones = this.restPos.map(() => ({ pos: V(), rot: Qn() }));
    this.work = this.restPos.map(() => ({ pos: V(), rot: Qn() }));
  }

  size(bone: string, x: number, y: number, z: number) { this.sizes[this.index.get(bone)!].set(x, y, z); }

  private orient(p: Pose, o: number, out: THREE.Quaternion) {
    return out.setFromAxisAngle(Y, (90 - p[o]) * RAD).multiply(_q3.setFromAxisAngle(X, p[o + 1] * RAD)).multiply(_q3.setFromAxisAngle(Z, p[o + 2] * RAD));
  }

  /** Punkt, der in Ruhe bei `rest` liegt, am Knochen `b` */
  private attach(b: BoneState, restBone: THREE.Vector3, rest: THREE.Vector3, out: THREE.Vector3, size = ONE) {
    return out.copy(rest).sub(restBone).multiply(size).applyQuaternion(b.rot).add(b.pos);
  }

  solve(p: Pose, x: number, y: number, facing: number, dt: number) {
    const s = this.scale, r = this.rest, w = this.work, id = (n: string) => this.index.get(n)!;
    const hips = w[id('hips')], spine = w[id('spine')], chest = w[id('chest')], neck = w[id('neck')], head = w[id('head')];

    const hipY = this.reachDown(p, s);
    hips.pos.set(p[I.h] * s, hipY, p[I.h + 2] * s);
    this.orient(p, I.H, hips.rot);
    this.orient(p, I.C, chest.rot);
    spine.rot.slerpQuaternions(hips.rot, chest.rot, 0.45);
    this.attach(hips, r.hips, r.spine, spine.pos);
    this.attach(spine, r.spine, r.chest, chest.pos);
    this.attach(chest, r.chest, r.neck, neck.pos);
    this.orient(p, I.N, head.rot);
    neck.rot.slerpQuaternions(chest.rot, head.rot, 0.5);
    this.attach(neck, r.neck, r.head, head.pos);

    this.arm(p, 'L', I.L, 1, chest);
    this.arm(p, 'R', I.R, -1, chest);
    this.leg(p, 'L', I.l, hips);
    this.leg(p, 'R', I.r, hips);

    // Ganzkörper-Kippung um die Hüfte
    const tilt = p[I.T];
    const n = this.restPos.length - this.chains.reduce((a, c) => a + c.def.bones.length, 0);
    if (Math.abs(tilt) > 0.01) {
      _q1.setFromAxisAngle(Z, tilt * RAD);
      const c = _t.copy(hips.pos);
      for (let i = 0; i < n; i++) { w[i].pos.sub(c).applyQuaternion(_q1).add(c); w[i].rot.premultiply(_q1); }
    }
    // Spiegeln und in die Welt setzen
    for (const [name, i] of this.index) {
      if (i >= n) continue;
      const o = this.bones[i];
      if (facing > 0) { o.pos.copy(w[i].pos); o.rot.copy(w[i].rot); }
      else {
        const src = name.endsWith('L') ? name.slice(0, -1) + 'R' : name.endsWith('R') ? name.slice(0, -1) + 'L' : name;
        const q = w[id(src)];
        o.pos.set(-q.pos.x, q.pos.y, q.pos.z);
        o.rot.set(q.rot.x, -q.rot.y, -q.rot.z, q.rot.w);
      }
      o.pos.x += x; o.pos.y += y;
    }
    this.simulateChains(dt);
  }

  /** Senkt die Hüfte, falls ein Standbein sonst nicht bis zum Boden reicht */
  private reachDown(p: Pose, s: number) {
    let y = p[I.h + 1] * s;
    if (Math.abs(p[I.T]) > 25) return y;
    for (const o of [I.l, I.r]) {
      if (p[o + 1] > 0.04) continue;
      const leg = (this.len.thighL + this.len.shinL) * 0.992;
      const dx = (p[o] - p[I.h]) * s, dz = (p[o + 2] - p[I.h + 2]) * s * 0.6;
      const max = Math.sqrt(Math.max(0.01, leg * leg - dx * dx - dz * dz)) + this.rest.ankleL.y + (this.rest.hips.y - this.rest.hipL.y);
      y = Math.min(y, max + Math.sin(Math.max(0, p[o + 3]) * RAD) * 0.1 * s);
    }
    return y;
  }

  private arm(p: Pose, sd: 'L' | 'R', o: number, sign: number, chest: BoneState) {
    const s = this.scale, r = this.rest, w = this.work;
    const clav = w[this.index.get('clav' + sd)!], up = w[this.index.get('upperArm' + sd)!], fo = w[this.index.get('foreArm' + sd)!], ha = w[this.index.get('hand' + sd)!];
    const target = _t.set(p[o] * s, p[o + 1] * s, p[o + 2] * s);
    this.attach(chest, r.chest, r['clav' + sd], clav.pos);
    const S0 = this.attach(chest, r.chest, r['shoulder' + sd], _u);
    // Schulter geht mit: hebt sich bei erhobenem Arm und schiebt sich bei Schlägen nach vorn
    _d.copy(target).sub(S0);
    const reach = this.len['upperArm' + sd] + this.len['foreArm' + sd];
    const over = Math.max(0, Math.min(1, (_d.length() - reach * 0.72) / (reach * 0.4)));
    const lift = smooth(0.0, 0.9, _d.y / reach);
    _d.normalize();
    clav.rot.copy(chest.rot);
    const from = _w.copy(S0).sub(clav.pos), to = _p.copy(from).addScaledVector(_d, 0.075 * s * over).addScaledVector(Y, 0.05 * s * lift);
    clav.rot.premultiply(_q1.setFromUnitVectors(from.normalize(), to.normalize()));
    this.attach(clav, r['clav' + sd], r['shoulder' + sd], up.pos);

    const pole = _n.set(sign * 0.55, -0.8, -0.35).applyQuaternion(chest.rot);
    this.twoBone(up, fo, target, pole, p[o + 3] * sign, this.len['upperArm' + sd], this.len['foreArm' + sd], 'upperArm' + sd, 'foreArm' + sd);
    // Verdrehung des Unterarms: halb im Unterarm, ganz in der Hand
    const dir = _d.copy(_e).normalize(); // _e = Richtung Unterarm aus twoBone
    const tw = p[o + 4] * sign * RAD;
    ha.pos.copy(fo.pos).addScaledVector(dir, this.len['foreArm' + sd]);
    ha.rot.copy(fo.rot).premultiply(_q1.setFromAxisAngle(dir, tw));
    fo.rot.premultiply(_q1.setFromAxisAngle(dir, tw * 0.5));
  }

  private leg(p: Pose, sd: 'L' | 'R', o: number, hips: BoneState) {
    const s = this.scale, r = this.rest, w = this.work;
    const th = w[this.index.get('thigh' + sd)!], sh = w[this.index.get('shin' + sd)!], ft = w[this.index.get('foot' + sd)!];
    this.attach(hips, r.hips, r['hip' + sd], th.pos);
    const yaw = p[o + 4], pitch = p[o + 3];
    const floor = _q2.setFromAxisAngle(Y, (90 - yaw) * RAD).multiply(_q3.setFromAxisAngle(X, pitch * RAD)).clone();
    const free = smooth(0.12, 0.42, p[o + 1]);
    const ankleH = r['ankle' + sd].y;
    // Am Boden rollt der Fuß über den Ballen ab
    const ball = 0.13 * s;
    _w.set(0, ankleH, -ball).applyQuaternion(floor).add(_p.set(0, 0, ball).applyAxisAngle(Y, (90 - yaw) * RAD));
    const target = _t.set(p[o] * s, p[o + 1] * s, p[o + 2] * s).addScaledVector(_w, 1 - free);
    const pole = _n.set(0, 0, 1).applyAxisAngle(Y, (90 - yaw) * RAD).multiplyScalar(0.7).add(_p.set(sd === 'L' ? 0.12 : -0.12, 0, 0.6).applyQuaternion(hips.rot));
    this.twoBone(th, sh, target, pole, p[o + 5], this.len['thigh' + sd], this.len['shin' + sd], 'thigh' + sd, 'shin' + sd);
    ft.pos.copy(sh.pos).addScaledVector(_e, this.len['shin' + sd]);
    // Freier Fuß folgt dem Schienbein, die Spitze streckt sich
    _q1.copy(sh.rot).multiply(_q3.setFromAxisAngle(X, (12 + p[I.pt] * 45) * RAD));
    ft.rot.slerpQuaternions(floor, _q1, free);
  }

  /** Zwei Knochen zum Ziel. Hinterlässt in _e die Richtung des zweiten Knochens. */
  private twoBone(a: BoneState, b: BoneState, target: THREE.Vector3, pole: THREE.Vector3, swivel: number, la: number, lb: number, ka: string, kb: string) {
    const d = _d.copy(target).sub(a.pos);
    const dist = Math.min(Math.max(d.length(), Math.abs(la - lb) + 0.04), (la + lb) * 0.996);
    d.normalize();
    const perp = _p.copy(pole).addScaledVector(d, -pole.dot(d));
    if (perp.lengthSq() < 1e-6) perp.set(0, 1, 0).addScaledVector(d, -d.y);
    perp.normalize();
    if (swivel) perp.applyAxisAngle(d, swivel * RAD);
    const cos = (la * la + dist * dist - lb * lb) / (2 * la * dist), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const n = _n.crossVectors(d, perp).normalize();
    const da = _w.copy(d).multiplyScalar(cos).addScaledVector(perp, sin).normalize();
    b.pos.copy(a.pos).addScaledVector(da, la);
    a.rot.copy(basis(da, n, _q1)).multiply(this.restBasis[ka]);
    const db = _e.copy(a.pos).addScaledVector(d, dist).sub(b.pos).normalize();
    b.rot.copy(basis(db, n, _q1)).multiply(this.restBasis[kb]);
  }

  /** Mantelschöße, Zopf, Schärpe: einfache Punktketten mit Trägheit */
  private simulateChains(dt: number) {
    const id = (n: string) => this.index.get(n)!;
    const steps = Math.min(3, Math.max(1, Math.round(dt * 60)));
    for (const c of this.chains) {
      const pi = id(c.def.parent), par = this.bones[pi], pr = this.restPos[pi], sz = this.sizes[pi];
      const anchor = this.attach(par, pr, c.rest[0], _u, sz);
      if (this.fresh || anchor.distanceToSquared(c.pts[0]) > 1.2) c.pts.forEach((pt, i) => { this.attach(par, pr, c.rest[i], pt, sz); c.old[i].copy(pt); });
      const start = c.pts[0].clone();
      for (let k = 1; k <= steps && dt > 0; k++) {
        c.pts[0].lerpVectors(start, anchor, k / steps);
        for (let i = 1; i < c.pts.length; i++) {
          const pt = c.pts[i], old = c.old[i];
          _w.copy(pt).sub(old).multiplyScalar(0.94);
          old.copy(pt);
          pt.add(_w); pt.y -= 9.81 / 3600;
          this.attach(par, pr, c.rest[i], _p, sz);
          pt.lerp(_p, c.stiff / (1 + i * 0.8));
        }
        for (let it = 0; it < 3; it++) for (let i = 1; i < c.pts.length; i++) {
          const a = c.pts[i - 1], pt = c.pts[i];
          _d.copy(pt).sub(a); const l = _d.length() || 1;
          pt.copy(a).addScaledVector(_d, c.len[i - 1] / l);
          this.collide(pt);
          if (pt.y < 0.03) pt.y = 0.03;
        }
      }
      c.pts[0].copy(anchor);
      c.def.bones.forEach((_, i) => {
        const b = this.bones[id(`${c.def.name}_${i}`)];
        b.pos.copy(c.pts[i]);
        _w.copy(c.rest[i + 1]).sub(c.rest[i]).normalize().applyQuaternion(par.rot);
        _d.copy(c.pts[i + 1]).sub(c.pts[i]).normalize();
        b.rot.copy(par.rot).premultiply(_q1.setFromUnitVectors(_w, _d));
      });
    }
    this.fresh = false;
  }

  private collide(pt: THREE.Vector3) {
    for (const s of ['L', 'R']) for (const [a, b, rad] of [['thigh', 'shin', 0.105], ['shin', 'foot', 0.075]] as const) {
      const A = this.bones[this.index.get(a + s)!].pos, C = this.bones[this.index.get(b + s)!].pos;
      const ab = _p.copy(C).sub(A);
      const t = Math.min(1, Math.max(0, _w.copy(pt).sub(A).dot(ab) / ab.lengthSq()));
      _w.copy(A).addScaledVector(ab, t);
      const R = rad * this.scale, d = _d.copy(pt).sub(_w), l = d.length();
      if (l < R) pt.copy(_w).addScaledVector(d, R / (l || 1));
    }
  }

  reset() { this.fresh = true; }

  /** Weltposition eines Knochens, z. B. für Funken an der Faust */
  at(name: string, out: THREE.Vector3) { return out.copy(this.bones[this.index.get(name)!].pos); }
}
