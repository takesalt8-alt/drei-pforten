/** Datentypen der Kampflogik. Kein Three.js, kein DOM: läuft auch im Test und im KI-Duell. */

export const TICK = 1 / 60;

/** Tasten als Bitmaske. Richtungen sind absolut (links/rechts am Bildschirm). */
export const B = {
  U: 1, D: 2, L: 4, R: 8,
  LP: 16, HP: 32, LK: 64, HK: 128,
  BL: 256, TH: 512, SU: 1024,
} as const;
export const ATTACK_BITS = B.LP | B.HP | B.LK | B.HK | B.TH | B.SU;

/** Rechteck relativ zum Kämpfer: x nach vorn, y nach oben, jeweils die Mitte. Meter. */
export interface Box { x: number; y: number; w: number; h: number }

export type Guard = 'mid' | 'low' | 'overhead' | 'none';
export type HitArea = 'head' | 'body' | 'legs';

export interface HitProps {
  damage: number;
  /** Schaden auf Block (Anteil von damage, 0..1) */
  chip?: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  guard: Guard;
  area: HitArea;
  /** Rückstoß in m/s auf Treffer und Block */
  push: number;
  pushBlock?: number;
  /** Schleudert hoch: [vor, hoch] in m/s */
  launch?: [number, number];
  /** Wirft am Boden um */
  knockdown?: boolean;
  /** Stärke für Effekte und Trefferanimation: 1 leicht, 2 schwer, 3 gewaltig */
  power: 1 | 2 | 3;
  /** Effektart: Faustschlag, Glut, Strom, Klang ... */
  fx?: string;
}

/** Ein aktives Trefferfenster. Trifft höchstens einmal. Werte überschreiben die des Moves. */
export interface HitWindow extends Partial<HitProps> { from: number; to: number; box?: Box }

export interface MotionStep {
  from: number; to: number;
  /** Geschwindigkeit nach vorn / oben in m/s */
  vx?: number; vy?: number;
}

export interface ProjectileDef extends Partial<HitProps> {
  /** Tick des Moves, in dem es entsteht */
  at: number;
  x: number; y: number;
  w: number; h: number;
  vx: number; vy?: number; gravity?: number;
  life: number;
  kind: string;
  /** Mehrere Treffer hintereinander */
  hits?: number;
  /** Höchstens so viele gleichzeitig pro Kämpfer */
  max?: number;
  /** Welche Karte des Blatts das ist. Setzt der Kampfkern beim Austeilen. */
  card?: number;
}

/** Festes Zusammenspiel zweier Figuren: Wurf, Super-Treffer, Finisher. */
export interface ScriptDef {
  len: number;
  /** Position des Opfers relativ zum Angreifer: [tick, vor, hoch, drehung°] */
  carry: [number, number, number, number][];
  /** Treffer: damage, Wirkung */
  hits: { t: number; damage: number; power: 1 | 2 | 3; area: HitArea; fx?: string }[];
  /** Tick, an dem das Opfer losgelassen wird */
  release: number;
  launch: [number, number];
  /** Bewegung des Angreifers */
  motion?: MotionStep[];
  /** Seitenwechsel am Ende (Rückwurf) */
  swap?: boolean;
  /** Haltung des Opfers über die Zeit: [tick, clip] */
  victim?: [number, string][];
}

export interface MoveDef extends HitProps {
  id: string;
  name: string;
  /** Anzeige und Erkennung, z. B. "236P", "2HK", "LP", "SU" */
  input: string;
  kind: 'normal' | 'special' | 'super' | 'throw' | 'script' | 'finisher';
  stance: 'stand' | 'crouch' | 'air' | 'any';
  startup: number;
  active: number;
  recovery: number;
  box: Box;
  windows?: HitWindow[];
  /** Getroffene Gliedmaße während des Moves (zusätzliche Hurtbox) */
  limb?: Box;
  /** So weit lehnt sich der Körper beim Angriff vor (Meter). Schreibt tools/reach.ts aus der Animation. */
  lean?: number;
  motion?: MotionStep[];
  /** Folgeschläge bei Kontakt: Taste -> Move */
  next?: Record<string, string>;
  /** Bei Kontakt abbrechbar in diese Arten */
  cancel?: ('normal' | 'special' | 'super' | 'jump')[];
  meterGain?: number;
  meterCost?: number;
  projectile?: ProjectileDef;
  invuln?: [number, number];
  /** Steckt so viele Treffer ein, ohne unterbrochen zu werden */
  armor?: { from: number; to: number; hits: number };
  /** Konterfenster: löst bei Treffer den Move `into` aus */
  counter?: { from: number; to: number; into: string };
  /** Versetzt den Kämpfer: hinter den Gegner oder um eine Strecke */
  teleport?: { at: number; behind?: number; by?: number };
  /** Bei Treffer (nicht Block) in diesen Script-Move wechseln */
  onHit?: string;
  script?: ScriptDef;
  /** Reichweite für Würfe */
  range?: number;
  /** Befehlswurf: greift wie ein Wurf, ist nicht blockbar und nicht zu lösen */
  grab?: boolean;
  /** Abweichende Werte bei der schweren Taste */
  strong?: Partial<MoveDef>;
  /** Wirkt wie die oberste Karte des Blatts und deckt danach die nächste auf */
  card?: boolean;
  /** Blättert in Tick `at` um `by` Karten weiter */
  draw?: { at: number; by: number };
  /** Schwere Variante: nimmt bei Karten die Flugbahn `heavy` */
  heavy?: boolean;
  /** Kurze Beschreibung für die Move-Liste */
  hint?: string;
  anim?: string;
  sound?: string;
  /** Bleibt in der Luft bis zur Landung aktiv */
  airborne?: boolean;
  /** Ticks Erholung nach der Landung */
  landing?: number;
}

