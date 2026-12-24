import common from '../data/common.json';
import { Fighter, overlap } from './fighter';
import { InputBuffer } from './input';
import { B, TICK, type FighterDef, type HitProps, type MoveDef, type ProjectileDef, type SimEvent, type Box } from './types';

export type Phase = 'intro' | 'ready' | 'fight' | 'ko' | 'finish' | 'finisher' | 'end';

export interface Projectile {
  id: number; owner: 0 | 1; def: ProjectileDef; props: HitProps;
  x: number; y: number; vx: number; vy: number;
  life: number; hits: number; cool: number; dead: boolean;
}

export interface MatchOptions { training?: boolean; skipIntro?: boolean; time?: number }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Ein kompletter Kampf mit festem Zeitschritt. `step` rechnet genau 1/60 Sekunde.
 * Die Grafik liest nur den Zustand und die Ereignisse und ändert hier nichts.
 */
export class Match {
  readonly f: [Fighter, Fighter];
  projectiles: Projectile[] = [];
  events: SimEvent[] = [];
  phase: Phase = 'intro';
  phaseT = 0;
  tick = 0;
  round = 1;
  /** Restzeit in Ticks */
  clock: number;
  /** Alles steht still (Super-Blitz) */
  freeze = 0;
  freezeOwner: 0 | 1 = 0;
  /** Zeitlupe: Anteil der normalen Geschwindigkeit */
  timeScale = 1;
  winner: 0 | 1 | -1 = -1;
  finisherDone = false;
  /** Endet der Kampf mit diesem K.o.? */
  matchOver = false;
  private nextId = 1;

  constructor(a: FighterDef, b: FighterDef, readonly opt: MatchOptions = {}) {
    this.f = [new Fighter(0, a), new Fighter(1, b)];
    this.clock = (opt.time ?? common.roundTime) * 60;
    this.startRound(true);
    if (opt.skipIntro) { this.f.forEach((f) => f.set('idle')); this.setPhase('fight'); }
  }

  private setPhase(p: Phase) { this.phase = p; this.phaseT = 0; }

  private startRound(first: boolean) {
    const d = common.startDistance / 2;
    const meters = this.f.map((f) => f.meter);
    this.f[0].resetRound(-d, 1);
    this.f[1].resetRound(d, -1);
    this.f.forEach((f, i) => (f.meter = first ? 0 : meters[i]));
    this.projectiles = [];
    this.clock = (this.opt.time ?? common.roundTime) * 60;
    this.timeScale = 1;
    this.freeze = 0;
    if (first) { this.f.forEach((f) => f.set('intro')); this.setPhase('intro'); }
    else { this.setPhase('ready'); this.events.push({ type: 'round', n: this.round }); }
  }

  /** Sieger als Index, nur sinnvoll wenn winner >= 0 */
  private get w() { return this.winner as 0 | 1; }

  other(f: Fighter): Fighter { return this.f[(1 - f.id) as 0 | 1]; }

  step(in0: number, in1: number) {
    this.tick++;
    this.phaseT++;
    const inputs = [in0, in1];
    const accept = this.phase === 'fight' || this.phase === 'finish';
    this.f.forEach((f, i) => {
      const block = this.phase === 'finish' && f.id !== this.winner;
      f.input.push(accept && !block ? inputs[i] : 0, f.stop > 0 || this.freeze > 0);
    });
    this.phases();
    if (this.freeze > 0) { this.freeze--; return; }
    for (const f of this.f) this.updateFighter(f);
    this.facing();
    for (const f of this.f) this.physics(f);
    this.separate();
    this.updateProjectiles();
    this.resolveHits();
    for (const f of this.f) {
      if (f.lagHp > f.hp && !f.stunned && f.state !== 'held') f.lagHp = Math.max(f.hp, f.lagHp - f.def.stats.health * 0.012);
      if (f.invuln > 0) f.invuln--;
    }
  }

  // ---------------------------------------------------------------- Ablauf

