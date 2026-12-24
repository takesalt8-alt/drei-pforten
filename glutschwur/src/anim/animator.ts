import type { Fighter } from '../sim/fighter';
import { flip, I, LEN, sampleClip, type Clip, type Pose } from './pose';
import type { ClipSet } from './build';

const TURNS = [3, 6, 9, 34, 26, 32];

/** Wählt zum Zustand des Kampfkerns die Animation und blendet weich über */
export class Animator {
  readonly pose: Pose = new Float32Array(LEN);
  private readonly target: Pose = new Float32Array(LEN);
  private readonly delta: Pose = new Float32Array(LEN);
  private name = '';
  private serial = -1;
  private age = 99;
  private blend = 0;
  private started = false;
  private face = 0;

  constructor(readonly clips: ClipSet) {}

  /** Name und Zeit der passenden Animation. `t` in Ticks mit Zwischenschritt. */
  private pick(f: Fighter, t: number): [string, number] {
    switch (f.state) {
      case 'block': return [f.crouching ? 'blockLow' : 'blockHigh', t];
      case 'blockstun': return [f.crouching ? 'blockLow' : 'guardHigh', t];
      case 'air': return [f.vy > 3 ? 'rise' : f.vy > -4 ? 'air' : 'fall', t];
      case 'attack': case 'script': {
        const m = f.move!;
        if (f.state === 'script') return [m.kind === 'throw' ? 'throw_hit' : m.anim ?? m.id, t];
        const p = t < m.startup ? t / m.startup : t < m.startup + m.active ? 1 + (t - m.startup) / m.active : 2 + (t - m.startup - m.active) / Math.max(1, m.recovery);
        return [m.anim ?? m.id, Math.min(3, p)];
      }
      case 'hitstun': return [f.crouching ? 'hitCrouch' : f.hitArea === 'head' ? 'hitHigh' : f.hitArea === 'legs' ? 'hitLegs' : 'hitBody', Math.max(f.stop > 0 ? 2 : 0, Math.min(1, t / Math.max(1, f.stun)) * 23)];
      case 'launched': return [f.vy > 1.5 ? 'launchUp' : 'launchFall', t];
      case 'ko': return this.clips.ko ? ['ko', t] : ['down', t + 30];
      case 'held': return [f.victimClip || 'heldBody', f.victimT];
    }
    return [f.state, t];
  }

  update(f: Fighter, t: number, dtTicks: number) {
    const [name, time] = this.pick(f, t);
    const c: Clip | undefined = this.clips[name] ?? this.clips.idle;
    sampleClip(c, time, this.target);
    if (f.state === 'hitstun') this.recoil(c, f);
    // Seitenwechsel: die alte Haltung in die neue Blickrichtung übersetzen und weich herumdrehen
    const turned = this.face !== 0 && f.facing !== this.face;
    if (turned) flip(this.pose, this.pose);
    this.face = f.facing;
    const changed = turned || name !== this.name || (f.serial !== this.serial && !c.loop && f.state !== 'crouch' && f.state !== 'block');
    if (changed) {
      if (this.started) {
        for (let j = 0; j < LEN; j++) this.delta[j] = this.pose[j] - this.target[j];
        for (const j of TURNS) this.delta[j] -= Math.round(this.delta[j] / 360) * 360;
      }
      this.age = 0;
      this.blend = c.blend ?? 4;
      this.name = name;
    }
    this.serial = f.serial;
    this.age += dtTicks;
    const k = this.blend > 0 && this.started ? Math.max(0, 1 - this.age / this.blend) : 0;
    const w = k * k * (3 - 2 * k);
    for (let j = 0; j < LEN; j++) this.pose[j] = this.target[j] + this.delta[j] * w;
    this.started = true;
    return this.pose;
  }

  /** Härtere Treffer werfen Oberkörper und Kopf weiter herum, jeder zweite zur anderen Seite */
  private recoil(c: Clip, f: Fighter) {
    const base = c.keys[0].p, p = this.target, g = (f.hitArea === 'head' ? [1, 1, 1.4, 1.75] : [1, 1, 1.1, 1.2])[f.hitPower] ?? 1, side = f.serial % 2 ? 1 : -0.8;
    for (const o of [I.H, I.C, I.N]) for (let k = 0; k < 3; k++) { const d = p[o + k] - base[o + k]; p[o + k] = base[o + k] + d * g * (k !== 1 && f.hitArea === 'head' ? side : 1); }
    p[I.h] = base[I.h] + (p[I.h] - base[I.h]) * g; p[I.N + 1] = Math.max(-62, Math.min(62, p[I.N + 1]));
    // Arme schleudern hinterher
    for (const o of [I.L, I.R]) for (let k = 0; k < 3; k++) p[o + k] = base[o + k] + (p[o + k] - base[o + k]) * (0.6 + g * 0.6);
  }

  reset() { this.started = false; this.name = ''; this.serial = -1; this.face = 0; }
}