export interface FighterStats {
  health: number;
  walkF: number; walkB: number;
  jumpV: number; jumpX: number; gravity: number;
  dashF: { ticks: number; dist: number };
  dashB: { ticks: number; dist: number; invuln: [number, number] };
  width: number; height: number; crouch: number;
  /** Multiplikator auf Rückstoß: schwere Figuren kleiner */
  weight: number;
}

/** Eine Karte im Blatt: Name, Zeichen, Farbe und was sie an einem Karten-Move ändert */
export interface CardDef {
  name: string; symbol: string; color: string;
  hit: Partial<HitProps>;
  /** Flugbahn für die leichte und die schwere Taste */
  light: Partial<ProjectileDef>; heavy: Partial<ProjectileDef>;
}
/** Blatt eines Kartenkämpfers. Hat jede Karte einmal getroffen, liegt der Joker oben. */
export interface DeckDef { cards: CardDef[]; joker: CardDef }

export interface FighterDef {
  id: string;
  name: string;
  title: string;
  style: string;
  story: string;
  quote: string; /** Schlusstext im Arcade-Modus */ ending: string;
  color: string;
  accent: string;
  stats: FighterStats;
  moves: MoveDef[];
  deck?: DeckDef;
  /** `keep`: Abstand, den die KI am liebsten hält */
  ai: { range: number; keep?: number; aggression: number; projectile: number; combos: string[][] };
}

export type FState =
  | 'idle' | 'walkF' | 'walkB' | 'crouch' | 'prejump' | 'air' | 'land'
  | 'dashF' | 'dashB' | 'attack' | 'block' | 'blockstun' | 'hitstun'
  | 'launched' | 'down' | 'getup' | 'script' | 'held' | 'dizzy' | 'ko' | 'win' | 'intro';

export type SimEvent =
  | { type: 'hit'; who: 0 | 1; x: number; y: number; power: number; fx: string; area: HitArea; damage: number; combo: number; counter?: boolean }
  | { type: 'block'; who: 0 | 1; x: number; y: number; power: number; fx: string }
  | { type: 'armor'; who: 0 | 1; x: number; y: number }
  | { type: 'counter'; who: 0 | 1; x: number; y: number; reflect?: boolean }
  | { type: 'whiff'; who: 0 | 1; move: string; power: number; fx: string }
  | { type: 'special'; who: 0 | 1; move: string }
  | { type: 'super'; who: 0 | 1; move: string }
  | { type: 'finisher'; who: 0 | 1; move: string }
  | { type: 'projectile'; who: 0 | 1; id: number; kind: string }
  | { type: 'projectileEnd'; id: number; x: number; y: number; kind: string; hit: boolean; card?: number }
  | { type: 'card'; who: 0 | 1; card: number }
  | { type: 'teleport'; who: 0 | 1; x0: number; x1: number }
  | { type: 'throw'; who: 0 | 1 } | { type: 'throwBreak'; x: number; y: number }
  | { type: 'jump' | 'land' | 'dash' | 'step'; who: 0 | 1 }
  | { type: 'slam'; who: 0 | 1; x: number; power: number }
  | { type: 'comboEnd'; who: 0 | 1; hits: number; damage: number }
  | { type: 'ko'; who: 0 | 1 } | { type: 'round'; n: number } | { type: 'fight' }
  | { type: 'timeup' } | { type: 'finishHim'; who: 0 | 1 } | { type: 'roundWon'; who: 0 | 1 | -1 }
  | { type: 'matchEnd'; who: 0 | 1 };