  private phases() {
    const [a, b] = this.f;
    switch (this.phase) {
      case 'intro':
        if (this.phaseT >= common.introTicks) {
          a.set('idle'); b.set('idle');
          this.setPhase('ready');
          this.events.push({ type: 'round', n: this.round });
        }
        break;
      case 'ready':
        if (this.phaseT >= 95) { this.setPhase('fight'); this.events.push({ type: 'fight' }); }
        break;
      case 'fight':
        if (this.opt.training) this.trainingRefill();
        else if (--this.clock <= 0) {
          this.clock = 0;
          this.events.push({ type: 'timeup' });
          const ra = a.hp / a.def.stats.health, rb = b.hp / b.def.stats.health;
          this.winRound(Math.abs(ra - rb) < 0.0005 ? -1 : ra > rb ? 0 : 1);
        }
        break;
      case 'ko': {
        this.timeScale = this.phaseT < common.koSlowTicks ? common.koSlowScale : 1;
        const w = this.winner >= 0 ? this.f[this.w] : null;
        if (this.phaseT > 85 && w && w.free && w.state !== 'win') w.set('win');
        if (this.phaseT >= 230) {
          if (this.matchOver) { this.setPhase('end'); this.events.push({ type: 'matchEnd', who: this.winner as 0 | 1 }); }
          else { this.round++; this.startRound(false); }
        }
        break;
      }
      case 'finish': {
        this.timeScale = this.phaseT < 28 ? 0.35 : 1;
        const loser = this.f[(1 - this.w) as 0 | 1];
        if (this.phaseT >= common.finishTicks && loser.state === 'dizzy') {
          loser.launchFrom(this.f[this.w], 1.2, 2.4);
          this.finalKo(loser);
        }
        break;
      }
      case 'finisher': {
        const w = this.f[this.w];
        if (w.state !== 'script') {
          this.finisherDone = true;
          this.matchOver = true;
          w.set('win');
          this.setPhase('end');
          this.events.push({ type: 'matchEnd', who: this.winner as 0 | 1 });
        }
        break;
      }
    }
  }

  private trainingRefill() {
    for (const f of this.f) {
      const o = this.other(f);
      if (!f.stunned && f.state !== 'held' && f.state !== 'down' && f.combo === 0 && f.hp < f.def.stats.health && f.free) f.hp = f.lagHp = f.def.stats.health;
      if (o.combo === 0 && f.state !== 'script' && f.move?.kind !== 'super') f.meter = common.maxMeter;
    }
  }

  private winRound(w: 0 | 1 | -1) {
    this.winner = w;
    if (w !== -1) {
      this.f[w].rounds++;
      this.matchOver = this.f[w].rounds >= common.roundsToWin;
    }
    this.events.push({ type: 'roundWon', who: w });
    this.setPhase('ko');
  }

  /** Lebenspunkte auf null: entweder K.o. oder, beim letzten Punkt, die Chance auf den Finisher */
  private depleted(loser: Fighter) {
    const w = this.other(loser);
    loser.hp = 0;
    if (this.phase === 'finish') { this.finalKo(loser); return; }
    if (this.phase !== 'fight' || this.opt.training) return;
    if (w.rounds + 1 >= common.roundsToWin && w.hp > 0) {
      w.rounds++;
      this.winner = w.id;
      loser.finishPending = true;
      this.setPhase('finish');
      this.events.push({ type: 'finishHim', who: w.id });
      return;
    }
    this.events.push({ type: 'ko', who: loser.id });
    this.winRound(w.hp > 0 ? w.id : -1);
  }

  private finalKo(loser: Fighter) {
    this.matchOver = true;
    loser.finishPending = false;
    this.events.push({ type: 'ko', who: loser.id });
    this.setPhase('ko');
  }

  // ---------------------------------------------------------------- Kämpfer

  private updateFighter(f: Fighter) {
    if (f.stop > 0) { f.stop--; return; }
    f.t++;
    const o = this.other(f);
    switch (f.state) {
      case 'idle': case 'walkF': case 'walkB': case 'crouch': case 'block': this.control(f, o); break;
      case 'prejump':
        if (f.t >= common.prejump) {
          f.set('air');
          f.airUsed = false;
          f.vy = f.def.stats.jumpV;
          f.vx = f.jumpDir * f.def.stats.jumpX;
          f.y = 0.001;
          this.events.push({ type: 'jump', who: f.id });
        }
        break;
      case 'air': if (!f.airUsed) this.tryMoves(f, 'air'); break;
      case 'land': if (f.t >= f.stun) this.toNeutral(f); break;
      case 'dashF': case 'dashB': this.dash(f); break;
      case 'attack': this.attack(f, o); break;
      case 'script': this.script(f, o); break;
      case 'hitstun': case 'blockstun':
        if (f.state === 'blockstun' && f.input.held(B.BL)) f.crouching = f.input.held(B.D);
        f.vx *= common.groundFriction;
        if (f.t >= f.stun) { this.endCombo(f); f.vx = 0; this.toNeutral(f); }
        break;
      case 'down':
        f.vx *= 0.8;
        if (f.hp <= 0 && !f.finishPending) { if (this.phase !== 'fight') { f.state = 'ko'; } }
        else if (f.t >= common.downTicks + (f.hardDown ? 10 : 0)) {
          this.endCombo(f);
          f.set('getup');
          f.invuln = common.getupInvuln;
        }
        break;
      case 'getup': if (f.t >= common.getupTicks) this.toNeutral(f); break;
    }
  }

