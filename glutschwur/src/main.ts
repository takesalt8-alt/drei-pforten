import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/style.css';
import { Sound } from './core/audio';
import { Controls } from './core/controls';
import { keyName, save, settings } from './core/settings';
import { fighterById } from './data/roster';
import { loading, loadModel } from './render/model';
import { ECO, Stage, type Level } from './render/stage';
import { AI, type Level as Skill } from './sim/ai';
import { Match } from './sim/match';
import { ladder, type Rung } from './core/arcade';
import { arenaById, ARENAS } from './data/arenas';
import { B } from './sim/types';
import { Hud } from './ui/hud';
import { DUMMY, Menu, type MenuHost, type Mode } from './ui/menu';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const STEP = 1 / 60;
const url = new URLSearchParams(location.search);
// Zum Testen: ?p1=quint&p2=tolvan&arena=sturmdeck&start=ki
for (const k of ['p1', 'p2', 'arena'] as const) if (url.has(k)) settings[k] = url.get(k)!;

class Game implements MenuHost {
  readonly sound = new Sound(); readonly controls = new Controls(() => this.running && !this.menu.open);
  readonly stage = new Stage($<HTMLCanvasElement>('#view'), this.sound); readonly hud = new Hud($('#hud')); readonly menu = new Menu($('#ui'), this, this.sound, this.controls);
  match!: Match; mode: Mode = 'ki'; running = false; paused = false; private ais: AI[] = []; private acc = 0; private last = 0; private endShown = false; private single = false; private stepOnce = false; dummy = 0; private rungs: Rung[] = []; private rung = 0; private ids: [string, string] = ['', '']; private skill: Skill = 'mittel'; private lastIn = 0; private jumpT = 0;
  private readonly touch = matchMedia('(pointer: coarse)').matches; private slow = 0; private fast = 0; private autoLevel: Level = this.touch ? 1 : 2; private t = 0; fps = 60; private busy = false;

  async boot() {
    const ui = $('#ui'); ui.innerHTML = '<div id="load"><h1>Glutschwur</h1><div class="b"><i></i></div></div>'; const bar = $('#load .b i'); loading.on = (p) => (bar.style.width = 6 + p * 94 + '%');
    await document.fonts.load('700 40px "Grenze Gotisch"').catch(() => {});
    await Promise.all([loadModel(settings.p1), loadModel(settings.p2), this.stage.init(this.level(), this.place())]); await this.stage.setFighters(settings.p1, settings.p2); loading.on = null;
    this.stage.camera.shakeScale = settings.shake ? 1 : 0; this.fit(); addEventListener('resize', () => this.fit());
    this.controls.onUi = (k) => { if (this.running && !this.menu.open) { if (k === 'pause') this.pause(); } else this.menu.key(k); };
    this.controls.onAny = () => this.sound.unlock(); addEventListener('pointerdown', () => this.sound.unlock());
    if (this.touch) { this.controls.buildTouch($('#touch'), () => this.pause()); document.body.classList.add('touch'); addEventListener('contextmenu', (e) => e.preventDefault()); }
    addEventListener('keydown', (e) => { if (this.mode !== 'training' || !this.running) return; if (e.code === 'F1') { e.preventDefault(); this.stage.showBoxes = !this.stage.showBoxes; } if (e.code === 'F2') { e.preventDefault(); if (this.single) this.stepOnce = true; else this.single = true; } if (e.code === 'F4') { e.preventDefault(); this.single = false; } if (e.code === 'F3') { e.preventDefault(); this.dummy = (this.dummy + 1) % DUMMY.length; } });
    this.attract(); this.menu.title(); this.sound.mode = 'menu'; this.last = performance.now(); requestAnimationFrame((n) => this.frame(n));
    if (url.has('start')) await this.start(url.get('start') as Mode);
  }
  /** Hochkant liegt das Bild oben und die Knöpfe darunter, sonst füllt es alles */
  private fit() {
    const port = innerWidth < innerHeight * 0.85, touch = port && this.touch; document.body.classList.toggle('port', port); document.body.classList.toggle('split', touch);
    this.stage.resize(innerWidth, Math.max(1, Math.round(innerHeight * (touch ? 0.56 : 1))));
  }
  get boxes() { return this.stage.showBoxes; } set boxes(v: boolean) { this.stage.showBoxes = v; }
  /** Gewählte Arena, bei Zufall eine ausgeloste */
  private place() { return settings.arena === 'zufall' ? ARENAS[Math.floor(Math.random() * ARENAS.length)].id : arenaById(settings.arena).id; }
  private level(): Level { return ({ auto: this.autoLevel, hoch: 2, mittel: 1, niedrig: 0 } as const)[settings.quality]; }
  /** Beide Kämpfer stehen als Kulisse hinter dem Menü */
  private attract(p2 = settings.p2) { this.match = new Match(fighterById(settings.p1), fighterById(p2), { training: true, skipIntro: true }); this.ais = []; this.stage.reset(); this.stage.showBoxes = false; this.hud.hide(); $('#touch').hidden = true; }

