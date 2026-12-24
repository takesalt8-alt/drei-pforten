import common from '../data/common.json';
import type { Fighter } from './fighter';
import type { Match } from './match';
import { B, type MoveDef } from './types';

export type Level = 'leicht' | 'mittel' | 'schwer';

/** Stellschrauben je Schwierigkeit. Die KI liest nur alte Bilder (`react` Ticks verzögert), sie schummelt nicht. */
const LEVELS: Record<Level, { react: number; block: number; antiAir: number; combo: number; tech: number; grab: number; aggr: number; pause: number; special: number; finisher: number }> = {
  leicht: { react: 24, block: 0.28, antiAir: 0.12, combo: 0.35, tech: 0.05, grab: 0.02, aggr: 0.55, pause: 34, special: 0.14, finisher: 0.5 },
  mittel: { react: 16, block: 0.6, antiAir: 0.45, combo: 0.72, tech: 0.3, grab: 0.08, aggr: 0.8, pause: 18, special: 0.24, finisher: 0.9 },
  schwer: { react: 10, block: 0.86, antiAir: 0.82, combo: 0.95, tech: 0.6, grab: 0.24, aggr: 1, pause: 8, special: 0.3, finisher: 1 },
};

interface Seen { state: string; move: MoveDef | null; t: number; serial: number; y: number; x: number; vy: number }

