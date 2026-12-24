/**
 * Werkbank für Animationen: zeigt Posen als Kontaktbogen.
 * bench.html?f=varek&c=hp,hk&n=6   (f = Kämpfer, c = Animationen, n = Bilder je Reihe, v = front|side)
 */
import * as THREE from 'three';
import { CLIPS, LOOKS } from '../anim';
import { LEN, sampleClip } from '../anim/pose';
import { fighterById } from '../data/roster';
import { FighterView } from '../render/fighterView';
import { loadModel } from '../render/model';

const q = new URLSearchParams(location.search);
const id = q.get('f') ?? 'varek', n = +(q.get('n') ?? 6), cw = +(q.get('w') ?? 260), ch = +(q.get('h') ?? 250);
const clips = CLIPS[id](), names = (q.get('c') ?? Object.keys(clips).join(',')).split(',');
const cam = new THREE.PerspectiveCamera(30, cw / ch, 0.1, 50), zoom = +(q.get('z') ?? 1);
const front = q.get('v') === 'front';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(cw * n, ch * names.length); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2c33);
const key = new THREE.DirectionalLight(0xfff0dd, 3.2); key.position.set(2, 4, 4); key.castShadow = true;
key.shadow.camera.left = key.shadow.camera.bottom = -3; key.shadow.camera.right = key.shadow.camera.top = 3; key.shadow.mapSize.set(1024, 1024);
scene.add(key, new THREE.HemisphereLight(0x9ab0cc, 0x332820, 1.4));
const grid = new THREE.GridHelper(6, 24, 0x666a75, 0x3d4049); scene.add(grid);
const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.02), new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.3, depthWrite: false })); scene.add(box);

const view = new FighterView(await loadModel(id), clips, LOOKS[id]);
scene.add(view.group);
const def = fighterById(id), pose = new Float32Array(LEN), face = +(q.get('face') ?? 1);
r.autoClear = false; r.setScissorTest(true); r.clear();
names.forEach((name, row) => {
  const c = clips[name], end = c.phased ? 3 : c.loop ?? c.keys[c.keys.length - 1].t;
  const mv = def.moves.find((m) => m.id === name);
  for (let i = 0; i < n; i++) {
    const t = c.phased ? [0, 0.6, 1, 1.5, 2, 2.5, 3][Math.round((i / (n - 1)) * 6)] : (i / Math.max(1, n - (c.loop ? 0 : 1))) * end;
    sampleClip(c, t, pose);
    view.rig.reset();
    for (let k = 0; k < 12; k++) view.apply(pose, 0, 0, face, 1 / 60);
    box.visible = !!mv && c.phased === true && t >= 1 && t <= 2 && mv.box.w > 0;
    if (mv) { box.position.set(mv.box.x * face, mv.box.y, 0.35); box.scale.set(mv.box.w, mv.box.h, 1); }
    if (front) cam.position.set(4.6 / zoom, 1.3, 0.6); else cam.position.set(0.15, 1.15, 4.6 / zoom);
    cam.lookAt(0.15 * (front ? 0 : 1), zoom > 1 ? +(q.get('y') ?? 1.2) : 1.05, 0);
    const y = (names.length - 1 - row) * ch;
    r.setViewport(i * cw, y, cw, ch); r.setScissor(i * cw, y, cw, ch);
    r.clear(); r.render(scene, cam);
  }
});
(window as unknown as { done: boolean }).done = true;
