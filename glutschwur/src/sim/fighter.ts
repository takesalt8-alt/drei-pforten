import common from '../data/common.json';
import { InputBuffer, parsePattern, type Pattern } from './input';
import type { Box, CardDef, FighterDef, FState, HitArea, HitWindow, MoveDef } from './types';

export interface Resolved { def: MoveDef; strong: MoveDef; pattern: Pattern | null; order: number }

/** Bereitet die Moves einer Figur auf: Muster lesen, schwere Variante zusammenführen, sortieren. */
export function resolveMoves(def: FighterDef): { byId: Map<string, Resolved>; list: Resolved[] } {
  const byId = new Map<string, Resolved>();
  const rank = { super: 0, finisher: 0, special: 1, throw: 2, normal: 3, script: 9 } as const;
  const list = def.moves.map((m) => {
    const pattern = parsePattern(m);
    const r: Resolved = {
      def: m,
      strong: m.strong ? { ...m, ...m.strong } : m,
      pattern,
      order: rank[m.kind] * 100 - (pattern ? pattern.motion.length * 10 + (pattern.dir ? 5 : 0) : 0),
    };
    byId.set(m.id, r);
    return r;
  });
  list.sort((a, b) => a.order - b.order);
  return { byId, list };
}

/** Zustand eines Kämpfers. Nur Daten und kleine Abfragen, die Regeln stehen in match.ts. */
export class Fighter {
  readonly input = new InputBuffer();
  readonly moves: ReturnType<typeof resolveMoves>;
  hp: number;
  meter = 0;
  x = 0; y = 0; vx = 0; vy = 0;
  facing: 1 | -1 = 1;
  state: FState = 'idle';
  /** Ticks im aktuellen Zustand */
  t = 0;
  move: MoveDef | null = null;
  /** Zähler, damit die Grafik neue Moves auch bei gleicher id erkennt */
  serial = 0;
  /** 0 nichts, 1 getroffen, 2 geblockt */
  contact = 0;
  hitWindows = 0;
  stop = 0;
  stun = 0;
  crouching = false;
  juggle = 0;
  combo = 0;
  comboDamage = 0;
  invuln = 0;
  armorLeft = 0;
  airUsed = false;
  jumpDir = 0;
  hardDown = false;
  tilt = 0;
  victimClip = '';
  victimT = 0;
  hitArea: HitArea = 'body';
  hitPower = 1;
  rounds = 0;
  finishPending = false;
  /** Kartenblatt: aufgedeckte Karte und welche schon getroffen haben (Bitmaske) */
  card = 0;
  landed = 0;
  /** Angezeigter roter Restbalken */
  lagHp: number;

  constructor(readonly id: 0 | 1, readonly def: FighterDef) {
    this.moves = resolveMoves(def);
    this.hp = this.lagHp = def.stats.health;
  }

  resetRound(x: number, facing: 1 | -1) {
    this.hp = this.lagHp = this.def.stats.health;
    this.x = x; this.y = 0; this.vx = this.vy = 0;
    this.facing = facing;
    this.stop = this.stun = this.juggle = this.combo = this.comboDamage = this.invuln = 0;
    this.crouching = this.finishPending = this.airUsed = false;
    this.tilt = 0;
    this.card = this.landed = 0;
    this.move = null;
    this.set('idle');
    this.input.clear();
  }

  set(s: FState) {
    this.state = s;
    this.t = 0;
    this.serial++;
    if (s !== 'attack' && s !== 'script') this.move = null;
  }

  /** Oberste Karte. Nach je einem Treffer mit allen Karten ist es der Joker (Index hinter der letzten Karte). */
  get top() { const n = this.def.deck?.cards.length ?? 0; return n && this.landed === (1 << n) - 1 ? n : this.card; }
  cardDef(i: number): CardDef { const d = this.def.deck!; return d.cards[i] ?? d.joker; }
  /** Karten-Move mit den Werten der obersten Karte */
  dealt(m: MoveDef): MoveDef {
    if (!m.card || !this.def.deck || !m.projectile) return m;
    const i = this.top, c = this.cardDef(i);
    return { ...m, ...c.hit, projectile: { ...m.projectile, ...(m.heavy ? c.heavy : c.light), ...(m.stance === 'air' ? { x: m.projectile.x, y: m.projectile.y, vx: m.projectile.vx, vy: m.projectile.vy, gravity: 0 } : {}), card: i } };
  }

