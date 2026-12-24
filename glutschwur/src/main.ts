import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/style.css';
import { Sound } from './core/audio';
import { Controls } from './core/controls';
import { keyName, settings } from './core/settings';
import { fighterById } from './data/roster';
import { Stage, type Level } from './render/stage';
import { AI } from './sim/ai';
import { Match } from './sim/match';
import { B } from './sim/types';
import { Hud } from './ui/hud';
import { Menu, type MenuHost, type Mode } from './ui/menu';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const STEP = 1 / 60;
const url = new URLSearchParams(location.search);

class Game implements MenuHost {
  readonly sound = new Sound(); readonly controls = new Controls(() => this.running && !this.menu.open);
  readonly stage = new Stage($<HTMLCanvasElement>('#view'), this.sound); readonly hud = new Hud($('#hud')); readonly menu = new Menu($('#ui'), this, this.sound, this.controls);
  match!: Match; mode: Mode = 'ki'; running = false; paused = false; private ais: AI[] = []; private acc = 0; private last = 0; private endShown = false; private single = false; private stepOnce = false; private dummy = 0; private lastIn = 0; private jumpT = 0;
  private readonly touch = matchMedia('(pointer: coarse)').matches; private slow = 0; private fast = 0; private autoLevel: Level = this.touch ? 0 : 2; private t = 0; fps = 60; private busy = false;

  async boot() {
    const ui = $('#ui'); ui.innerHTML = '<div id="load"><h1>Glutschwur</h1><div class="b"><i></i></div></div>'; const bar = $('#load .b i'); bar.style.width = '25%';
    await document.fonts.load('700 40px "Grenze Gotisch"').catch(() => {});
    await this.stage.init(this.level()); bar.style.width = '65%'; await this.stage.setFighters(settings.p1, settings.p2); bar.style.width = '100%';
    this.stage.camera.shakeScale = settings.shake ? 1 : 0; this.stage.resize(innerWidth, innerHeight); addEventListener('resize', () => this.stage.resize(innerWidth, innerHeight));
    this.controls.onUi = (k) => { if (this.running && !this.menu.open) { if (k === 'pause') this.pause(); } else this.menu.key(k); };
    this.controls.onAny = () => this.sound.unlock(); addEventListener('pointerdown', () => this.sound.unlock());
    if (this.touch) { this.controls.buildTouch($('#touch')); document.body.classList.add('touch'); addEventListener('contextmenu', (e) => e.preventDefault()); }
    addEventListener('keydown', (e) => { if (this.mode !== 'training' || !this.running) return; if (e.code === 'F1') { e.preventDefault(); this.stage.showBoxes = !this.stage.showBoxes; } if (e.code === 'F2') { e.preventDefault(); if (this.single) this.stepOnce = true; else this.single = true; } if (e.code === 'F4') { e.preventDefault(); this.single = false; } if (e.code === 'F3') { e.preventDefault(); this.dummy = (this.dummy + 1) % 5; } });
    this.attract(); this.menu.title(); this.sound.mode = 'menu'; this.last = performance.now(); requestAnimationFrame((n) => this.frame(n));
    if (url.has('start')) this.start(url.get('start') as Mode);
  }
  private level(): Level { return ({ auto: this.autoLevel, hoch: 2, mittel: 1, niedrig: 0 } as const)[settings.quality]; }
  /** Beide Kämpfer stehen als Kulisse hinter dem Menü */
  private attract() { this.match = new Match(fighterById(settings.p1), fighterById(settings.p2), { training: true, skipIntro: true }); this.ais = []; this.stage.reset(); this.stage.showBoxes = false; this.hud.hide(); $('#touch').hidden = true; }

  async preview() { if (this.busy) return; this.busy = true; try { do { await this.stage.setFighters(settings.p1, settings.p2); } while (this.stage.ids[0] !== settings.p1 || this.stage.ids[1] !== settings.p2); this.attract(); } finally { this.busy = false; } }
  async quality() { this.stage.camera.shakeScale = settings.shake ? 1 : 0; if (this.stage.level !== this.level() && !this.busy) { this.busy = true; this.stage.scale = 1; await this.stage.init(this.level()); this.stage.resize(innerWidth, innerHeight); this.busy = false; } }