  /** Lädt Arena und Kämpfer nach, solange steht das Bild und ein Hinweis erscheint */
  private async load(p1: string, p2: string, arena: string) {
    const note = setTimeout(() => document.body.classList.add('loading'), 120);
    try { if (this.stage.arenaId !== arena) { await Promise.all([loadModel(p1), loadModel(p2)]); this.stage.ids = [p1, p2]; await this.stage.init(this.level(), arena); this.fit(); } else await this.stage.setFighters(p1, p2); }
    finally { this.warm = 90; clearTimeout(note); document.body.classList.remove('loading'); }
  }
  /** Kulisse passend zur Auswahl, oder zu `rung` (nächster Gegner im Arcade) */
  async preview(rung?: Rung) {
    this.next = rung; if (this.busy) return; this.busy = true;
    const want = () => (this.next ? [settings.p1, this.next.id, this.next.arena] as const : [settings.p1, settings.p2, settings.arena === 'zufall' ? this.stage.arenaId : settings.arena] as const);
    try { let w; do { w = want(); await this.load(...w); } while (!this.running && w.join() !== want().join()); if (!this.running) this.attract(w[1]); } finally { this.busy = false; }
  }
  private next?: Rung;
  async quality() { this.stage.camera.shakeScale = settings.shake ? 1 : 0; if (this.stage.level !== this.level() && !this.busy) { this.busy = true; this.stage.eco = 0; this.warm = 90; await this.stage.init(this.level()); this.fit(); this.busy = false; } }

  async start(mode: Mode) {
    if (mode === 'arcade') { this.mode = mode; this.rungs = ladder(settings.p1, settings.level, +(url.get('seed') ?? Date.now() % 1e9)); this.rung = 0; this.menu.ladder(this.rungs, 0, false); void this.preview(this.rungs[0]); return; }
    await this.fight(mode, settings.p1, settings.p2, this.place(), settings.level);
  }
  async climb() { const r = this.rungs[this.rung]; await this.fight('arcade', settings.p1, r.id, r.arena, r.level); }