/** Kleiner deterministischer Zufall, damit Tests wiederholbar sind */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class AI {
  private q: { mask: number; n: number }[] = [];
  private seen: Seen[] = [];
  private route: string[] = [];
  private lastContact = -1;
  private judged = -1;
  private guard = 0;
  private guardLow = false;
  private wait = 20;
  /** Wartet mit erhobener Deckung */
  private turtle = false;
  private walk = 0;
  private walkFor = 0;
  private finishRoll = -1;
  private readonly rand: () => number;

  constructor(readonly id: 0 | 1, readonly level: Level, seed = Date.now()) { this.rand = rng(seed); }

  think(m: Match): number {
    const me = m.f[this.id], op = m.f[(1 - this.id) as 0 | 1];
    const L = LEVELS[this.level];
    this.seen.push({ state: op.state, move: op.move, t: op.t, serial: op.serial, y: op.y, x: op.x, vy: op.vy });
    if (this.seen.length > 40) this.seen.shift();
    const s = this.seen[Math.max(0, this.seen.length - 1 - L.react)];

    if (m.phase === 'finish') return this.finish(m, me, op, L.finisher);
    this.finishRoll = -1;
    if (m.phase !== 'fight') { this.q = []; return 0; }

    const fwd = me.facing > 0 ? B.R : B.L, back = me.facing > 0 ? B.L : B.R;
    const dist = Math.abs(op.x - me.x);

    // Griff lösen
    if (me.state === 'held') { this.q = []; return op.move?.kind === 'throw' && op.t === 4 && this.rand() < L.tech ? B.TH : 0; }
    if (me.stunned || me.state === 'down' || me.state === 'getup') { this.q = []; this.route = []; return me.state === 'getup' && me.t > 16 && this.rand() < L.block ? this.blockMask(s, me) : 0; }

    if (this.q.length) return this.next();

    // Combo fortsetzen, sobald ein Schlag sitzt
    if (me.state === 'attack' && me.contact === 1 && me.serial !== this.lastContact) {
      this.lastContact = me.serial;
      const next = this.route.shift();
      if (next && this.rand() < L.combo) { this.enqueue(next, me, 2); return 0; }
      if (me.meter >= common.maxMeter && this.rand() < L.combo * 0.6) { this.enqueue('SU', me); return 0; }
      this.route = [];
    }
    if (me.state === 'blockstun') return this.blockMask(s, me);
    if (!me.free) return 0;

    // Anflug abfangen
    if (s.y > 0.5 && s.vy < 1 && dist < 1.5 && this.judged !== s.serial) {
      this.judged = s.serial;
      if (this.rand() < L.antiAir) { this.enqueue('2HP', me); return 0; }
    }

    // Angriff gesehen: einmal pro Angriff entscheiden, ob geblockt wird
    const threat = s.state === 'attack' && s.move && s.move.kind !== 'throw' && dist < reach(s.move) + 0.7;
    if (threat && this.judged !== s.serial) {
      this.judged = s.serial;
      // Konter-Kämpfer halten dagegen, wenn noch Zeit für die Eingabe bleibt
      const ctr = me.moves.list.find((x) => x.def.counter);
      if (ctr && s.move!.startup - (s.t + L.react) > 1 && this.rand() < L.block * 0.6) { this.enqueue(ctr.def.input, me, 0); return this.next(); }
      if (this.rand() < L.block) {
        const g = s.move!.windows?.[0]?.guard ?? s.move!.guard;
        const right = this.rand() < 0.35 + L.block * 0.6;
        this.guardLow = g === 'low' ? right : g === 'overhead' ? !right : this.rand() < 0.5;
        this.guard = Math.max(6, s.move!.startup + s.move!.active - s.t + 6);
      }
    }
    const shot = m.projectiles.find((p) => p.owner !== this.id && Math.abs(p.x - me.x) < Math.abs(p.vx) * 0.38 && Math.sign(me.x - p.x) === Math.sign(p.vx));
    if (shot && this.guard <= 0 && this.judged !== -shot.id) {
      this.judged = -shot.id;
      const r = this.rand();
      if (r < L.block) { this.guard = 26; this.guardLow = shot.props.guard === 'low'; }
      else if (r < L.block + 0.1 && dist > 2) { this.q.push({ mask: B.U | fwd, n: 3 }); return 0; }
    }
    if (this.guard > 0) { this.guard--; return B.BL | (this.guardLow ? B.D : 0); }

    // Gegner hat danebengeschlagen oder erholt sich: bestrafen
    const open = s.state === 'attack' && s.move && s.t > s.move.startup + s.move.active + 2;
    if (open && dist < me.def.ai.range + 0.25 && this.rand() < L.combo * 0.5) { this.startRoute(me); return 0; }

    if (this.walkFor > 0) { this.walkFor--; if (!(this.walk === fwd && dist < 1.05)) return this.walk; }
    if (this.wait-- > 0) return this.turtle && dist < 2.1 && op.state !== 'down' ? B.BL | (this.guardLow ? B.D : 0) : 0;
    this.wait = Math.round(L.pause * (0.4 + this.rand()));
    this.turtle = this.rand() < L.block * 0.75;
    if (this.turtle) this.guardLow = this.rand() < 0.6;
    this.decide(m, me, op, dist, fwd, back, L);
    return 0;
  }

  /** Nächster Tastendruck aus der Warteschlange */
  private next() { const k = this.q[0]; if (--k.n <= 0) this.q.shift(); return k.mask; }

  private decide(m: Match, me: Fighter, op: Fighter, dist: number, fwd: number, back: number, L: (typeof LEVELS)[Level]) {
    const a = me.def.ai, r = this.rand(), aggr = a.aggression * L.aggr, shoot = a.projectile * (0.4 + 0.6 * L.aggr);
    if (op.state === 'down' || op.state === 'getup') {
      if (dist > 1.6) { this.walk = fwd; this.walkFor = 14; } else if (r < 0.4) { this.walk = back; this.walkFor = 10; }
      return;
    }
    // Fernkämpfer weichen zurück, solange hinter ihnen Platz ist
    const room = common.stageHalfWidth - Math.abs(me.x) > 0.7 || Math.sign(me.x) === me.facing;
    if (a.keep && dist < a.keep && room && r < 0.34) {
      const flee = me.moves.list.find((x) => x.def.kind === 'special' && x.def.invuln && (x.def.motion ?? []).some((q) => (q.vx ?? 0) < 0));
      if (flee && dist < 1.5 && r < 0.13) this.enqueue(flee.def.input, me);
      else if (dist < 2 && r < 0.22) this.q.push({ mask: back, n: 2 }, { mask: 0, n: 3 }, { mask: back, n: 2 });
      else { this.walk = back; this.walkFor = 12 + Math.floor(this.rand() * 14); }
      return;
    }
    const near = a.keep ? 0.4 : 1.2;
    if (dist > a.range + near) {
      // Kartenkämpfer blättern auf Abstand zur nächsten Karte, die noch nicht getroffen hat
      if (me.def.deck && me.top === me.card && me.landed & (1 << me.card) && this.rand() < 0.3) { const d = me.moves.list.find((x) => x.def.draw); if (d) return this.enqueue(d.def.input, me); }
      if (r < shoot && me.moves.list.some((x) => x.def.projectile)) {
        const p = me.moves.list.filter((x) => x.def.projectile && x.def.kind === 'special' && x.def.stance !== 'air' && !(x.def.projectile.vy && x.def.projectile.vy > 5));
        const card = p.find((x) => x.def.card);
        this.enqueue((card && this.rand() < 0.75 ? card : p[Math.floor(this.rand() * p.length)]).def.input, me);
      } else if (r < shoot + 0.18 * L.aggr) { this.q.push({ mask: fwd, n: 2 }, { mask: 0, n: 3 }, { mask: fwd, n: 2 }); }
      else if (r < shoot + 0.3 * L.aggr) { this.q.push({ mask: fwd | B.U, n: 4 }, { mask: 0, n: 20 }, { mask: this.rand() < 0.5 ? B.HK : B.HP, n: 2 }); this.route = ['LP', 'LP', 'HP']; }
      else { this.walk = fwd; this.walkFor = 16 + Math.floor(this.rand() * 26); }
      return;
    }
    if (dist > a.range) {
      if (r < L.special) this.special(me, dist);
      else if (r < 0.3 + aggr * 0.55) { this.walk = fwd; this.walkFor = 9 + Math.floor(this.rand() * 10); }
      else if (r < 0.95) { this.walk = back; this.walkFor = 6 + Math.floor(this.rand() * 14); }
      return;
    }
    // Schlagdistanz
    if (me.meter >= common.maxMeter && r < 0.12 * L.aggr) return this.enqueue('SU', me);
    const cmd = me.moves.list.find((x) => x.def.grab && x.def.kind === 'special');
    if (cmd && dist < cmd.def.range! && this.rand() < L.grab) return this.enqueue(cmd.def.input, me);
    const blocking = op.state === 'block';
    if (dist < 1.05 && this.rand() < (blocking ? 0.45 : 0.14) * L.aggr) return this.enqueue('TH', me);
    if (r < aggr) {
      const mix = this.rand();
      if (mix < 0.56) this.startRoute(me);
      else if (mix < 0.7) this.enqueue('2HK', me);
      else if (mix < 0.8) this.enqueue('6HP', me);
      else if (mix < 0.9) { this.enqueue('2LK', me); this.route = ['2LP']; }
      else this.special(me, dist);
    } else if (r < aggr + 0.2) { this.walk = back; this.walkFor = 10; }
    else { this.guard = 14; this.guardLow = this.rand() < 0.5; }
  }

  private startRoute(me: Fighter) {
    const c = me.def.ai.combos;
    this.route = [...c[Math.floor(this.rand() * c.length)]];
    this.enqueue(this.route.shift()!, me);
  }

  private special(me: Fighter, dist: number) {
    const list = me.moves.list.filter((x) => x.def.kind === 'special' && x.pattern && !x.def.projectile && !x.def.draw && (!x.def.grab || dist < (x.def.range ?? 1) + 0.1));
    if (list.length) this.enqueue(list[Math.floor(this.rand() * list.length)].def.input, me);
  }

  /** Übersetzt "236P" in echte Tastendrücke über mehrere Ticks */
  private enqueue(input: string, me: Fighter, delay = 1) {
    const f = me.facing > 0 ? B.R : B.L, b = me.facing > 0 ? B.L : B.R;
    const [, digits, btn] = /^(\d*)([A-Z]+)$/.exec(input)!;
    const heavy = this.rand() < 0.4;
    const bit = btn === 'P' ? (heavy ? B.HP : B.LP) : btn === 'K' ? (heavy ? B.HK : B.LK) : (B as Record<string, number>)[btn];
    const d: Record<string, number> = { 1: B.D | b, 2: B.D, 3: B.D | f, 4: b, 5: 0, 6: f, 7: B.U | b, 8: B.U, 9: B.U | f };
    if (delay) this.q.push({ mask: 0, n: delay });
    if (digits.length > 1) {
      for (const c of digits.slice(0, -1)) this.q.push({ mask: d[c], n: 2 });
      this.q.push({ mask: d[digits.at(-1)!] | bit, n: 3 });
    } else this.q.push({ mask: (digits ? d[digits] : 0) | bit, n: 2 });
    this.q.push({ mask: 0, n: 1 });
  }

  private blockMask(s: Seen, me: Fighter) {
    const g = s.move?.guard;
    void me;
    return B.BL | (g === 'low' ? B.D : g === 'overhead' ? 0 : this.guardLow ? B.D : 0);
  }

  private finish(m: Match, me: Fighter, op: Fighter, chance: number): number {
    if (m.winner !== this.id) return 0;
    if (this.finishRoll < 0) { this.finishRoll = this.rand(); this.wait = 70; this.q = []; }
    if (op.state !== 'dizzy' || !me.free || this.wait-- > 0) return 0;
    if (this.finishRoll < chance) return m.phaseT % 8 < 3 ? B.SU : 0;
    const dist = Math.abs(op.x - me.x);
    if (dist > 1.2) return me.facing > 0 ? B.R : B.L;
    return m.phaseT % 10 < 3 ? B.HP | B.D : B.D;
  }
}

function reach(m: MoveDef) {
  const move = (m.motion ?? []).reduce((a, s) => a + ((s.vx ?? 0) * (s.to - s.from + 1)) / 60, 0);
  return m.box.x + m.box.w / 2 + Math.max(0, move);
}