  /** Steht am Boden und darf handeln */
  get free() {
    return this.state === 'idle' || this.state === 'walkF' || this.state === 'walkB' || this.state === 'crouch' || this.state === 'block';
  }
  get grounded() { return this.y <= 0.0001; }
  get stunned() { return this.state === 'hitstun' || this.state === 'launched'; }
  get total() { const m = this.move; return m ? m.startup + m.active + m.recovery : 0; }

  windows(m = this.move): HitWindow[] {
    if (!m) return [];
    if (m.windows) return m.windows;
    if (m.box.w === 0 || m.active === 0) return [];
    return [{ from: m.startup + 1, to: m.startup + m.active }];
  }

  /** Aktive Trefferfenster in diesem Tick, die noch nicht getroffen haben */
  activeHits(): { i: number; win: HitWindow; box: Box }[] {
    if (this.state !== 'attack' || !this.move) return [];
    if (this.move.kind === 'throw') return [];
    const out: { i: number; win: HitWindow; box: Box }[] = [];
    this.windows().forEach((win, i) => {
      if (this.t >= win.from && this.t <= win.to && !(this.hitWindows & (1 << i)))
        out.push({ i, win, box: this.world(win.box ?? this.move!.box) });
    });
    return out;
  }

  world(b: Box): Box { return { x: this.x + b.x * this.facing, y: this.y + b.y, w: b.w, h: b.h }; }

  /** Vorlage des Oberkörpers in diesem Tick: wächst bis zum Treffer, geht danach zurück */
  get leanNow() {
    const m = this.move;
    if (this.state !== 'attack' || !m?.lean) return 0;
    const from = m.startup * 0.35, end = m.startup + m.active, back = end + m.recovery * 0.75;
    const k = this.t < m.startup ? (this.t - from) / (m.startup - from) : this.t <= end ? 1 : 1 - (this.t - end) / (back - end);
    return m.lean * Math.max(0, Math.min(1, k));
  }

  /** Verwundbare Flächen in Weltkoordinaten */
  hurtboxes(): Box[] {
    const { height: H, crouch: C } = this.def.stats;
    switch (this.state) {
      case 'down': case 'getup': case 'ko': case 'held': case 'script': case 'win': case 'intro': return [];
      case 'launched': return [this.world({ x: 0, y: 0.62, w: 0.95, h: 0.8 })];
      case 'air': case 'prejump':
        return [this.world({ x: 0, y: H * 0.62, w: 0.5, h: H * 0.72 })];
    }
    const out: Box[] = [], L = this.leanNow;
    const low = this.crouching || this.move?.stance === 'crouch';
    if (!this.grounded) out.push(this.world({ x: L, y: H * 0.62, w: 0.52, h: H * 0.72 }));
    else if (low) out.push(this.world({ x: 0.04 + L * 0.7, y: C / 2, w: 0.62, h: C }));
    else {
      out.push(this.world({ x: 0.05 + L, y: H * 0.9, w: 0.3, h: H * 0.2 }));
      out.push(this.world({ x: L, y: H * 0.62, w: 0.5, h: H * 0.36 }));
      out.push(this.world({ x: L * 0.45, y: H * 0.22, w: 0.52, h: H * 0.44 }));
    }
    // Ausgestreckte Gliedmaßen sind ebenfalls verwundbar, aber etwas kürzer als der Treffer reicht
    const m = this.move;
    if (this.state === 'attack' && m && m.box.w > 0 && this.t > m.startup && this.t <= m.startup + m.active + 6 && m.kind !== 'throw') {
      const b = m.limb ?? { x: m.box.x - m.box.w * 0.16, y: m.box.y, w: m.box.w * 0.62, h: m.box.h * 0.7 };
      out.push(this.world(b));
    }
    return out;
  }

  pushbox(): Box {
    const w = this.def.stats.width;
    const h = this.crouching ? this.def.stats.crouch : this.def.stats.height * 0.9;
    return { x: this.x, y: this.y + h / 2, w, h };
  }

  gainMeter(n: number) { this.meter = Math.min(common.maxMeter, this.meter + n); }
}

export function overlap(a: Box, b: Box): { x: number; y: number } | null {
  const l = Math.max(a.x - a.w / 2, b.x - b.w / 2), r = Math.min(a.x + a.w / 2, b.x + b.w / 2);
  const d = Math.max(a.y - a.h / 2, b.y - b.h / 2), u = Math.min(a.y + a.h / 2, b.y + b.h / 2);
  return l < r && d < u ? { x: (l + r) / 2, y: (d + u) / 2 } : null;
}
