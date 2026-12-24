import { ARENAS } from '../data/arenas';
import { ROSTER } from '../data/roster';
import { rng, type Level } from '../sim/ai';

export interface Rung { id: string; arena: string; level: Level }
/** Schwierigkeit je Kampf: es beginnt sanfter und endet härter als die gewählte Stufe */
const CURVE: Record<Level, Level[]> = {
  leicht: ['leicht', 'leicht', 'leicht', 'leicht', 'mittel', 'mittel'],
  mittel: ['leicht', 'mittel', 'mittel', 'mittel', 'mittel', 'schwer'],
  schwer: ['mittel', 'schwer', 'schwer', 'schwer', 'schwer', 'schwer'],
};
/** Alle anderen Kämpfer in zufälliger Reihenfolge, zum Schluss der eigene Schatten */
export function ladder(me: string, level: Level, seed: number): Rung[] {
  const r = rng(seed), ids = ROSTER.map((f) => f.id).filter((id) => id !== me);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const start = Math.floor(r() * ARENAS.length);
  return [...ids, me].map((id, i) => ({ id, arena: ARENAS[(start + i) % ARENAS.length].id, level: CURVE[level][i] ?? level }));
}
