import * as THREE from 'three';
import { CLIPS, LOOKS } from '../anim';
import { I } from '../anim/pose';
import type { Sound } from '../core/audio';
import { fighterById } from '../data/roster';
import type { Fighter } from '../sim/fighter';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';
import { Arena } from './arena';
import { FightCamera } from './camera';
import { Effects, PALETTES } from './effects';
import { FighterView } from './fighterView';
import { loadModel } from './model';
import { Post } from './post';

interface Snap { x: number; y: number; t: number; serial: number }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TIPS = ['handL', 'handR', 'footL', 'footR'] as const;
/** Grafikstufen: 2 hoch, 1 mittel, 0 niedrig (Handy) */
export type Level = 0 | 1 | 2;

/** Zeigt einen Kampf: Kulisse, Kämpfer, Licht, Kamera, Effekte und Klang zu den Ereignissen des Kampfkerns */
export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new FightCamera();
  views: (FighterView | null)[] = [null, null]; fx!: Effects; arena!: Arena; private post!: Post; level: Level = 2; scale = 1;
  private key!: THREE.SpotLight; private rimR!: THREE.DirectionalLight; private rimL!: THREE.DirectionalLight; private hemi!: THREE.HemisphereLight;
  private prev: Snap[] = []; private cur: Snap[] = []; private flash = [0, 0]; private flashCol = [new THREE.Color(), new THREE.Color()];
  private tips: { p: THREE.Vector3; o: THREE.Vector3; v: number }[][] = [[], []]; private limb = [-1, -1]; private limbSerial = [-1, -1];
  private blobs: THREE.Mesh[] = []; private emit: number[] = []; private aberr = 0; private dark = 0; private white = 0; private time = 0; private finT = -1;
  private readonly debug = new THREE.Group(); showBoxes = false; private pool: THREE.Mesh[] = [];
  ids: [string, string] = ['', '']; w = 1; h = 1;

  constructor(canvas: HTMLCanvasElement, readonly sound: Sound) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.info.autoReset = false;
  }

  async init(level: Level) {
    this.level = level; const s = this.scene; s.clear();
    this.arena = await Arena.load(level); const d = this.arena.def;
    s.background = new THREE.Color(d.fog); s.fog = new THREE.FogExp2(d.fog, d.fogDensity); s.add(this.arena.group);
    this.key = new THREE.SpotLight(d.key.color, d.key.intensity, 0, 0.62, 0.85, 1.6); this.key.castShadow = true; const sz = [512, 1024, 2048][level]; this.key.shadow.mapSize.set(sz, sz); this.key.shadow.camera.near = 2; this.key.shadow.camera.far = 18; this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.02; this.key.shadow.radius = 3;
    this.rimR = new THREE.DirectionalLight(d.rimR.color, d.rimR.intensity); this.rimL = new THREE.DirectionalLight(d.rimL.color, d.rimL.intensity); this.hemi = new THREE.HemisphereLight(d.sky, d.ground, d.hemi);
    s.add(this.key, this.key.target, this.rimR, this.rimR.target, this.rimL, this.rimL.target, this.hemi, this.debug);
    s.environment = this.env(); s.environmentIntensity = 0.55;
    this.blobs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0.6 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.0,0.0,0.0, uA * smoothstep(1.0, 0.0, d)); }' })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1; s.add(m); return m; });
    this.post?.dispose(); this.post = new Post(this.renderer, s, this.camera.cam, [0, 2, 4][level], [0.35, 0.5, 0.5][level]);
    this.renderer.shadowMap.needsUpdate = true;
    this.arena.update(0, 0.001);
    const ids = this.ids; this.ids = ['', '']; if (ids[0]) await this.setFighters(ids[0], ids[1]);
  }

  /** Umgebungslicht aus einer kleinen gemalten Szene: Ofenglut unten, kaltes Fensterlicht oben */
  private env() {
    const s = new THREE.Scene(), add = (c: THREE.Color, x: number, y: number, z: number, w: number, h: number, d: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); s.add(m); };
    s.background = new THREE.Color(0.018, 0.016, 0.022);
    add(new THREE.Color(9, 2.6, 0.5), 0, 0, -9, 5, 3, 0.5); add(new THREE.Color(7, 2.2, 0.5), 8, -1, -3, 0.5, 4, 2); add(new THREE.Color(1.2, 1.9, 4), -8, 5, -5, 0.5, 6, 3); add(new THREE.Color(1.2, 1.9, 4), 5, 6, -8, 3, 5, 0.5); add(new THREE.Color(3.2, 2.7, 2.2), -3, 8, 6, 4, 0.5, 3); add(new THREE.Color(0.5, 0.2, 0.06), 0, -6, 0, 20, 0.5, 20);
    const g = new THREE.PMREMGenerator(this.renderer), t = g.fromScene(s, 0.03).texture; g.dispose(); return t;
  }

  async setFighters(a: string, b: string) {
    const ids = [a, b];
    for (let i = 0; i < 2; i++) {
      if (this.ids[i] === ids[i] && this.views[i]) continue;
      const m = await loadModel(ids[i]); const old = this.views[i]; if (old) { this.scene.remove(old.group); old.dispose(); }
      const v = new FighterView(m, CLIPS[ids[i]](), LOOKS[ids[i]], this.level === 0); this.views[i] = v; this.scene.add(v.group); this.ids[i] = ids[i];
    }
    if (this.fx) this.scene.remove(this.fx.group);
    this.fx = new Effects(this.level, [fighterById(a).color, fighterById(b).color]); this.scene.add(this.fx.group);
    this.reset();
  }

  /** Vor jedem neuen Kampf */
  reset() {
    this.prev = []; this.cur = []; this.finT = -1; this.dark = this.white = this.aberr = 0; this.flash = [0, 0]; this.camera.shot = null; this.fx?.clear(); this.tips = [[], []];
    for (const v of this.views) { if (!v) continue; v.anim.reset(); v.rig.reset(); v.group.visible = true; Object.assign(v.u.uCast, { value: -1 }); v.u.uDissolve.value = 0; v.u.uCastHeat.value = 0; }
  }

  resize(w: number, h: number) { this.w = w; this.h = h; const pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.level]) * this.scale; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.post.resize(w, h, pr); }

  /** Nach jedem Tick: Zustand merken, Ereignisse in Bild und Ton übersetzen */
  sync(m: Match) {
    this.prev = this.cur.length ? this.cur : m.f.map(snap); this.cur = m.f.map(snap);
    for (const e of m.events) this.event(m, e);
    m.events.length = 0;
  }
  private pan(x: number) { return (x - this.camera.center) / 4; }

  private event(m: Match, e: SimEvent) {
    const s = this.sound, c = this.camera, fx = this.fx;
    switch (e.type) {
      case 'hit': {
        const d = m.f[e.who], dir = -d.facing;
        fx.hit(e.x, e.y, dir, e.power, e.fx); s.hit(e.power, e.fx === 'slam' ? '' : e.fx, this.pan(e.x));
        c.shake([0, 0.2, 0.42, 0.72][e.power], dir * e.power, e.power > 2 ? 1 : 0); if (e.power > 1) c.zoomPunch(0.28 + e.power * 0.16);
        this.flash[e.who] = 0.5 + e.power * 0.17; this.flashCol[e.who].copy((PALETTES[e.fx] ?? PALETTES['']).mid).multiplyScalar(e.fx === 'volt' ? 0.07 : 0.11); this.aberr = Math.max(this.aberr, e.power * 0.4 - 0.2);
        if (e.power === 3 && d.grounded) fx.slam(e.x, 1); break;
      }
      case 'block': fx.block(e.x, e.y, -m.f[e.who].facing, e.power, e.fx); s.block(e.power, this.pan(e.x)); c.shake(0.08 + e.power * 0.05); break;
      case 'armor': fx.block(e.x, e.y, -m.f[e.who].facing, 2, ''); s.block(3, this.pan(e.x)); c.shake(0.3); break;
      case 'counter': fx.burst(e.x, e.y, 'block', 30, 5); s.block(3, 0); s.gong(); c.shake(0.4); c.zoomPunch(0.6); break;
      case 'whiff': s.whoosh(e.power, this.pan(m.f[e.who].x), e.fx); break;
      case 'special': s.special(m.f[e.who].move?.fx ?? '', this.pan(m.f[e.who].x)); break;
      case 'super': s.super(m.f[e.who].move?.fx ?? '', this.pan(m.f[e.who].x)); this.aberr = 1; break;
      case 'finisher': s.boom(0.7); this.finT = 0; break;
      case 'projectileEnd': fx.hit(e.x, e.y, 0.1, e.hit ? 2 : 1, 'ember'); break;
      case 'throw': s.throwGrab(this.pan(m.f[e.who].x)); break;
      case 'throwBreak': fx.block(e.x, e.y, 1, 3, ''); s.block(3, 0); c.shake(0.3); break;
      case 'jump': s.jump(this.pan(m.f[e.who].x)); fx.dust(m.f[e.who].x, 1); break;
      case 'land': s.step(this.pan(m.f[e.who].x), 0.28); fx.dust(m.f[e.who].x, 1); break;
      case 'dash': s.jump(this.pan(m.f[e.who].x)); fx.dust(m.f[e.who].x, 1, -m.f[e.who].vx * 0.2); break;
      case 'slam': fx.slam(e.x, e.power); s.slam(e.power, this.pan(e.x)); c.shake(0.16 + e.power * 0.12, 0, -e.power); break;
      case 'ko': s.boom(); this.aberr = 1.6; this.white = 0.12; c.shake(0.8); break;
      case 'finishHim': s.boom(0.8); this.aberr = 1.6; this.white = 0.15; break;
      case 'round': case 'fight': s.gong(); break;
    }
  }

  /** Zeichnet ein Bild. `a` = Anteil bis zum nächsten Tick, `dt` = echte Sekunden. */
  render(m: Match, a: number, dt: number, paused = false) {
    if (!this.views[0] || !this.views[1]) return;
    const gdt = paused ? 0 : dt * m.timeScale; this.time += gdt; const t = this.time;
    if (!this.cur.length) { this.prev = this.cur = m.f.map(snap); }
    const xs: number[] = [], ys: number[] = []; this.spread(m, dt);
    m.f.forEach((f, i) => {
      const p = this.prev[i], q = this.cur[i], jump = Math.abs(q.x - p.x) > 0.8;
      let x = jump ? q.x : p.x + (q.x - p.x) * a; const y = jump ? q.y : p.y + (q.y - p.y) * a;
      let at = q.serial === p.serial ? p.t + (q.t - p.t) * a : Math.max(0, q.t - 1 + a);
      if (f.state === 'attack' && f.move?.kind === 'super') { const lead = f.move.startup * 0.72; at = m.freeze > 0 && m.freezeOwner === i ? lead * (1 - m.freeze / 34) : Math.max(at, lead); }
      if (f.stop > 0 && (f.stunned || f.state === 'held' || f.state === 'blockstun') && !paused) x += Math.sin(t * 95 + i) * 0.022 * Math.min(1, f.stop / 6);
      x -= f.facing * this.apart[i];
      const v = this.views[i]!; v.update(f, x, y, at, gdt, this.stopAt[i]); xs.push(x); ys.push(y);
      this.body(m, f, v, i, gdt, t);
    });
    if (!paused) this.scenes(m, gdt, t);
    this.lights(m, gdt);
    if (gdt > 0) {
      this.arena.update(t, gdt);
      this.arena.emitters.forEach((e, i) => { this.emit[i] = (this.emit[i] ?? 0) + gdt * e.rate * (this.level + 1) / 3; while (this.emit[i] > 1) { this.emit[i]--; if (e.kind === 'splash') this.fx.splash(e.pos.x, e.pos.y, e.pos.z); else this.fx.ember(e.pos.x, e.pos.y, e.pos.z, 1, 'ember', 0.22, 1.6); } });
      this.fx.balls3(m.projectiles.filter((p) => !p.dead).map((p) => ({ x: p.x + p.vx * (a - 1) / 60, y: p.y, vx: p.vx, w: p.def.w })), t);
    }
    this.fx.update(gdt, this.camera.cam, t, paused ? 0 : dt * Math.max(0.6, m.timeScale));
    this.camera.update(paused ? 0 : m.timeScale < 1 ? dt * 0.6 : dt, xs[0], ys[0], xs[1], ys[1], this.w / this.h, performance.now() / 1000);
    this.boxes(m);
    // Blende, Farbsaum, Balken
    const u = this.post.u; this.aberr *= Math.exp(-dt * 6); this.white *= Math.exp(-dt * 7);
    const cine = m.phase === 'finisher' || m.phase === 'intro' ? 1 : 0; const sup = m.freeze > 0 || m.f.some((f) => f.state === 'script' && f.move?.kind === 'script');
    const dk = m.phase === 'finisher' ? 0.55 : sup ? 0.7 : m.phase === 'finish' ? 0.35 : 0; this.dark += (dk - this.dark) * Math.min(1, dt * 9);
    u.uTime.value = t; u.uAberration.value = this.aberr; u.uBars.value += (cine - u.uBars.value) * Math.min(1, dt * 5); u.uDesat.value = this.dark * 0.3; u.uExposure.value = 1.12 - this.dark * 0.16; u.uVignette.value = 1 + this.dark * 0.5; u.uFlash.value.setScalar(this.white);
    this.renderer.info.reset(); this.post.render(dt);
  }

  /** Nah am Gegner den Ausfallschritt kürzen, damit die Körper nicht ineinander stecken. Nur Optik, der Kampfkern bleibt unberührt. */
  private readonly apart = [0, 0]; private readonly stopAt = [Infinity, Infinity];
  private spread(m: Match, dt: number) {
    const [A, B2] = m.f, ok = Math.abs(A.y - B2.y) < 0.5 && m.f.every((f) => !['held', 'script', 'down', 'ko', 'getup'].includes(f.state) && f.move?.kind !== 'throw') && this.tips[0].length > 0;
    const gap = Math.abs(A.x - B2.x), fw = m.f.map((f, i) => { const v = this.views[i]!; v.rig.at('hips', _a); v.rig.at('chest', _b); return ((_a.x + _b.x) / 2 - v.x) * f.facing; });
    const over = ok ? Math.max(0, 0.56 - (gap - fw[0] - fw[1])) : 0, lead = [Math.max(0, fw[0]) + 0.02, Math.max(0, fw[1]) + 0.02], sum = lead[0] + lead[1];
    for (let i = 0; i < 2; i++) this.apart[i] += (Math.min(0.5, over * lead[i] / sum) - this.apart[i]) * Math.min(1, dt * 30);
    for (let i = 0; i < 2; i++) this.stopAt[i] = ok ? Math.max(0.42, gap + this.apart[0] + this.apart[1] - Math.max(0, fw[1 - i]) + 0.07) : Infinity;
  }

  /** Leuchten, Spuren und Funken an einem Kämpfer */
  private body(m: Match, f: Fighter, v: FighterView, i: number, dt: number, t: number) {
    const u = v.u, col = f.def.moves.find((q) => q.kind === 'super')?.fx ?? 'ember', pal = PALETTES[col];
    u.uTime.value = t; this.flash[i] *= Math.exp(-dt * 17); u.uFlash.value.copy(this.flashCol[i]).multiplyScalar(this.flash[i]);
    const act = f.state === 'attack' && !!f.move?.fx, sup = (f.state === 'attack' && f.move?.kind === 'super') || (f.state === 'script' && f.move?.kind === 'script');
    const full = f.meter >= 100, want = sup ? 2.6 : act ? 1.6 : full ? 0.95 + Math.sin(t * 6) * 0.3 : f.state === 'ko' ? 0.15 : 0.42 + Math.sin(t * 2 + i) * 0.08; u.uGlow.value += (want - u.uGlow.value) * Math.min(1, dt * 10 + (dt ? 0.02 : 0));
    const k = sup ? 2.2 : 1; u.uRim.value.setRGB(1.0, 0.36, 0.1).multiplyScalar(0.75 * k); u.uRim2.value.setRGB(0.2, 0.42, 1).multiplyScalar(0.6 * k);
    // Spitzen von Händen und Füßen verfolgen
    const T = this.tips[i]; if (!T.length) for (const n of TIPS) { const p = v.rig.at(n, V()); T.push({ p, o: p.clone(), v: 0 }); }
    TIPS.forEach((n, k2) => { const q = T[k2]; q.o.copy(q.p); v.rig.at(n, q.p); q.v = dt > 0 ? q.p.distanceTo(q.o) / dt : 0; });
    const mv = f.move, on = !!mv && ((f.state === 'attack' && f.t >= mv.startup * 0.45 && f.t <= mv.startup + mv.active + 2 && mv.kind !== 'throw') || (f.state === 'script' && mv.kind === 'script'));
    if (on && (this.limbSerial[i] !== f.serial || f.state === 'script')) { let b = 0; T.forEach((q, k2) => { if (q.v > T[b].v) b = k2; }); if (T[b].v > 4) { this.limb[i] = b; this.limbSerial[i] = f.serial; } }
    const l = this.limb[i], tr = this.fx.trails[i];
    if (l >= 0) { const inner = v.rig.at(l < 2 ? (l ? 'foreArmR' : 'foreArmL') : l === 2 ? 'shinL' : 'shinR', _a).lerp(T[l].p, 0.55), tip = _b.copy(T[l].p).addScaledVector(_c.copy(T[l].p).sub(inner), 0.55); tr.update(inner, tip, on && this.limbSerial[i] === f.serial ? (mv!.fx ? 1.5 : mv!.power > 1 ? 0.8 : 0.4) : 0, dt); }
    if (dt <= 0) return;
    if (act || sup) {
      const h = l >= 0 ? T[l].p : T[1].p;
      if (col === 'ember') { this.fx.ember(h.x, h.y, h.z, sup ? 3 : 2, 'ember', 0.1, 1.8); if (sup) { v.rig.at('chest', _a); this.fx.ember(_a.x, _a.y, _a.z + 0.15, 2, 'ember', 0.25, 2.4); } }
      else if (Math.random() < 0.55) { v.rig.at(['chest', 'handL', 'handR', 'footL', 'footR', 'head'][Math.floor(Math.random() * 6)], _a); this.fx.bolt(h.clone(), _a.clone().add(V((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0.15)), 0.1, 0.016, 0.14, pal.mid); this.fx.ember(h.x, h.y, h.z, 1, 'volt', 0.1, 1); }
    } else if (full && Math.random() < dt * 14) { v.rig.at('chest', _a); this.fx.ember(_a.x, _a.y - 0.2, _a.z, 1, col, 0.35, 1.8); }
    if ((f.state === 'walkF' || f.state === 'walkB') && f.t % (f.def.id === 'varek' ? 13 : 12) === 1) this.sound.step(this.pan(f.x), 0.07);
    const b = this.blobs[i]; v.rig.at('hips', _a); b.position.x = _a.x; b.position.z = _a.z; const hh = Math.max(0, _a.y - 0.3); b.scale.set(1.5 + hh * 0.3, 0.85 + hh * 0.2, 1); (b.material as THREE.ShaderMaterial).uniforms.uA.value = v.group.visible ? Math.max(0.12, 0.72 - f.y * 0.28) : 0; void m; void I;
  }

  private lights(m: Match, dt: number) {
    const d = this.arena.def, x = this.camera.center, f = 1 - this.dark * 0.45; this.key.position.set(x - 2.6, 7.2, 5.4); this.key.target.position.set(x + 0.2, 0.7, 0); this.key.intensity = d.key.intensity * f;
    this.rimR.position.set(x + 5, 4.6, -5.4); this.rimR.target.position.set(x, 1, 0); this.rimL.position.set(x - 5, 5.6, -4.6); this.rimL.target.position.set(x, 1, 0); this.rimR.intensity = d.rimR.intensity * (1 + this.dark * 0.35); this.rimL.intensity = d.rimL.intensity * (1 + this.dark * 0.35); this.hemi.intensity = d.hemi * f;
    this.scene.environmentIntensity = 0.55 * f; void m; void dt;
  }

  // ------------------------------------------------------------------ Szenen: Einmarsch, Super, K.o., Finisher
  private scenes(m: Match, dt: number, t: number) {
    const c = this.camera, [a, b] = m.f, win = m.winner >= 0 ? m.f[m.winner as 0 | 1] : null;
    if (m.phase === 'intro') {
      const f = m.phaseT < 76 ? a : b, k = (m.phaseT % 76) / 76, s = f === a ? 1 : -1, id = f.def.id === 'ilva' ? 0.95 : 1; const shot = { x: f.x + s * 0.12, y: 1.18 * id + k * 0.12, dist: 3.5 - k * 0.45, yaw: s * (26 - k * 12), pitch: -4 + k * 3, roll: s * -2, speed: 0.4 };
      if (m.phaseT <= 1 || m.phaseT === 76) c.cut(shot); c.shot = shot; return;
    }
    if (m.freeze > 0) { const f = m.f[m.freezeOwner]; c.shot = { x: f.x + f.facing * 0.28, y: 1.12, dist: 3.1, yaw: -f.facing * 20, pitch: -5, roll: f.facing * 4, speed: 0.09 }; return; }
    const sc = m.f.find((f) => f.state === 'script' && f.move?.kind === 'script');
    if (sc) { const o = m.other(sc); c.shot = { x: (sc.x + o.x) / 2, y: 1.15 + o.y * 0.55, dist: 4.1 + o.y * 0.95, yaw: sc.facing * (8 + Math.sin(sc.t * 0.05) * 10), pitch: 1, roll: sc.facing * -2, speed: 0.16 }; if (sc.t >= 82 && sc.t < 84) this.white = 0.14; return; }
    if (m.phase === 'ko' && win) {
      if (m.phaseT < 46) { const o = m.other(win); c.shot = { x: (win.x + o.x) / 2, y: 1.05 + o.y * 0.4, dist: 4, yaw: win.facing * 9, roll: win.facing * 3.5, speed: 0.18 }; }
      else if (m.phaseT > 95 && m.matchOver) c.shot = this.victory(win, m.phaseT - 95); else c.shot = null; return;
    }
    if (m.phase === 'end' && win) { c.shot = this.victory(win, m.phaseT + 135); this.finishEnd(m, win); return; }
    if (m.phase === 'finish') { const o = m.other(win!); c.shot = m.phaseT < 26 ? { x: o.x, y: 1.2, dist: 3.6, yaw: win!.facing * 10, roll: 2, speed: 0.12 } : null; return; }
    if (m.phase === 'finisher' && win) { this.finisher(m, win, dt, t); return; }
    c.shot = null;
  }
  private victory(w: Fighter, t: number) { return { x: w.x + w.facing * 0.1, y: 1.14, dist: 3.3, yaw: w.facing * (6 + Math.min(t, 400) * 0.03), pitch: -4, roll: 0, speed: 0.55 }; }
  /** Nach dem Finisher bleibt das Opfer verschwunden */
  private finishEnd(m: Match, w: Fighter) { if (m.finisherDone) { const v = this.views[1 - w.id]!; v.group.visible = false; if (!this.fx.shards.active) v.u.uDissolve.value = 1; } }

  private once(from: number, to: number, at: number) { return from < at && to >= at; }
  private finisher(m: Match, w: Fighter, dt: number, t: number) {
    const T = w.t, last = this.finT, o = m.other(w), v = this.views[o.id]!, me = this.views[w.id]!, s = this.sound, c = this.camera, fx = this.fx, d = w.facing; this.finT = T; const hit = (k: number) => this.once(last, T, k);
    const mid = (w.x + o.x) / 2;
    if (w.def.id === 'varek') {
      const shots: [number, Parameters<FightCamera['cut']>[0]][] = [
        [0, { x: w.x + d * 0.2, y: 1.2, dist: 3.4, yaw: d * 28, pitch: -6, roll: d * 2, speed: 0.6 }], [84, { x: w.x + d * 0.05, y: 1.38, dist: 2.2, yaw: d * 14, pitch: -10, roll: -d * 3, speed: 0.7 }],
        [132, { x: mid, y: 1.15, dist: 6.2, yaw: d * 16, pitch: 5, speed: 0.4 }], [164, { x: o.x - d * 0.1, y: 1.3, dist: 4.4, yaw: -d * 16, pitch: -5, roll: d * 3, speed: 0.6 }],
        [252, { x: mid + d * 0.2, y: 1.12, dist: 4.7, yaw: d * 12, pitch: 1, speed: 0.5 }], [344, { x: o.x - d * 0.42, y: 1.36, dist: 2.9, yaw: d * 16, pitch: -2, speed: 0.6 }], [379, { x: o.x, y: 1.05, dist: 5.2, yaw: d * 8, pitch: -3, speed: 0.22 }], [430, { x: w.x, y: 1.16, dist: 3.3, yaw: d * 18, pitch: -4, speed: 0.8 }]];
      const i = shots.findLastIndex(([k]) => T >= k); const next = shots[i + 1]?.[0] ?? 480, k = (T - shots[i][0]) / (next - shots[i][0]); const sh = { ...shots[i][1], dist: shots[i][1].dist * (1 - k * 0.09) }; if (hit(shots[i][0]) && i !== 6) c.cut(sh); c.shot = sh;
      if (T > 30 && T < 150) { for (const h of ['handL', 'handR']) { me.rig.at(h, _a); fx.ember(_a.x, _a.y, _a.z, T > 70 ? 3 : 1, 'ember', 0.09, 2); } me.u.uGlow.value = 1 + Math.min(1, (T - 30) / 90) * 4; }
      if (hit(32)) s.super('ember', 0); if (hit(135)) s.whoosh(3, 0, 'ember');
      if (hit(150)) { me.rig.at('handR', _a); fx.hit(_a.x, 0.15, d, 3, 'ember'); fx.slam(_a.x, 3, 'ember'); s.slam(3, 0); s.boom(0.6); c.shake(0.9); this.aberr = 1.2; }
      const p = Math.min(1, Math.max(0, (T - 151) / 16)); fx.setCrack(w.x + d * 0.5, o.x + d * 0.2, p, T < 235 ? 1 : Math.max(0, 1 - (T - 235) / 70), t);
      if (hit(166)) { s.molten(1.5); fx.burst(o.x, 0.2, 'ember', 90, 7); c.shake(1); this.white = 0.25; }
      const up = Math.min(1, Math.max(0, (T - 164) / 9)), dn = Math.max(0, 1 - Math.max(0, T - 226) / 20); fx.setPillar(o.x, 3.6 * up * dn, (0.82 + Math.sin(t * 13) * 0.05) * (0.5 + 0.5 * dn), t, dn);
      if (T >= 166 && T < 246) { for (let q = 0; q < 4; q++) fx.splash(o.x + (Math.random() - 0.5) * 1.1, Math.random() * 2.6 * dn, 0.3); fx.flashLight(o.x, 1.2, 1.6, PALETTES.ember.mid, 20 * dn, 0.1); c.shake(0.035); }
      v.u.uCast.value = T < 168 ? -1 : (T - 168) / 50 * 2.5; v.u.uEdge.value.setRGB(6, 1.6, 0.2); v.u.uCastHeat.value = T < 226 ? 1 : Math.max(0.0, 1 - (T - 226) / 120); if (T > 226) v.u.uCast.value = 2.5 + Math.max(0, T - 226) * 0.02;
      if (T > 246 && T < 376 && Math.random() < 0.3) { v.rig.at(['head', 'handL', 'chest', 'handR', 'spine'][Math.floor(Math.random() * 5)], _a); fx.ember(_a.x, _a.y, _a.z, 1, 'ember', 0.12, 1); }
      for (const k2 of [272, 286, 300, 314, 330]) if (hit(k2)) s.step(0, 0.3);
      if (hit(377)) { const pts: THREE.Vector3[] = []; const n = v.rig.bones.length; for (let q = 0; q < 220; q++) { const e = v.rig.bones[q % Math.min(n, 21)].pos; pts.push(e.clone().add(V((Math.random() - 0.5) * 0.24, (Math.random() - 0.4) * 0.3, (Math.random() - 0.5) * 0.24))); } fx.shards.burst(pts, V(o.x, 1, 0), d); v.group.visible = false; s.shatter(); c.shake(0.7); c.zoomPunch(0.8); fx.burst(o.x, 1.2, 'ember', 70, 5); fx.dust(o.x, 4); this.aberr = 1.4; }
      if (T > 377) v.group.visible = false;
    } else {
      const shots: [number, Parameters<FightCamera['cut']>[0]][] = [
        [0, { x: w.x + d * 0.2, y: 1.15, dist: 3.5, yaw: d * 30, pitch: -4, roll: d * 2, speed: 0.6 }], [58, { x: mid + d * 0.3, y: 1.2, dist: 4.6, yaw: -d * 26, pitch: 4, speed: 0.6 }], [112, { x: o.x, y: 1.25, dist: 3.4, yaw: -d * 8, pitch: -7, roll: -d * 3, speed: 0.6 }],
        [160, { x: mid, y: 1.5, dist: 5.8, yaw: d * 10, pitch: -3, speed: 0.4 }], [250, { x: w.x, y: 1.3, dist: 2.5, yaw: d * 34, pitch: -3, speed: 0.6 }], [299, { x: mid + d * 0.2, y: 1.5, dist: 5.4, yaw: d * 4, pitch: -4, speed: 0.25 }], [400, { x: w.x, y: 1.14, dist: 3.2, yaw: d * 16, pitch: -4, speed: 0.7 }]];
      const i = shots.findLastIndex(([k]) => T >= k); const next = shots[i + 1]?.[0] ?? 470, k = (T - shots[i][0]) / (next - shots[i][0]); const sh = { ...shots[i][1], dist: shots[i][1].dist * (1 - k * 0.1) }; if (hit(shots[i][0])) c.cut(sh); c.shot = sh;
      if (hit(12)) s.super('volt', 0); me.u.uGlow.value = 1 + Math.min(1, T / 60) * 2.5;
      const oy = o.y;
      // Drähte spannen sich rund um das Opfer und verschwinden mit dem Schnippen
      for (let q = 0; q < 12; q++) { const at = 44 + q * 9; if (hit(at)) { s.wire(q); const an = q * 2.4, r = 0.75, y0 = 0.05 + (q % 4) * 0.5; fx.bolt(V(o.x + Math.cos(an) * r, y0, Math.sin(an) * r), V(o.x - Math.cos(an + 0.5) * r, y0 + 0.9 + (q % 3) * 0.35, -Math.sin(an + 0.5) * r), (300 - at) / 60, 0.016, 0.02, PALETTES.volt.mid, true); me.rig.at(q % 2 ? 'handR' : 'handL', _a); fx.bolt(_a.clone(), V(o.x + Math.cos(an) * r, y0, Math.sin(an) * r), 0.22, 0.02, 0.2); fx.ember(o.x + Math.cos(an) * r, y0, Math.sin(an) * r, 6, 'volt', 0.06, 1); } }
      if (hit(168)) { s.boom(0.5); s.special('volt', 0); c.shake(0.6); fx.hit(o.x, 1.2, d, 3, 'volt'); }
      if (T > 170 && T < 300) { if (Math.random() < 0.5) { const an = Math.random() * 6.3; v.rig.at(['chest', 'handL', 'handR', 'footL', 'footR', 'head'][Math.floor(Math.random() * 6)], _a); fx.bolt(_a.clone(), V(o.x + Math.cos(an) * 0.8, oy + Math.random() * 1.9, Math.sin(an) * 0.7), 0.1, 0.014, 0.12); } fx.flashLight(o.x, 1.3 + oy, 1, PALETTES.volt.mid, 16 + Math.random() * 14, 0.1); v.u.uFlash.value.setRGB(0.01, 0.05, 0.09).multiplyScalar(1 + Math.random() * 2); }
      if (hit(300)) { s.snap(); } if (hit(306)) { s.dissolve(); this.white = 0.5; this.aberr = 2; c.shake(1); fx.burst(o.x, 1.2 + oy, 'volt', 160, 6); fx.slam(o.x, 3, 'volt'); }
      if (T >= 306) { v.u.uEdge.value.setRGB(1.2, 5, 7); v.u.uDissolve.value = Math.min(1, (T - 306) / 78); if (T < 384) fx.ember(o.x, 1.1 + oy, 0, 5, 'volt', 0.42, 2.6); if (T > 384) v.group.visible = false; }
    }
    void dt;
  }

  // ------------------------------------------------------------------ Hitboxen anzeigen
  private boxes(m: Match) {
    this.debug.visible = this.showBoxes; if (!this.showBoxes) return; let n = 0;
    const put = (b: { x: number; y: number; w: number; h: number }, c: number, o: number) => { let q = this.pool[n]; if (!q) { q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false })); q.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({ depthTest: false, transparent: true }))); q.renderOrder = 20; q.children[0].renderOrder = 21; this.pool.push(q); this.debug.add(q); } n++; q.visible = true; q.position.set(b.x, b.y, 0); q.scale.set(b.w, b.h, 1); const mt = q.material as THREE.MeshBasicMaterial; mt.color.set(c); mt.opacity = o; ((q.children[0] as THREE.LineSegments).material as THREE.LineBasicMaterial).color.set(c); };
    for (const f of m.f) { put(f.pushbox(), 0xe8d24a, 0.05); for (const h of f.hurtboxes()) put(h, f.invuln > 0 ? 0x9a9a9a : 0x35d07a, 0.2); for (const h of f.activeHits()) put(h.box, 0xff2a1a, 0.45); }
    for (const p of m.projectiles) put({ x: p.x, y: p.y, w: p.def.w, h: p.def.h }, 0xff2a1a, 0.4);
    for (let i = n; i < this.pool.length; i++) this.pool[i].visible = false;
  }
}
const _a = V(), _b = V(), _c = V();
const snap = (f: Fighter): Snap => ({ x: f.x, y: f.y, t: f.t, serial: f.serial });