  private toNeutral(f: Fighter) {
    if (f.finishPending) { f.crouching = false; f.vx = 0; f.set('dizzy'); return; }
    f.juggle = 0;
    f.crouching = f.input.held(B.D);
    f.set(f.crouching ? 'crouch' : 'idle');
    if (f.crouching) f.t = 20; // Haltung bleibt unten, keine neue Duck-Animation
    this.turn(f);
  }

  private endCombo(f: Fighter) {
    if (f.combo >= 2) this.events.push({ type: 'comboEnd', who: (1 - f.id) as 0 | 1, hits: f.combo, damage: Math.round(f.comboDamage) });
    f.combo = 0;
    f.comboDamage = 0;
  }

  private control(f: Fighter, o: Fighter) {
    this.turn(f);
    f.vx = 0;
    if (this.phase === 'ready' || this.phase === 'end') return;
    const inp = f.input;
    const dir = InputBuffer.dir(inp.cur, f.facing);
    if (this.phase === 'ko') { if (f.state !== 'idle') f.set('idle'); f.crouching = false; return; }
    if (this.tryMoves(f, inp.held(B.D) ? 'crouch' : 'stand')) return;
    if (inp.held(B.BL)) {
      const low = inp.held(B.D);
      if (f.state !== 'block') { f.crouching = low; f.set('block'); }
      f.crouching = low;
      return;
    }
    if (dir >= 7) {
      f.jumpDir = dir === 9 ? f.facing : dir === 7 ? -f.facing : 0;
      f.crouching = false;
      f.set('prejump');
      return;
    }
    if (inp.doubleTap(6, f.facing) || inp.doubleTap(4, f.facing)) {
      const back = inp.doubleTap(4, f.facing);
      f.crouching = false;
      f.set(back ? 'dashB' : 'dashF');
      this.events.push({ type: 'dash', who: f.id });
      return;
    }
    if (dir <= 3) { if (f.state !== 'crouch') { f.crouching = true; f.set('crouch'); } return; }
    f.crouching = false;
    if (dir === 6) { if (f.state !== 'walkF') f.set('walkF'); f.vx = f.def.stats.walkF * f.facing; }
    else if (dir === 4) { if (f.state !== 'walkB') f.set('walkB'); f.vx = -f.def.stats.walkB * f.facing; }
    else if (f.state !== 'idle') f.set('idle');
    void o;
  }

  private dash(f: Fighter) {
    const s = f.def.stats, back = f.state === 'dashB';
    const d = back ? s.dashB : s.dashF;
    if (back && f.t >= s.dashB.invuln[0] && f.t <= s.dashB.invuln[1]) f.invuln = Math.max(f.invuln, 1);
    // Glockenkurve: schneller Antritt, weiches Ende. Summe ergibt genau die Strecke.
    const p = (f.t - 0.5) / d.ticks;
    const speed = (6 * p * (1 - p) * d.dist) / (d.ticks * TICK);
    f.vx = speed * f.facing * (back ? -1 : 1);
    if (!back && f.t >= 7 && this.tryMoves(f, f.input.held(B.D) ? 'crouch' : 'stand')) return;
    if (f.t >= d.ticks) { f.vx = 0; this.toNeutral(f); }
  }

  /** Sucht den ersten Move, der zur Eingabe passt, und startet ihn */
  private tryMoves(f: Fighter, stance: 'stand' | 'crouch' | 'air', kinds?: Set<string>): boolean {
    const inp = f.input;
    const dir = InputBuffer.dir(inp.cur, f.facing);
    for (const r of f.moves.list) {
      const { def: m, pattern: p } = r;
      if (!p || m.kind === 'script') continue;
      if (kinds && !kinds.has(m.kind)) continue;
      if (m.kind === 'finisher') {
        const loser = this.other(f);
        if (this.phase !== 'finish' || loser.state !== 'dizzy' || !f.grounded) continue;
      } else if (m.stance === 'any') { if (stance === 'air') continue; }
      else if (m.kind === 'throw') { if (stance === 'air') continue; }
      else if (m.stance !== stance) continue;
      if (this.phase === 'finish' && m.kind === 'super') continue;
      if (m.meterCost && f.meter < m.meterCost) continue;
      if (p.dir === 6 && dir !== 6) continue;
      if (p.dir === 4 && dir !== 4) continue;
      const bit = inp.recent(p.buttons);
      if (!bit) continue;
      if (p.motion.length && !inp.motion(p.motion, f.facing)) continue;
      const strong = bit === p.strong;
      const mv = strong ? r.strong : m;
      if (mv.projectile?.max && this.projectiles.filter((q) => q.owner === f.id && !q.dead && q.def.kind === mv.projectile!.kind).length >= mv.projectile.max) continue;
      inp.consume(bit);
      this.start(f, mv);
      return true;
    }
    return false;
  }

