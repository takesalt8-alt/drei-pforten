import * as THREE from 'three';
import { CLIPS, LOOKS } from '../anim';
import { I } from '../anim/pose';
import type { Sound } from '../core/audio';
import { fighterById } from '../data/roster';
import type { Fighter } from '../sim/fighter';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';
import type { Arena } from './arena';
import { loadArena } from './arenas';
import { FightCamera } from './camera';
import { cardPlay } from './cardplay';
import { Effects, PALETTES, shotFx } from './effects';
import { FINISHERS } from './finishers';
import { FighterView } from './fighterView';
import { loadModel } from './model';
import { Post } from './post';

interface Snap { x: number; y: number; t: number; serial: number }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TIPS = ['handL', 'handR', 'footL', 'footR'] as const;
/** Grafikstufen: 2 hoch, 1 mittel, 0 niedrig (Handy) */
export type Level = 0 | 1 | 2;

/** Zeigt einen Kampf: Kulisse, Kämpfer, Licht, Kamera, Effekte und Klang zu den Ereignissen des Kampfkerns */
/** Sparstufen im laufenden Betrieb: innere Auflösung, Kantenglättung */
export const ECO: [number, number][] = [[1, 4], [0.88, 4], [0.8, 2], [0.7, 2], [0.6, 2]];

