/** Misst, wie weit Faust und Fuß beim Einschlag wirklich reichen, und passt die Trefferzonen an.
 *  npx tsx tools/reach.ts          zeigt die Tabelle
 *  npx tsx tools/reach.ts --fit    schreibt neue Zonen in die Kämpferdateien */
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { CLIPS } from '../src/anim';
import { LEN, sampleClip } from '../src/anim/pose';
import { Rig } from '../src/anim/rig';

/** Treffer mit einem anderen Körperteil als dem der Taste: Zone von Hand gesetzt. */
const BY_HAND = ['brockmar lp2', 'brockmar c_hk', 'brockmar j_hk', 'quint hp', 'quint lp', 'corvin lp', 'corvin hp', 'corvin f_hp', 'corvin c_lp', 'corvin c_hp', 'corvin j_lp', 'corvin j_hp'];
const fit = process.argv.includes('--fit');
for (const id of Object.keys(CLIPS)) {
  const buf = readFileSync(new URL(`../public/models/${id}.bin`, import.meta.url));
  const m = JSON.parse(buf.subarray(8, 8 + buf.readUInt32LE(4)).toString());
  const rig = new Rig(m.joints, m.bones, m.chains, m.height), clips = CLIPS[id](), pose = new Float32Array(LEN);
  const path = new URL(`../src/data/fighters/${id}.json`, import.meta.url);
  let src = readFileSync(path, 'utf8');
  const def = JSON.parse(src);
  const local = { handL: vec(m.joints.handEndL, m.joints.wristL), handR: vec(m.joints.handEndR, m.joints.wristR), footL: vec(m.joints.toeL, m.joints.ankleL), footR: vec(m.joints.toeR, m.joints.ankleR) };
  Object.assign(local, { foreArmL: new THREE.Vector3(), foreArmR: new THREE.Vector3(), shinL: new THREE.Vector3(), shinR: new THREE.Vector3() });
  for (const mv of def.moves) {
    const c = clips[mv.anim ?? mv.id];
    if (!c?.phased || !mv.box?.w || !['normal', 'special'].includes(mv.kind)) continue;
    let best = { x: -9, y: 0, n: '' };
    for (const t of [1, 1.15, 1.3, 1.5]) {
      sampleClip(c, t, pose); rig.reset(); rig.solve(pose, 0, 0, 1, 0);
      for (const [n, v] of Object.entries(local)) {
        if (/K/.test(mv.input) !== /foot|shin/.test(n)) continue;
        const b = rig.bones[rig.index.get(n)!], p = v.clone().applyQuaternion(b.rot).add(b.pos);
        if (p.x > best.x && p.y > mv.box.y - mv.box.h / 2 - 0.35 && !(n.startsWith('foot') && p.y < 0.05 && mv.area !== 'legs')) best = { x: p.x, y: p.y, n };
      }
    }
    const L = mv.box.x - mv.box.w / 2, R = mv.box.x + mv.box.w / 2;
    console.log(id, mv.id.padEnd(14), best.n, `Spitze ${best.x.toFixed(2)}/${best.y.toFixed(2)}`, `Zone x ${L.toFixed(2)}..${R.toFixed(2)} y ${(mv.box.y - mv.box.h / 2).toFixed(2)}..${(mv.box.y + mv.box.h / 2).toFixed(2)}`, `über ${(R - best.x).toFixed(2)}`, `Vorlage ${mv.lean ?? 0}`);
    // Vorlage: wie weit Kopf und Brust beim Treffer vor dem Stand liegen
    sampleClip(c, 1.2, pose); rig.reset(); rig.solve(pose, 0, 0, 1, 0);
    const mid = (rig.bones[rig.index.get('chest')!].pos.x + rig.bones[rig.index.get('head')!].pos.x) / 2;
    const lean = Math.max(0, Math.min(0.5, +(mid - 0.04).toFixed(2)));
    if (fit) {
      const at = src.indexOf(`"id": "${mv.id}"`), bi = src.indexOf('"box":', at), old = /"lean": [\d.]+, /.exec(src.slice(at, bi));
      if (old) src = src.slice(0, at) + src.slice(at, bi).replace(old[0], '') + src.slice(bi);
      const b2 = src.indexOf('"box":', at); src = src.slice(0, b2) + `"lean": ${lean}, ` + src.slice(b2);
    }
    if (fit && mv.kind === 'normal' && !BY_HAND.includes(`${id} ${mv.id}`)) {
      const right = best.x + (/foreArm|shin/.test(best.n) ? 0.16 : 0.1), w = +(right - L).toFixed(2), x = +(L + w / 2).toFixed(2);
      let y = mv.box.y; const h = mv.box.h;
      if (best.y > y + h / 2 - 0.05) y = best.y + 0.05 - h / 2; if (best.y < y - h / 2 + 0.05) y = best.y - 0.05 + h / 2;
      y = +y.toFixed(2);
      const at = src.indexOf(`"id": "${mv.id}"`), bi = src.indexOf('"box":', at), be = src.indexOf('}', bi) + 1;
      src = src.slice(0, bi) + `"box": { "x": ${x}, "y": ${y}, "w": ${w}, "h": ${h} }` + src.slice(be);
    }
  }
  if (fit) { JSON.parse(src); writeFileSync(path, src); }
}
function vec(a: number[], b: number[]) { return new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