  start(f: Fighter, m: MoveDef) {
    this.turn(f);
    m = f.dealt(m);
    f.contact = 0;
    f.hitWindows = 0;
    f.armorLeft = m.armor?.hits ?? 0;
    if (f.grounded) { f.crouching = m.stance === 'crouch'; f.vx = 0; }
    else f.airUsed = true;
    if (m.kind === 'finisher') { this.beginScript(f, m); this.setPhase('finisher'); this.events.push({ type: 'finisher', who: f.id, move: m.id }); return; }
    f.set('attack');
    f.move = m;
    if (m.meterCost) f.meter -= m.meterCost;
    if (m.kind === 'super') {
      this.freeze = common.superFreeze;
      this.freezeOwner = f.id;
      this.events.push({ type: 'super', who: f.id, move: m.id });
    } else if (m.kind === 'special') this.events.push({ type: 'special', who: f.id, move: m.id });
  }

  private attack(f: Fighter, o: Fighter) {
    const m = f.move!;
    if (m.invuln && f.t >= m.invuln[0] && f.t <= m.invuln[1]) f.invuln = Math.max(f.invuln, 2);
    if (f.t === Math.max(1, m.startup - 2) && m.kind !== 'throw' && !m.counter) this.events.push({ type: 'whiff', who: f.id, move: m.id, power: m.power, fx: m.fx ?? '' });

    let moved = false;
    for (const s of m.motion ?? []) {
      if (f.t < s.from || f.t > s.to) continue;
      if (s.vx !== undefined) { f.vx = s.vx * f.facing; moved = true; }
      if (s.vy !== undefined) { f.vy = s.vy; if (f.y <= 0) f.y = 0.001; }
    }
    if (!moved && f.grounded) f.vx *= 0.8;

    if (m.teleport && f.t === m.teleport.at) {
      const tp = m.teleport, x0 = f.x;
      f.x = tp.behind !== undefined ? o.x + (f.x < o.x ? 1 : -1) * tp.behind : f.x + (tp.by ?? 0) * f.facing;
      f.x = clamp(f.x, -common.stageHalfWidth, common.stageHalfWidth);
      // An der Wand ist hinter dem Gegner kein Platz: dann davor auftauchen
      if (tp.behind !== undefined && Math.abs(f.x - o.x) < 0.5) f.x = o.x - Math.sign(o.x) * tp.behind;
      f.facing = f.x < o.x ? 1 : -1;
      this.events.push({ type: 'teleport', who: f.id, x0, x1: f.x });
    }

    const p = m.projectile;
    if (p && f.t === p.at) {
      this.spawn(f, m, p);
      // Die geworfene Karte ist weg, die nächste liegt oben. Der Joker mischt das Blatt neu.
      if (p.card !== undefined) { if (p.card >= f.def.deck!.cards.length) f.landed = 0; else this.draw(f, 1); }
    }
    if (m.draw && f.t === m.draw.at) this.draw(f, m.draw.by);

    if ((m.kind === 'throw' || m.grab) && f.t > m.startup && f.t <= m.startup + m.active && this.tryThrow(f, o, m)) return;

    // Abbrüche nach Kontakt: Folgeschläge, dann Spezialattacken und Super
    const last = f.windows().reduce((a, w) => Math.max(a, w.to), m.startup + m.active);
    if (f.contact && f.t <= last + 13) {
      if (m.next) for (const [key, id] of Object.entries(m.next)) {
        const bit = B[key as keyof typeof B];
        if (f.input.recent(bit) !== bit) continue;
        // Spezialeingaben haben Vorrang vor Folgeschlägen mit demselben Knopf
        if (this.trySpecial(f, m)) return;
        const n = f.moves.byId.get(id);
        if (!n) throw new Error(`${f.def.id}: Folgeschlag ${id} fehlt`);
        f.input.consume(bit);
        this.start(f, n.def);
        return;
      }
      if (this.trySpecial(f, m)) return;
    }

    if (f.t >= f.total && f.grounded) { f.vx = 0; f.crouching = m.stance === 'crouch' && f.input.held(B.D); this.toNeutral(f); }
    else if (f.t >= f.total && m.stance === 'air') { const keep = f.vx; f.set('air'); f.vx = keep; }
  }