export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new FightCamera();
  views: (FighterView | null)[] = [null, null]; fx!: Effects; arena!: Arena; private post!: Post; level: Level = 2; eco = 0; inner = 1;
  private key!: THREE.SpotLight; private rimR!: THREE.DirectionalLight; private rimL!: THREE.DirectionalLight; private hemi!: THREE.HemisphereLight;
  private prev: Snap[] = []; private cur: Snap[] = []; private flash = [0, 0]; private flashCol = [new THREE.Color(), new THREE.Color()];
  private tips: { p: THREE.Vector3; o: THREE.Vector3; v: number }[][] = [[], []]; private limb = [-1, -1]; private limbSerial = [-1, -1];
  private blobs: THREE.Mesh[] = []; private emit: number[] = []; private aberr = 0; private dark = 0; private white = 0; private time = 0; private finT = -1;
  private readonly debug = new THREE.Group(); showBoxes = false; private pool: THREE.Mesh[] = [];
  ids: [string, string] = ['', '']; arenaId = ''; w = 1; h = 1;

  constructor(canvas: HTMLCanvasElement, readonly sound: Sound) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.info.autoReset = false;
  }

  async init(level: Level, arena = this.arenaId) {
    const next = await loadArena(arena, level); this.level = level; this.arenaId = arena; const s = this.scene; s.clear(); this.arena?.dispose();
    this.arena = next; const d = this.arena.def;
    s.background = new THREE.Color(d.fog); s.fog = new THREE.FogExp2(d.fog, d.fogDensity); s.add(this.arena.group);
    this.key = new THREE.SpotLight(d.key.color, d.key.intensity, 0, 0.62, 0.85, 1.6); this.key.castShadow = true; const sz = [1024, 2048, 2048][level]; this.key.shadow.mapSize.set(sz, sz); this.key.shadow.camera.near = 2; this.key.shadow.camera.far = 18; this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.045; this.key.shadow.radius = 3;
    this.rimR = new THREE.DirectionalLight(d.rimR.color, d.rimR.intensity); this.rimL = new THREE.DirectionalLight(d.rimL.color, d.rimL.intensity); this.hemi = new THREE.HemisphereLight(d.sky, d.ground, d.hemi);
    s.add(this.key, this.key.target, this.rimR, this.rimR.target, this.rimL, this.rimL.target, this.hemi, this.debug);
    s.environment?.dispose(); s.environment = this.env(); s.environmentIntensity = d.envPower;
    this.blobs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0.6 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.0,0.0,0.0, uA * smoothstep(1.0, 0.0, d)); }' })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1; s.add(m); return m; });
    this.post?.dispose(); this.post = new Post(this.renderer, s, this.camera.cam, [2, 4, 4][level], [0.35, 0.5, 0.5][level]);
    this.renderer.shadowMap.needsUpdate = true;
    this.arena.update(0, 0.001);
    const ids = this.ids; this.keys = ['', '']; if (ids[0]) await this.setFighters(ids[0], ids[1]);
  }

  /** Umgebungslicht aus einer kleinen Szene leuchtender Flächen, die jede Arena selbst beschreibt */
  private env() {
    const d = this.arena.def, s = new THREE.Scene(); s.background = new THREE.Color(...d.envBack);
    for (const [c, [x, y, z], [w, h, l]] of d.env) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); s.add(m); }
    const g = new THREE.PMREMGenerator(this.renderer), t = g.fromScene(s, 0.03).texture; g.dispose(); return t;
  }

  async setFighters(a: string, b: string) {
    // Gleicher Kämpfer gegen sich selbst: der zweite trägt kalte Farben
    const ids = [a, b], keys = [a, a === b ? b + '*' : b], models = await Promise.all(ids.map((id) => loadModel(id)));
    for (let i = 0; i < 2; i++) {
      if (this.keys[i] === keys[i] && this.views[i] && this.scene === this.views[i]!.group.parent) continue;
      const old = this.views[i]; if (old) { this.scene.remove(old.group); old.dispose(); }
      const v = new FighterView(models[i], CLIPS[ids[i]](), LOOKS[ids[i]], this.level === 0, keys[i].endsWith('*'), [4, 6, 9][this.level]); this.views[i] = v; this.scene.add(v.group); this.keys[i] = keys[i];
    }
    this.ids = [a, b];
    if (this.fx) { this.scene.remove(this.fx.group); this.fx.dispose(); }
    this.fx = new Effects(this.level, [fighterById(a).color, fighterById(b).color], ids.map((id) => fighterById(id).deck?.cards.length ?? 0).find((n) => n > 0)); this.scene.add(this.fx.group); for (const id of new Set(ids)) FINISHERS[id]?.warm?.(this.fx);
    this.reset(); this.renderer.compile(this.scene, this.camera.cam);
  }
  private keys = ['', ''];

  /** Vor jedem neuen Kampf */
  reset() {
    this.prev = []; this.cur = []; this.finT = -1; this.dark = this.white = this.aberr = 0; this.flash = [0, 0]; this.camera.shot = null; this.fx?.clear(); this.tips = [[], []];
    for (const v of this.views) { if (!v) continue; v.anim.reset(); v.rig.reset(); v.group.visible = true; Object.assign(v.u.uCast, { value: -1 }); v.u.uDissolve.value = 0; v.u.uCastHeat.value = 0; }
  }

  /** Die Leinwand hat volle Schärfe, die innere Auflösung folgt der Sparstufe `eco` */
  resize(w: number, h: number) {
    this.w = w; this.h = h; const dpr = devicePixelRatio || 1, [k, aa] = ECO[Math.min(this.eco, ECO.length - 1)];
    // Obergrenze in Bildpunkten, damit ein 4K-Schirm die Grafikkarte nicht erdrückt
    const cap = Math.sqrt([1.3e6, 2.4e6, 4.2e6][this.level] / (w * h)), inner = Math.max(0.5, Math.min(dpr, cap, [1.5, 2, 2][this.level]) * k);
    this.renderer.setPixelRatio(Math.min(dpr, [2, 2.5, 3][this.level])); this.renderer.setSize(w, h, false); this.post.resize(w, h, inner, Math.min(aa, [2, 4, 4][this.level])); this.inner = inner;
  }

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
        this.flash[e.who] = 0.5 + e.power * 0.17; this.flashCol[e.who].copy((PALETTES[e.fx] ?? PALETTES['']).mid).multiplyScalar(e.fx === 'volt' || e.fx === 'steam' ? 0.07 : e.fx === 'prism' ? 0.05 : 0.06); this.aberr = Math.max(this.aberr, e.power * 0.4 - 0.2);
        // Kartenkämpfer: Treffer wirbeln Karten auf, harte Gegentreffer schlagen sie ihm aus der Hand
        if (fx.cards && e.power > 1) { if (m.other(d).def.deck) fx.cards.burst(e.x, e.y, 0.2, e.power * 4 - 3, dir, 3.4); if (d.def.deck) fx.cards.burst(d.x + d.facing * 0.4, d.y + 1.2, 0.2, e.power, dir, 2.6); }
        if (e.power === 3 && d.grounded) fx.slam(e.x, 1); break;
      }
      case 'block': fx.block(e.x, e.y, -m.f[e.who].facing, e.power, e.fx); s.block(e.power, this.pan(e.x)); c.shake(0.08 + e.power * 0.05); break;
      case 'armor': fx.block(e.x, e.y, -m.f[e.who].facing, 2, ''); s.block(3, this.pan(e.x)); c.shake(0.3); break;
      case 'counter': { const col = superFx(m.f[e.who]); fx.burst(e.x, e.y, col, 34, 5); fx.wave(e.x, e.y, e.reflect ? 2.4 : 3.4, col); s.block(3, 0); s.toll(e.reflect ? 0.45 : 0.75); c.shake(0.4); c.zoomPunch(0.6); this.aberr = 0.8; break; }
      case 'teleport': { const col = m.f[e.who].move?.fx ?? 'mist'; for (const x of [e.x0, e.x1]) { fx.cloud(x, 0.9, 0.15, 16, col, 0.45, 1.3, 1.6, 0.4); fx.burst(x, 1, col, 26, 3); } s.vanish(this.pan(e.x1)); break; }
      case 'projectile': { const p = m.projectiles.find((q) => q.id === e.id); if (p && e.kind === 'trap') { fx.cloud(p.x, 0.2, 0.2, 9, 'mist', 0.3, 1, 1.2, 0.3); fx.burst(p.x, 0.15, 'mist', 18, 3); s.crack(0.4); } if (e.kind === 'haus') s.riffle(20, 0.3, this.pan(m.f[e.who].x)); break; }
      case 'whiff': s.whoosh(e.power, this.pan(m.f[e.who].x), e.fx); break;
      case 'special': s.special(m.f[e.who].move?.fx ?? '', this.pan(m.f[e.who].x)); break;
      case 'super': s.super(m.f[e.who].move?.fx ?? '', this.pan(m.f[e.who].x)); this.aberr = 1; break;
      case 'finisher': s.boom(0.7); this.finT = 0; break;
      case 'projectileEnd': if (e.hit || !['trap', 'ring'].includes(e.kind)) fx.hit(e.x, e.y, 0.1, e.hit ? 2 : 1, shotFx(e.kind, e.card)); if (e.kind === 'haus') { for (let i = 0; i < 5; i++) fx.cards?.burst(e.x, 0.2 + i * 0.32, 0, 4, 0, 2.2, -1, 0.3); s.riffle(14, 0.22, this.pan(e.x)); } else if (e.kind === 'karte') fx.cards?.burst(e.x, e.y, 0.1, e.hit ? 3 : 1, 0, 2.4, (e.card ?? 0) + 1, 0.2); break;
      case 'card': { const f = m.f[e.who], v = this.views[e.who]!; s.flick(this.pan(f.x), e.card === this.fx.joker); if (e.card === this.fx.joker) { v.rig.at('chest', _a); fx.wave(_a.x, _a.y, 2.6, 'karte', 0.5); fx.ember(_a.x, _a.y, 0.2, 30, 'karte', 0.4, 2.6); } break; }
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
      const p = this.prev[i], q = this.cur[i], jump = Math.abs(q.x - p.x) > 0.5;
      let x = jump ? q.x : p.x + (q.x - p.x) * a; const y = jump ? q.y : p.y + (q.y - p.y) * a;
      let at = q.serial === p.serial ? p.t + (q.t - p.t) * a : Math.max(0, q.t - 1 + a);
      if (f.state === 'attack' && f.move?.kind === 'super') { const lead = f.move.startup * 0.72; at = m.freeze > 0 && m.freezeOwner === i ? lead * (1 - m.freeze / 34) : Math.max(at, lead); }
      if (f.stop > 0 && (f.stunned || f.state === 'held' || f.state === 'blockstun') && !paused) x += Math.sin(t * 95 + i) * 0.022 * Math.min(1, f.stop / 6);
      x -= f.facing * this.apart[i];
      const v = this.views[i]!; v.update(f, x, y, at, gdt, this.stopAt[i]); xs.push(x); ys.push(y);
      this.body(m, f, v, i, gdt, t);
    });
    if (this.fx.cards && gdt > 0) m.f.forEach((f, i) => { if (f.def.deck) cardPlay(this.fx, f, m.other(f), this.views[i]!, this.views[1 - i]!, t); });
    if (!paused) this.scenes(m, gdt, t);
    this.lights(m, gdt);
    if (gdt > 0) {
      this.arena.update(t, gdt); if (this.arena.thunder) { this.sound.thunder(this.arena.thunder); this.arena.thunder = 0; }
      this.arena.emitters.forEach((e, i) => { this.emit[i] = (this.emit[i] ?? 0) + gdt * e.rate * (this.level + 1) / 3; while (this.emit[i] > 1) { this.emit[i]--; if (e.kind === 'splash') this.fx.splash(e.pos.x, e.pos.y, e.pos.z); else if (e.kind === 'smoke') this.fx.cloud(e.pos.x, e.pos.y, e.pos.z, 1, e.fx ?? 'steam', 0.2, 0.9, 1.8, 0.2); else this.fx.ember(e.pos.x, e.pos.y, e.pos.z, 1, e.fx ?? 'ember', 0.22, 1.6); } });
      this.fx.shots(m.projectiles.filter((p) => !p.dead).map((p) => ({ x: p.x + p.vx * (a - 1) / 60, y: p.y + p.vy * (a - 1) / 60, vx: p.vx, vy: p.vy, w: p.def.w, h: p.def.h, kind: p.def.kind, card: p.def.card, age: Math.max(0, p.def.life - p.life), left: p.life })), t, gdt);
    }
    this.fx.update(gdt, this.camera.cam, t, paused ? 0 : dt * Math.max(0.6, m.timeScale));
    this.camera.update(paused ? 0 : m.timeScale < 1 ? dt * 0.6 : dt, xs[0], ys[0], xs[1], ys[1], this.w / this.h, performance.now() / 1000);
    this.boxes(m);
    // Blende, Farbsaum, Balken
    const u = this.post.u; this.aberr *= Math.exp(-dt * 6); this.white *= Math.exp(-dt * 7);
    const cine = m.phase === 'finisher' || m.phase === 'intro' ? 1 : 0; const sup = m.freeze > 0 || m.f.some(inSuper);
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
    const u = v.u, col = superFx(f), pal = PALETTES[col], rim = this.arena.def.rim;
    u.uTime.value = t; this.flash[i] *= Math.exp(-dt * 17); u.uFlash.value.copy(this.flashCol[i]).multiplyScalar(this.flash[i]);
    const act = (f.state === 'attack' && !!f.move?.fx) || (f.state === 'script' && f.move?.kind === 'script'), sup = (f.state === 'attack' && f.move?.kind === 'super') || inSuper(f);
    const full = f.meter >= 100, want = sup ? 2.6 : act ? 1.6 : full ? 0.95 + Math.sin(t * 6) * 0.3 : f.state === 'ko' ? 0.15 : 0.42 + Math.sin(t * 2 + i) * 0.08; u.uGlow.value += (want - u.uGlow.value) * Math.min(1, dt * 10 + (dt ? 0.02 : 0));
    const k = sup ? 2.2 : 1; u.uRim.value.setRGB(...rim[0]).multiplyScalar(0.75 * k); u.uRim2.value.setRGB(...rim[1]).multiplyScalar(0.6 * k);
    // Spitzen von Händen und Füßen verfolgen
    const T = this.tips[i]; if (!T.length) for (const n of TIPS) { const p = v.rig.at(n, V()); T.push({ p, o: p.clone(), v: 0 }); }
    TIPS.forEach((n, k2) => { const q = T[k2]; q.o.copy(q.p); v.rig.at(n, q.p); q.v = dt > 0 ? q.p.distanceTo(q.o) / dt : 0; });
    const mv = f.move, on = !!mv && ((f.state === 'attack' && f.t >= mv.startup * 0.45 && f.t <= mv.startup + mv.active + 2 && mv.kind !== 'throw') || (f.state === 'script' && mv.kind === 'script'));
    if (on && (this.limbSerial[i] !== f.serial || f.state === 'script')) { let b = 0; T.forEach((q, k2) => { if (q.v > T[b].v) b = k2; }); if (T[b].v > 4) { this.limb[i] = b; this.limbSerial[i] = f.serial; } }
    const l = this.limb[i], tr = this.fx.trails[i];
    if (l >= 0) { const inner = v.rig.at(l < 2 ? (l ? 'foreArmR' : 'foreArmL') : l === 2 ? 'shinL' : 'shinR', _a).lerp(T[l].p, 0.55), tip = _b.copy(T[l].p).addScaledVector(_c.copy(T[l].p).sub(inner), 0.2); tr.update(inner, tip, on && this.limbSerial[i] === f.serial ? (mv!.fx ? 1.2 : mv!.power > 1 ? 0.34 : 0.18) : 0, dt); }
    if (dt <= 0) return;
    if (act || sup) {
      const h = l >= 0 ? T[l].p : T[1].p;
      this.aura(col, v, h, sup, dt);
    } else if (full && Math.random() < dt * 14) { v.rig.at('chest', _a); this.fx.ember(_a.x, _a.y - 0.2, _a.z, 1, col, 0.35, 1.8); }
    // Schritte im Takt der Laufbewegung, schwere Kämpfer hört man
    if (f.state === 'walkF' || f.state === 'walkB') { const half = Math.round((v.anim.clips[f.state].loop ?? 26) / 2), heavy = 1 / f.def.stats.weight; if (f.t % half === 1) { this.sound.step(this.pan(f.x), 0.065 * heavy ** 3); if (heavy > 1.2) this.camera.shake(0.05); } }
    // Dauerstrahl aus den Händen, solange die Bewegung aktiv ist
    const mb = f.state === 'attack' ? f.move : null, beam = !!mb && mb.box.w > 5 && f.t >= mb.startup && f.t < mb.startup + mb.active + 6;
    if (mb && beam) { const k2 = f.t - mb.startup, big = k2 > mb.active - 8 ? 1.7 : 1, w = Math.min(1, k2 / 3) * Math.min(1, (mb.startup + mb.active + 6 - f.t) / 6) * big * (0.86 + Math.sin(t * 60) * 0.1); _a.copy(T[0].p).add(T[1].p).multiplyScalar(0.5); this.fx.beam(i, _a.x + f.facing * 0.05, f.x + f.facing * (mb.box.x + mb.box.w / 2), _a.y, w, t); this.camera.shake(0.05 * big); } else this.fx.beam(i, 0, 0, 0, 0, t);
    const b = this.blobs[i]; b.visible = v.group.visible; v.rig.at('hips', _a); b.position.x = _a.x; b.position.z = _a.z; const hh = Math.max(0, _a.y - 0.3); b.scale.set(1.5 + hh * 0.3, 0.85 + hh * 0.2, 1); (b.material as THREE.ShaderMaterial).uniforms.uA.value = v.group.visible ? Math.max(0.12, 0.72 - f.y * 0.28) : 0; void m; void I;
  }

  /** Was an einem Kämpfer flackert, solange seine Kraft wirkt */
  private aura(col: string, v: FighterView, h: THREE.Vector3, sup: boolean, dt: number) {
    const fx = this.fx, pal = PALETTES[col], n = Math.random;
    if (col === 'volt') { if (n() < 0.55) { v.rig.at(['chest', 'handL', 'handR', 'footL', 'footR', 'head'][Math.floor(n() * 6)], _a); fx.bolt(h.clone(), _a.clone().add(V((n() - 0.5) * 0.5, (n() - 0.5) * 0.5, 0.15)), 0.1, 0.016, 0.14, pal.mid); fx.ember(h.x, h.y, h.z, 1, 'volt', 0.1, 1); } return; }
    fx.ember(h.x, h.y, h.z, sup ? 3 : col === 'ember' ? 2 : 1, col, 0.1, col === 'mist' ? 1 : 1.8);
    if (col === 'steam' && n() < dt * 26) { v.rig.at(n() < 0.5 ? 'chest' : 'foreArmR', _a); fx.cloud(_a.x, _a.y + 0.2, _a.z - 0.1, 1, col, 0.15, 1.4, 0.9, 0.24); }
    if (col === 'mist' && n() < dt * 22) { v.rig.at(n() < 0.5 ? 'hips' : 'chest', _a); fx.cloud(_a.x, _a.y, _a.z, 1, col, 0.25, 0.5, 1.4, 0.26); }
    if (col === 'prism' && n() < dt * 20) fx.bolt(h.clone(), h.clone().add(V((n() - 0.5) * 1.1, (n() - 0.5) * 1.1, 0.1)), 0.12, 0.012, 0, n() < 0.5 ? pal.hot : pal.mid);
    if (col === 'klang' && n() < dt * 7) fx.wave(h.x, h.y, sup ? 1.8 : 1.1);
    if (sup) { v.rig.at('chest', _a); fx.ember(_a.x, _a.y, _a.z + 0.15, 2, col, 0.25, 2.4); }
  }

  private lights(m: Match, dt: number) {
    const d = this.arena.def, x = this.camera.center, f = 1 - this.dark * 0.45; this.key.position.set(x - 4.1, 6.4, 4.7); this.key.target.position.set(x + 0.2, 0.7, 0); this.key.intensity = d.key.intensity * f;
    this.rimR.position.set(x + 5, 4.6, -5.4); this.rimR.target.position.set(x, 1, 0); this.rimL.position.set(x - 5, 5.6, -4.6); this.rimL.target.position.set(x, 1, 0); this.rimR.intensity = d.rimR.intensity * (1 + this.dark * 0.35); this.rimL.intensity = d.rimL.intensity * (1 + this.dark * 0.35); this.hemi.intensity = d.hemi * f;
    this.scene.environmentIntensity = d.envPower * f; const fl = this.arena.flash; if (fl > 0) { this.rimL.intensity += fl * 9; this.hemi.intensity += fl * 1.6; } void m; void dt;
  }

  // ------------------------------------------------------------------ Szenen: Einmarsch, Super, K.o., Finisher
  private scenes(m: Match, dt: number, t: number) {
    const c = this.camera, [a, b] = m.f, win = m.winner >= 0 ? m.f[m.winner as 0 | 1] : null;
    if (m.phase === 'intro') {
      const f = m.phaseT < 76 ? a : b, k = (m.phaseT % 76) / 76, s = f === a ? 1 : -1, id = f.def.stats.height / 1.86; const shot = { x: f.x + s * 0.12, y: 1.18 * id + k * 0.12, dist: (3.5 - k * 0.45) * id, yaw: s * (26 - k * 12), pitch: -4 + k * 3, roll: s * -2, speed: 0.4 };
      if (m.phaseT <= 1 || m.phaseT === 76) c.cut(shot); c.shot = shot; return;
    }
    if (m.freeze > 0) { const f = m.f[m.freezeOwner]; c.shot = { x: f.x + f.facing * 0.28, y: 1.12, dist: 3.1, yaw: -f.facing * 20, pitch: -5, roll: f.facing * 4, speed: 0.09 }; return; }
    const sc = m.f.find(inSuper);
    if (sc) { const o = m.other(sc); c.shot = { x: (sc.x + o.x) / 2, y: 1.15 + o.y * 0.55, dist: 4.1 + o.y * 0.95, yaw: sc.facing * (8 + Math.sin(sc.t * 0.05) * 10), pitch: 1, roll: sc.facing * -2, speed: 0.16 }; const last = sc.move!.script!.hits.at(-1)?.t ?? 82; if (sc.t >= last && sc.t < last + 2) this.white = 0.14; return; }
    if (m.phase === 'ko' && win) {
      if (m.phaseT < 46) { const o = m.other(win); c.shot = { x: (win.x + o.x) / 2, y: 1.05 + o.y * 0.4, dist: 4, yaw: win.facing * 9, roll: win.facing * 3.5, speed: 0.18 }; }
      else if (m.phaseT > 95 && m.matchOver) c.shot = this.victory(win, m.phaseT - 95); else c.shot = null; return;
    }
    if (m.phase === 'end' && win) { c.shot = this.victory(win, m.phaseT + 135); this.finishEnd(m, win); return; }
    if (m.phase === 'finish') { const o = m.other(win!); c.shot = m.phaseT < 26 ? { x: o.x, y: 1.2, dist: 3.6, yaw: win!.facing * 10, roll: 2, speed: 0.12 } : null; return; }
    if (m.phase === 'finisher' && win) { this.finisher(m, win, dt, t); return; }
    c.shot = null;
  }
  private victory(w: Fighter, t: number) { const k = w.def.stats.height / 1.86; return { x: w.x + w.facing * 0.1, y: 1.14 * k, dist: 3.3 * k, yaw: w.facing * (6 + Math.min(t, 400) * 0.03), pitch: -4, roll: 0, speed: 0.55 }; }
  /** Nach dem Finisher bleibt das Opfer verschwunden */
  private finishEnd(m: Match, w: Fighter) { if (m.finisherDone) { const v = this.views[1 - w.id]!; v.group.visible = false; if (!this.fx.shards.active) v.u.uDissolve.value = 1; } }

  /** Zeichnet nur diesen Kämpfer im aktuellen Licht in ein Bild, Vorlage für die Karte im Finisher */
  private rt: THREE.WebGLRenderTarget | null = null;
  private portrait(v: FighterView, d: number): THREE.Texture {
    const r = this.renderer, s = this.scene, bg = s.background, fog = s.fog, L = 5, hh = 1.12 * v.rig.scale; this.rt ??= new THREE.WebGLRenderTarget(384, 576, { type: THREE.HalfFloatType, samples: 4 });
    v.rig.at('chest', _a); const cam = new THREE.OrthographicCamera(-hh * 0.6667, hh * 0.6667, hh, -hh, 0.1, 20); cam.position.set(_a.x - d * 3.2, _a.y + 0.2, 5); cam.lookAt(_a.x, _a.y - 0.08 * v.rig.scale, _a.z); cam.layers.set(L);
    const set = (on: boolean) => { v.group.traverse((o) => (on ? o.layers.enable(L) : o.layers.disable(L))); s.traverse((o) => { if ((o as THREE.Light).isLight) { if (on) o.layers.enable(L); else o.layers.disable(L); } }); };
    set(true); s.background = null; s.fog = null; const old = r.getRenderTarget(), a = r.getClearAlpha(); r.setRenderTarget(this.rt); r.setClearAlpha(0); r.clear(); r.render(s, cam); r.setRenderTarget(old); r.setClearAlpha(a); s.background = bg; s.fog = fog; set(false);
    return this.rt.texture;
  }

  private readonly look = { aberr: 0, white: 0 };
  private finisher(m: Match, w: Fighter, dt: number, t: number) {
    const sc = FINISHERS[w.def.id] ?? FINISHERS.varek, T = w.t, last = this.finT, o = m.other(w), c = this.camera; this.finT = T; this.look.aberr = this.aberr; this.look.white = this.white;
    const hit = (k: number) => last < k && T >= k, f = { T, hit, w, o, portrait: () => this.portrait(this.views[o.id]!, w.facing), v: this.views[o.id]!, me: this.views[w.id]!, fx: this.fx, s: this.sound, c, d: w.facing, mid: (w.x + o.x) / 2, t, dt, look: this.look };
    const shots = sc.shots(f), i = shots.findLastIndex(([k]) => T >= k), next = shots[i + 1]?.[0] ?? sc.len, k = (T - shots[i][0]) / (next - shots[i][0]), sh = { ...shots[i][1], dist: shots[i][1].dist * (1 - k * 0.1) };
    if (hit(shots[i][0]) && !shots[i][2]) c.cut(sh); c.shot = sh;
    sc.run(f); this.aberr = this.look.aberr; this.white = this.look.white;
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
/** Farbe und Klang der Kraft eines Kämpfers stehen an seiner Super */
const superFx = (f: Fighter) => f.def.moves.find((q) => q.kind === 'super')?.fx ?? 'ember';
const inSuper = (f: Fighter) => f.state === 'script' && f.move?.id === 'super_hit';
const snap = (f: Fighter): Snap => ({ x: f.x, y: f.y, t: f.t, serial: f.serial });