  start(mode: Mode) {
    this.mode = mode; this.endShown = false; this.paused = false; this.single = false; this.acc = 0; this.dummy = 0; const seed = +(url.get('seed') ?? Date.now() % 1e9);
    this.match = new Match(fighterById(settings.p1), fighterById(settings.p2), { training: mode === 'training', skipIntro: mode === 'training' });
    this.ais = mode === 'ki' ? [new AI(1, settings.level, seed)] : mode === 'training' ? [new AI(1, 'mittel', seed)] : []; if (url.has('demo')) this.ais.unshift(new AI(0, 'schwer', seed + 7));
    this.stage.reset(); this.hud.start(this.match, mode === 'training'); this.menu.close(); this.controls.clear(); this.running = true; this.sound.mode = 'fight'; $('#touch').hidden = !this.touch; this.sound.suspend(false);
  }
  pause() { if (this.endShown) return; this.paused = true; this.menu.pause(); $('#touch').hidden = true; }
  resume() { this.paused = false; this.menu.close(); this.controls.clear(); $('#touch').hidden = !this.touch; this.last = performance.now(); }
  rematch() { this.start(this.mode); }
  quit() { this.running = this.paused = false; this.sound.mode = 'menu'; this.attract(); this.menu.title(); }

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
    if (!this.running) { const pick = !!document.querySelector('.pick'); const w = innerWidth / innerHeight; this.stage.camera.shot = pick ? { x: 0, y: 0.92, dist: 5.4, yaw: Math.sin(this.t * 0.2) * 3, pitch: 1, speed: 0.5 } : { x: w > 1.2 ? -1.15 : 0, y: 1.2, dist: 5.9, yaw: 13 + Math.sin(this.t * 0.13) * 6, pitch: -1.5, speed: 0.8 }; }
    this.stage.render(m, Math.min(1, this.acc / STEP), dt, this.paused || (this.single && !this.stepOnce));
    if (this.running) {
      this.hud.update(m, dt, this.lastIn, this.stage.showBoxes, this.controls.lastDevice); this.sound.intensity = m.f.some((f) => f.hp < f.def.stats.health * 0.35) ? 1 : 0;
      if (m.phase === 'end' && !this.endShown && m.phaseT > (m.finisherDone ? 40 : 10)) { this.endShown = true; const w = m.f[m.winner as 0 | 1]; const line = this.mode === 'ki' ? (w.id === 0 ? 'Du hast gewonnen' : 'Die KI hat gewonnen') : `Spieler ${w.id + 1} gewinnt`; this.menu.result(w.def.name, line, w.def.quote); $('#touch').hidden = true; }
    }
    this.adapt(raw);
  }
  /** Hält 60 Bilder: erst die Auflösung senken, dann die Grafikstufe */
  private adapt(raw: number) {
    if (raw <= 0 || raw > 0.25 || document.hidden) return; this.fps += (1 / raw - this.fps) * 0.05;
    if (settings.quality !== 'auto' || url.has('fest')) return; if (raw > 0.0195) { this.slow++; this.fast = 0; } else { this.fast++; this.slow = Math.max(0, this.slow - 0.34); }
    if (this.slow > 70) { this.slow = 0; if (this.stage.scale > 0.72) { this.stage.scale -= 0.14; this.stage.resize(innerWidth, innerHeight); } else if (this.autoLevel > 0 && !this.running) { this.autoLevel--; void this.quality(); } else if (this.stage.scale > 0.5) { this.stage.scale -= 0.1; this.stage.resize(innerWidth, innerHeight); } }
  }
}
const game = new Game();
(window as unknown as { game: Game }).game = game;
game.boot().then(() => ((window as unknown as { done: boolean }).done = true)).catch((e: Error) => { console.error(e); $('#ui').innerHTML = `<div id="load"><h2>Das Spiel konnte nicht starten</h2><p class="err">${/webgl/i.test(e.message) ? 'Dein Browser stellt keine 3D-Grafik (WebGL 2) bereit. Aktiviere die Hardwarebeschleunigung oder nimm einen aktuellen Browser.' : e.message}</p></div>`; });