  /** Blättert im Kartenblatt weiter */
  private draw(f: Fighter, by: number) {
    const n = f.def.deck?.cards.length;
    if (!n) return;
    f.card = (f.card + by) % n;
    this.events.push({ type: 'card', who: f.id, card: f.top });
  }

  private trySpecial(f: Fighter, m: MoveDef) {
    if (!m.cancel || !f.grounded) return false;
    return this.tryMoves(f, 'stand', new Set(m.cancel.filter((c) => c !== 'normal' && c !== 'jump')));
  }

  // ---------------------------------------------------------------- Würfe und Szenen

  private tryThrow(f: Fighter, o: Fighter, m: MoveDef): boolean {
    const ok = o.grounded && o.invuln <= 0 && (o.free || o.state === 'attack' || o.state === 'dashF' || o.state === 'land' || o.state === 'dizzy');
    if (!ok || Math.abs(o.x - f.x) > (m.range ?? 1)) return false;
    this.events.push({ type: 'throw', who: f.id });
    this.beginScript(f, m.onHit ? f.moves.byId.get(m.onHit)!.def : m);
    return true;
  }

  private beginScript(f: Fighter, m: MoveDef) {
    const o = this.other(f);
    f.contact = 0;
    f.set('script');
    f.move = m;
    f.vx = f.vy = 0;
    f.y = Math.max(0, f.y);
    o.set('held');
    o.vx = o.vy = 0;
    o.stop = 0;
    o.crouching = false;
    o.facing = -f.facing as 1 | -1;
    o.input.consume(B.TH);
  }

  private script(f: Fighter, o: Fighter) {
    const m = f.move!, s = m.script!;
    // Griff lösen
    if (m.kind === 'throw' && f.t <= common.throwBreakWindow && o.input.recent(B.TH, 3)) {
      this.events.push({ type: 'throwBreak', x: (f.x + o.x) / 2, y: 1.3 });
      for (const [p, q] of [[f, o], [o, f]]) { p.set('blockstun'); p.stun = 16; p.vx = 5 * Math.sign(p.x - q.x || -p.facing); p.crouching = false; }
      o.input.consumeAll();
      return;
    }
    for (const step of s.motion ?? []) if (f.t >= step.from && f.t <= step.to && step.vx !== undefined) f.x += step.vx * TICK * f.facing;

    if (o.state === 'held') {
      const [fwd, up, rot] = sample(s.carry, f.t);
      let x = f.x + fwd * f.facing;
      if (f.t < 10) x = o.x + (x - o.x) * 0.35; // sanft in Position ziehen
      const lim = common.stageHalfWidth;
      if (Math.abs(x) > lim) { f.x += Math.sign(x) * (lim - Math.abs(x)); x = Math.sign(x) * lim; }
      o.x = x; o.y = up; o.tilt = rot;
      const v = [...(s.victim ?? [])].reverse().find(([t]) => f.t >= t);
      if (v && o.victimClip !== v[1]) { o.victimClip = v[1]; o.victimT = 0; }
      o.victimT++;
    }

    for (const h of s.hits) {
      if (h.t !== f.t) continue;
      const dmg = this.damage(o, h.damage);
      this.events.push({ type: 'hit', who: o.id, x: o.x, y: o.y + 1.15, power: h.power, fx: h.fx ?? '', area: h.area, damage: dmg, combo: o.combo });
      o.hitArea = h.area; o.hitPower = h.power; o.victimT = 0;
      f.stop = o.stop = h.power >= 3 ? 10 : 4;
    }
    if (f.t === s.release) {
      const dir = s.swap ? -f.facing : f.facing;
      o.launched(s.launch[0] * f.facing, s.launch[1]);
      o.facing = -dir as 1 | -1;
      o.hardDown = true;
      o.juggle = common.maxJuggle;
      if (o.hp <= 0) this.depleted(o);
    }
    if (f.t >= s.len) {
      if (s.swap) f.facing = -f.facing as 1 | -1;
      f.set('idle');
    }
  }

  // ---------------------------------------------------------------- Bewegung

  private turn(f: Fighter) {
    const o = this.other(f);
    if (Math.abs(o.x - f.x) > 0.05) f.facing = o.x > f.x ? 1 : -1;
  }

  private facing() { for (const f of this.f) if (f.free) this.turn(f); }