  private async fight(mode: Mode, p1: string, p2: string, arena: string, skill: Skill) {
    while (this.busy) await new Promise((r) => setTimeout(r, 30));
    this.busy = true; try { await this.load(p1, p2, arena); } finally { this.busy = false; }
    this.ids = [p1, p2]; this.skill = skill; this.mode = mode; this.endShown = false; this.paused = false; this.single = false; this.acc = 0; this.dummy = 0; const seed = +(url.get('seed') ?? Date.now() % 1e9);
    this.match = new Match(fighterById(p1), fighterById(p2), { training: mode === 'training', skipIntro: mode === 'training' });
    this.ais = mode === 'training' ? [new AI(1, 'mittel', seed)] : mode === 'zwei' ? [] : [new AI(1, skill, seed)]; if (url.has('demo')) this.ais.unshift(new AI(0, 'schwer', seed + 7));
    this.stage.reset(); this.stage.showBoxes = false; this.hud.start(this.match, mode === 'training', mode === 'arcade' && this.rung === this.rungs.length - 1 ? ['', 'Dein Schatten'] : ['', ''], this.stage.arena.def.name); this.menu.close(); this.controls.clear(); this.running = true; this.sound.mode = 'fight'; $('#touch').hidden = !this.touch; this.sound.suspend(false); this.last = performance.now();
  }
  pause() { if (this.endShown) return; this.paused = true; this.menu.pause(); $('#touch').hidden = true; }
  resume() { this.paused = false; this.menu.close(); this.controls.clear(); $('#touch').hidden = !this.touch; this.last = performance.now(); }
  rematch() { void this.fight(this.mode, ...this.ids, this.stage.arenaId, this.skill); }
  quit() { this.running = this.paused = false; this.sound.mode = 'menu'; this.hud.hide(); $('#touch').hidden = true; this.menu.title(); void this.preview(); }

  private inputs(): [number, number] {
    const two = this.mode === 'zwei', [a, b] = this.controls.read(two); const r: [number, number] = [a, b]; this.lastIn = a;
    if (this.mode === 'training') { this.jumpT++; r[1] = [0, B.D, this.jumpT % 70 < 3 ? B.U : 0, B.BL, 0][this.dummy]; if (this.dummy === 4) r[1] = this.ais.at(-1)!.think(this.match); }
    else for (const ai of this.ais) r[ai.id] = ai.think(this.match);
    if (this.mode === 'training' && this.ais[0]?.id === 0) r[0] = this.ais[0].think(this.match);
    return r;
  }
  /** Genau ein Tick der Kampflogik */
  tick() {
    const [a, b] = this.running ? this.inputs() : [0, 0]; const m = this.match; m.step(a, b);
    if (this.running) for (const e of m.events) this.hud.event(m, e, this.mode === 'training', this.touch ? 'Super drücken' : `Super drücken (${keyName(settings.keys[m.winner === 1 && this.mode === 'zwei' ? 1 : 0].super)})`);
    this.stage.sync(m);
  }

