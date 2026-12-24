import { B, ATTACK_BITS, type MoveDef } from './types';
import common from '../data/common.json';

const HIST = 64;

/** Zerlegte Eingabe eines Moves, z. B. "236P" -> motion [2,6], buttons LP|HP */
export interface Pattern { motion: number[]; dir: number; buttons: number; strong: number }

const BTN: Record<string, [number, number]> = {
  LP: [B.LP, 0], HP: [B.HP, 0], LK: [B.LK, 0], HK: [B.HK, 0],
  P: [B.LP | B.HP, B.HP], K: [B.LK | B.HK, B.HK], TH: [B.TH, 0], SU: [B.SU, 0],
};

const MOTIONS: Record<string, number[]> = {
  '236': [2, 6], '214': [2, 4], '22': [2, 5, 2], '46': [4, 6], '64': [6, 4], '41236': [4, 2, 6], '63214': [6, 2, 4],
};

export function parsePattern(move: MoveDef): Pattern | null {
  const m = /^(\d*)([A-Z]+)$/.exec(move.input);
  if (!m) return null; // Folgeschläge ("LP > LP") nur über `next`
  const b = BTN[m[2]];
  if (!b) return null;
  if (m[1].length >= 2) {
    const motion = MOTIONS[m[1]];
    if (!motion) throw new Error(`Unbekannte Tastenfolge ${m[1]} in ${move.id}`);
    return { motion, dir: 0, buttons: b[0], strong: b[1] };
  }
  return { motion: [], dir: m[1] ? +m[1] : 0, buttons: b[0], strong: b[1] };
}

/** Eingabepuffer eines Spielers. Richtungen werden relativ zur Blickrichtung gelesen. */
export class InputBuffer {
  cur = 0;
  prev = 0;
  private hist = new Uint16Array(HIST);
  private head = 0;
  /** Ticks seit dem letzten Drücken je Knopf */
  private age = new Map<number, number>();

  /** `frozen`: im Hitstop altern gedrückte Knöpfe nicht, damit Abbrüche leicht gelingen */
  push(mask: number, frozen = false) {
    this.prev = this.cur;
    this.cur = mask;
    this.head = (this.head + 1) % HIST;
    this.hist[this.head] = mask;
    for (let bit = B.LP; bit <= B.SU; bit <<= 1) {
      if (mask & bit && !(this.prev & bit)) this.age.set(bit, 0);
      else if (!frozen) this.age.set(bit, (this.age.get(bit) ?? 99) + 1);
    }
  }

  at(ago: number) { return this.hist[(this.head - ago + HIST) % HIST]; }

  static dir(mask: number, facing: number) {
    const f = facing > 0 ? B.R : B.L, b = facing > 0 ? B.L : B.R;
    const x = (mask & f ? 1 : 0) - (mask & b ? 1 : 0);
    const y = (mask & B.U ? 1 : 0) - (mask & B.D ? 1 : 0);
    return 5 + x + y * 3;
  }

  held(bit: number) { return (this.cur & bit) !== 0; }
  pressedNow(bit: number) { return (this.cur & bit) !== 0 && !(this.prev & bit); }

  /** Zuletzt gedrückter Knopf aus `buttons` innerhalb des Puffers, sonst 0 */
  recent(buttons: number, within: number = common.inputBuffer): number {
    let best = 0, bestAge = within + 1;
    for (let bit = B.LP; bit <= B.SU; bit <<= 1) {
      if (!(buttons & bit)) continue;
      const a = this.age.get(bit) ?? 99;
      if (a < bestAge) { best = bit; bestAge = a; }
    }
    return best;
  }

  consume(bit: number) { this.age.set(bit, 99); }
  consumeAll() { for (let b = B.LP; b <= B.SU; b <<= 1) this.age.set(b, 99); }

  /** Prüft eine Richtungsfolge rückwärts ab dem Knopfdruck. Schräge Zwischenschritte sind egal. */
  motion(steps: number[], facing: number): boolean {
    const W = common.motionWindow;
    let ago = 0;
    for (let s = steps.length - 1; s >= 0; s--) {
      const want = steps[s];
      const limit = Math.min(ago + W, HIST - 1);
      let found = false;
      for (; ago <= limit; ago++) {
        if (matches(InputBuffer.dir(this.at(ago), facing), want)) { found = true; break; }
      }
      if (!found) return false;
    }
    return true;
  }

  /** Doppeltipp nach vorn (6) oder hinten (4) */
  doubleTap(want: 4 | 6, facing: number): boolean {
    const bit = (want === 6) === (facing > 0) ? B.R : B.L;
    if (!this.pressedNow(bit) || this.cur & (B.U | B.D)) return false;
    let ago = 1, gap = false;
    for (; ago < common.dashWindow; ago++) {
      const h = (this.at(ago) & bit) !== 0;
      if (!h) gap = true;
      else if (gap) return !(this.at(ago) & (B.U | B.D));
    }
    return false;
  }

  clear() { this.hist.fill(0); this.cur = this.prev = 0; this.consumeAll(); }
}

function matches(dir: number, want: number) {
  switch (want) {
    case 2: return dir <= 3;
    case 6: return dir === 6 || dir === 9;
    case 4: return dir === 4 || dir === 7;
    default: return dir === want;
  }
}
export { ATTACK_BITS };