  private physics(f: Fighter) {
    if (f.stop > 0 || f.state === 'held') return;
    f.x += f.vx * TICK;
    const g = f.stunned ? common.gravity * (1 + f.juggle * common.juggleGravityPerHit) : f.def.stats.gravity;
    if (f.y > 0 || f.vy > 0) {
      f.y += f.vy * TICK;
      const lifting = f.state === 'attack' && f.move?.motion?.some((s) => s.vy !== undefined && f.t >= s.from && f.t < s.to);
      if (!lifting) f.vy -= g * TICK;
      if (f.y <= 0 && f.vy <= 0) this.land(f);
    }
    const lim = common.stageHalfWidth;
    f.x = clamp(f.x, -lim, lim);
  }

  private land(f: Fighter) {
    const v = f.vy;
    f.y = 0; f.vy = 0;
    if (f.state === 'launched') {
      this.events.push({ type: 'slam', who: f.id, x: f.x, power: v < -9 ? 3 : 2 });
      f.set('down');
      return;
    }
    if (f.state === 'air' || (f.state === 'attack' && (f.move?.airborne || f.move?.stance === 'air'))) {
      const sp = f.move?.kind === 'special';
      const lag = f.move?.landing ?? (sp ? 12 : common.landing);
      f.vx = 0;
      f.set('land');
      f.stun = lag;
      f.crouching = false;
      this.turn(f);
      this.events.push({ type: 'land', who: f.id });
    }
  }

  /** Kämpfer schieben sich auseinander, bleiben in der Arena und im Bild */
  private separate() {
    const [a, b] = this.f;
    const lim = common.stageHalfWidth;
    const solid = (f: Fighter) => f.state !== 'held' && f.state !== 'down' && f.state !== 'ko' && f.state !== 'script' && f.state !== 'getup';
    if (solid(a) && solid(b)) {
      const pa = a.pushbox(), pb = b.pushbox();
      const min = (pa.w + pb.w) / 2;
      const vertical = Math.abs(pa.y - pb.y) < (pa.h + pb.h) / 2 * 0.72;
      const dx = b.x - a.x;
      if (vertical && Math.abs(dx) < min) {
        const s = dx === 0 ? (a.facing > 0 ? 1 : -1) : Math.sign(dx);
        const push = (min - Math.abs(dx)) / 2;
        a.x -= s * push; b.x += s * push;
        // An der Wand übernimmt der andere den ganzen Weg
        if (Math.abs(a.x) > lim) { b.x += Math.sign(a.x) * (lim - Math.abs(a.x)); a.x = Math.sign(a.x) * lim; }
        if (Math.abs(b.x) > lim) { a.x += Math.sign(b.x) * (lim - Math.abs(b.x)); b.x = Math.sign(b.x) * lim; }
      }
    }
    const d = b.x - a.x, max = common.maxSeparation;
    if (Math.abs(d) > max) {
      const over = Math.abs(d) - max, s = Math.sign(d);
      const am = a.vx * -s > 0, bm = b.vx * s > 0;
      if (am && !bm) a.x += s * over; else if (bm && !am) b.x -= s * over;
      else { a.x += (s * over) / 2; b.x -= (s * over) / 2; }
    }
  }

  // ---------------------------------------------------------------- Geschosse

  private spawn(f: Fighter, m: MoveDef, p: ProjectileDef) {
    const { damage, chip, hitstun, blockstun, hitstop, guard, area, push, pushBlock, launch, knockdown, power, fx } = m;
    const q: Projectile = {
      id: this.nextId++, owner: f.id, def: p,
      props: { damage, chip, hitstun, blockstun, hitstop, guard, area, push, pushBlock, launch, knockdown, power, fx, ...stripped(p) },
      x: f.x + p.x * f.facing, y: f.y + p.y, vx: p.vx * f.facing, vy: p.vy ?? 0,
      life: p.life, hits: p.hits ?? 1, cool: 0, dead: false,
    };
    this.projectiles.push(q);
    this.events.push({ type: 'projectile', who: f.id, id: q.id, kind: p.kind });
  }