  private frame(now: number) {
    requestAnimationFrame((n) => this.frame(n)); const raw = (now - this.last) / 1000; this.last = now; const dt = Math.min(0.1, Math.max(0, raw)); this.t += dt; this.controls.pollUi(dt); if (this.busy) return;
    const m = this.match;
    if (!this.paused) {
      if (this.single) { if (this.stepOnce) { this.stepOnce = false; this.tick(); } this.acc = STEP; }
      else { this.acc += dt * m.timeScale; let n = 0; while (this.acc >= STEP && n++ < 6) { this.tick(); this.acc -= STEP; } if (n > 6) this.acc = 0; }
    }
    if (!this.running) { const v2 = this.stage.views[1]; if (v2) v2.group.visible = !document.querySelector('.pick.solo'); const pick = document.querySelector('.pick'), solo = pick?.classList.contains('solo'), view = pick?.classList.contains('stage'); const w = this.stage.w / this.stage.h; const low = document.body.className.match(/port/) && !document.body.className.includes('split') ? 0.75 : 0; this.stage.camera.shot = view ? { x: Math.sin(this.t * 0.16) * 2.4, y: 1.75 - low, dist: 7.4, yaw: Math.sin(this.t * 0.16) * -7, pitch: 1, speed: 0.7 } : solo ? { x: w > 1.2 ? -0.95 : -1.6, y: 1.0 - low, dist: 4.5, yaw: 16 + Math.sin(this.t * 0.2) * 5, pitch: -2, speed: 0.6 } : pick ? { x: 0, y: 0.92 - low, dist: 5.4, yaw: Math.sin(this.t * 0.2) * 3, pitch: 1, speed: 0.5 } : { x: w > 1.2 ? -1.15 : 0, y: 1.2 - low, dist: 5.9, yaw: 13 + Math.sin(this.t * 0.13) * 6, pitch: -1.5, speed: 0.8 }; }
    this.stage.render(m, Math.min(1, this.acc / STEP), dt, this.paused || (this.single && !this.stepOnce));
    if (this.running) {
      this.hud.update(m, dt, this.lastIn, this.stage.showBoxes, this.controls.lastDevice); this.sound.intensity = m.f.some((f) => f.hp < f.def.stats.health * 0.35) ? 1 : 0;
      if (m.phase === 'end' && !this.endShown && m.phaseT > (m.finisherDone ? 40 : 10)) { this.endShown = true; this.over(m.f[m.winner as 0 | 1]); $('#touch').hidden = true; }
    }
    this.adapt(raw);
  }
  /** Kampf entschieden */
  private over(w: Match['f'][0]) {
    if (this.mode !== 'arcade') { this.menu.result(w.def.name, this.mode === 'ki' ? (w.id === 0 ? 'Du hast gewonnen' : 'Die KI hat gewonnen') : `Spieler ${w.id + 1} gewinnt`, w.def.quote); return; }
    if (w.id === 1) { this.menu.ladder(this.rungs, this.rung, true); return; }
    if (++this.rung < this.rungs.length) { this.menu.ladder(this.rungs, this.rung, false); return; }
    const k = `${settings.p1}:${settings.level}`, first = !settings.done.includes(k); if (first) { settings.done.push(k); save(); } this.menu.ending(settings.p1, first);
  }
  /** Hält 60 Bilder: erst die innere Auflösung senken, dann die Grafikstufe. Bringt das nichts, bremst etwas anderes, dann geht es zurück auf scharf. */
  private adapt(raw: number) {
    if (raw <= 0 || raw > 1.5 || document.hidden) return; this.fps += (1 / raw - this.fps) * 0.05;
    // Einzelne Hänger (Laden, Übersetzen der Shader) sagen nichts über die Leistung
    if (settings.quality !== 'auto' || url.has('fest') || raw > 0.12 || this.locked || this.warm-- > 0) return;
    this.avg += (raw - this.avg) * 0.04; const st = this.stage;
    if (raw > 0.0195) { this.slow++; this.fast = 0; } else { this.fast++; this.slow = Math.max(0, this.slow - 0.34); }
    if (this.slow > 90) {
      this.slow = 0; this.warm = 20;
      if (this.trial && this.avg > this.trial.avg * 0.93 && ++this.trial.fails > 1) { st.eco = this.trial.eco; this.locked = true; this.fit(); return; }
      if (!this.trial || this.avg <= this.trial.avg * 0.93) this.trial = { avg: this.avg, eco: st.eco, fails: 0 };
      if (st.eco < ECO.length - 1) { st.eco++; this.fit(); } else if (this.autoLevel > 0 && !this.running) { this.autoLevel--; this.trial = undefined; void this.quality(); }
    } else if (this.fast > 1200 && st.eco > 0 && !this.raised) { this.raised = true; this.fast = 0; this.trial = undefined; st.eco--; this.fit(); }
  }
  private warm = 90; private avg = 1 / 60; private locked = false; private raised = false; private trial?: { avg: number; eco: number; fails: number };
}
const game = new Game();
(window as unknown as { game: Game }).game = game;
game.boot().then(() => ((window as unknown as { done: boolean }).done = true)).catch((e: Error) => { console.error(e); $('#ui').innerHTML = `<div id="load"><h2>Das Spiel konnte nicht starten</h2><p class="err">${/webgl/i.test(e.message) ? 'Dein Browser stellt keine 3D-Grafik (WebGL 2) bereit. Aktiviere die Hardwarebeschleunigung oder nimm einen aktuellen Browser.' : e.message}</p></div>`; });