  private updateProjectiles() {
    for (const p of this.projectiles) {
      if (this.f[p.owner].stop > 0 && p.cool > 0) { p.cool--; continue; }
      if (p.cool > 0) p.cool--;
      p.x += p.vx * TICK; p.y += p.vy * TICK;
      if (p.def.gravity) p.vy -= p.def.gravity * TICK;
      if (--p.life <= 0 || Math.abs(p.x) > common.stageHalfWidth + 2.5 || p.y < 0) this.endProjectile(p, false);
    }
    for (const p of this.projectiles) for (const q of this.projectiles) {
      if (p.dead || q.dead || p.owner >= q.owner) continue;
      if (overlap(pbox(p), pbox(q))) { this.endProjectile(p, true); this.endProjectile(q, true); }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  private endProjectile(p: Projectile, hit: boolean) {
    if (p.dead) return;
    p.dead = true;
    this.events.push({ type: 'projectileEnd', id: p.id, x: p.x, y: p.y, kind: p.def.kind, hit, card: p.def.card });
  }

  // ---------------------------------------------------------------- Treffer

  private resolveHits() {
    // Erst sammeln, dann anwenden: gleichzeitige Treffer zählen für beide
    const found: { att: Fighter; def: Fighter; props: HitProps; at: { x: number; y: number }; win: number }[] = [];
    for (const att of this.f) {
      const def = this.other(att);
      if (att.stop > 0) continue;
      outer: for (const h of att.activeHits()) for (const hb of def.hurtboxes()) {
        const at = overlap(h.box, hb);
        if (!at) continue;
        found.push({ att, def, props: { ...att.move!, ...h.win }, at, win: h.i });
        break outer;
      }
    }
    for (const c of found) {
      const r = this.applyHit(c.att, c.def, c.props, c.at, c.att.move!);
      if (r) { c.att.hitWindows |= 1 << c.win; if (r !== 3) c.att.contact = r; }
    }
    for (const p of this.projectiles) {
      if (p.dead || p.cool > 0) continue;
      const def = this.f[(1 - p.owner) as 0 | 1];
      for (const hb of def.hurtboxes()) {
        const at = overlap(pbox(p), hb);
        if (!at) continue;
        const r = this.applyHit(this.f[p.owner], def, p.props, at, null, (Math.sign(p.vx) || (def.x < p.x ? -1 : 1)) as 1 | -1);
        if (r === 3) { // Konter wirft das Geschoss zurück
          p.owner = def.id; p.vx = -p.vx * 1.25 || def.facing * 5; p.vy = p.def.gravity ? 3 : 0; p.life = Math.max(p.life, 70); p.cool = 4;
        } else if (r) {
          const own = this.f[p.owner], c = p.def.card;
          if (r === 1 && c !== undefined && own.def.deck && c < own.def.deck.cards.length && own.top === own.card) {
            own.landed |= 1 << c;
            if (own.top !== own.card) this.events.push({ type: 'card', who: own.id, card: own.top });
          }
          p.hits--; p.cool = 8; if (p.hits <= 0) this.endProjectile(p, true); }
        break;
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  private damage(def: Fighter, base: number) {
    const sc = common.comboScaling;
    const k = Math.max(common.minScaling, sc[Math.min(def.combo, sc.length - 1)]);
    const dmg = Math.max(1, base * k);
    def.combo++;
    def.comboDamage += dmg;
    def.hp = Math.max(0, def.hp - dmg);
    const att = this.other(def);
    att.gainMeter(dmg * 0.11);
    def.gainMeter(dmg * common.hurtMeterGain);
    return dmg;
  }

  /** Ergebnis: 0 daneben, 1 Treffer, 2 geblockt, 3 gekontert */
  private applyHit(att: Fighter, def: Fighter, h: HitProps, at: { x: number; y: number }, move: MoveDef | null, dir: 1 | -1 = att.facing): 0 | 1 | 2 | 3 {
    if (def.invuln > 0 || ['down', 'getup', 'script', 'held', 'ko', 'win', 'intro'].includes(def.state)) return 0;
    if (this.phase !== 'fight' && this.phase !== 'finish') return 0;
    if (def.state === 'launched' && def.juggle >= common.maxJuggle) return 0;
    const fx = h.fx ?? '';

    const dm = def.state === 'attack' ? def.move : null;
    if (dm?.counter && def.t >= dm.counter.from && def.t <= dm.counter.to && h.guard !== 'none') {
      this.events.push({ type: 'counter', who: def.id, x: at.x, y: at.y, reflect: !move });
      if (!move) { def.stop = 6; return 3; }
      att.stop = 22;
      const n = def.moves.byId.get(dm.counter.into)!;
      this.start(def, n.def);
      def.invuln = 12;
      def.stop = 8;
      return 3;
    }
    if (dm?.armor && def.armorLeft > 0 && def.t >= dm.armor.from && def.t <= dm.armor.to && h.guard !== 'none') {
      def.armorLeft--;
      def.hp = Math.max(1, def.hp - h.damage * 0.5);
      def.stop = att.stop = h.hitstop;
      this.events.push({ type: 'armor', who: def.id, x: at.x, y: at.y });
      return 2;
    }

    const guarding = def.state === 'block' || def.state === 'blockstun' || (def.free && def.input.held(B.BL));
    if (guarding && h.guard !== 'none' && !(h.guard === 'low' && !def.crouching) && !(h.guard === 'overhead' && def.crouching)) {
      const chip = h.damage * (h.chip ?? 0);
      if (chip) def.hp = Math.max(1, def.hp - chip);
      const crouch = def.crouching;
      def.set('blockstun');
      def.crouching = crouch;
      def.stun = h.blockstun;
      this.push(att, def, (h.pushBlock ?? h.push * 1.15), dir, move);
      def.stop = att.stop = move ? Math.max(3, Math.round(h.hitstop * 0.7)) : 0;
      if (!move) { def.stop = 5; att.stop = 0; }
      att.gainMeter(common.blockMeterGain + (move?.meterGain ?? 0) * 0.5);
      def.gainMeter(common.blockMeterGain);
      this.events.push({ type: 'block', who: def.id, x: at.x, y: at.y, power: h.power, fx });
      return 2;
    }

    // Unterbrochener Angriff: etwas mehr Schaden und Betäubung
    const counterHit = def.state === 'attack' && def.move!.kind !== 'throw' && def.t <= def.move!.startup;
    const wasAir = !def.grounded || def.state === 'launched';
    const dmg = this.damage(def, h.damage * (counterHit ? 1.15 : 1));
    if (move?.meterGain) att.gainMeter(move.meterGain);
    def.hitArea = h.area;
    def.hitPower = h.power;
    def.stop = h.hitstop;
    att.stop = move ? h.hitstop : att.stop;
    this.events.push({ type: 'hit', who: def.id, x: at.x, y: at.y, power: h.power, fx, area: h.area, damage: dmg, combo: def.combo, counter: counterHit });

    if (move?.onHit && def.hp > 0) {
      const n = att.moves.byId.get(move.onHit)!;
      att.y = 0;
      this.beginScript(att, n.def);
      att.stop = def.stop = h.hitstop;
      return 1;
    }

    const w = def.def.stats.weight;
    const dead = def.hp <= 0 && !this.opt.training;
    if (h.launch || h.knockdown || wasAir || dead) {
      const l = h.launch ?? (wasAir ? [h.push * 0.75, 4.4] : [h.push * 0.7, 3.4]);
      def.juggle++;
      const up = dead && !h.launch ? Math.max(l[1], 5) : l[1];
      const k = wasAir && h.launch ? 0.82 : 1;
      def.launched(l[0] * dir * w, up * k * Math.sqrt(w));
      def.hardDown = !!h.knockdown;
    } else {
      const crouch = def.crouching;
      def.set('hitstun');
      def.crouching = crouch;
      def.stun = h.hitstun + (counterHit ? 4 : 0);
      this.push(att, def, h.push * w, dir, move);
    }
    def.facing = -dir as 1 | -1;
    if (dead) this.depleted(def);
    return 1;
  }

  /** Rückstoß. Steht der Getroffene an der Wand, rutscht der Angreifer zurück. */
  private push(att: Fighter, def: Fighter, v: number, dir: number, move: MoveDef | null) {
    const wall = Math.abs(def.x) > common.stageHalfWidth - 0.35 && Math.sign(def.x) === dir;
    def.vx = v * dir;
    if (wall && move && att.grounded) att.x -= dir * v * 0.1;
  }
}

declare module './fighter' { interface Fighter { launched(vx: number, vy: number): void; launchFrom(o: Fighter, vx: number, vy: number): void } }
Fighter.prototype.launched = function (vx, vy) {
  this.set('launched');
  this.vx = vx; this.vy = vy;
  this.y = Math.max(this.y, 0.02);
  this.crouching = false;
};
Fighter.prototype.launchFrom = function (o, vx, vy) { this.launched(vx * Math.sign(this.x - o.x || 1), vy); };

function pbox(p: Projectile): Box { return { x: p.x, y: p.y, w: p.def.w, h: p.def.h }; }

const PROPS = ['damage', 'chip', 'hitstun', 'blockstun', 'hitstop', 'guard', 'area', 'push', 'pushBlock', 'launch', 'knockdown', 'power', 'fx'] as const;
function stripped(p: ProjectileDef): Partial<HitProps> {
  const o: Record<string, unknown> = {};
  for (const k of PROPS) if (p[k] !== undefined) o[k] = p[k];
  return o as Partial<HitProps>;
}

/** Lineare Interpolation einer Tabelle [tick, a, b, c] */
export function sample(rows: [number, number, number, number][], t: number): [number, number, number] {
  let i = 0;
  while (i < rows.length - 1 && rows[i + 1][0] <= t) i++;
  const a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)];
  const k = a === b ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}
