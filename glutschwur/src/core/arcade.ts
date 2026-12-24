import { ARENAS } from '../data/arenas';
import { ROSTER } from '../data/roster';
import { rng, type Level } from '../sim/ai';

export interface Rung { id: string; arena: string; level: Level }
/** Schwierigkeit je Kampf: sanfter Einstieg, harter Schluss, dazwischen die gewählte Stufe */
const CURVE: Record<Level, [first: Level, last: Level]> = { leicht: ['leicht', 'mittel'], mittel: ['leicht', 'schwer'], schwer: ['mittel', 'schwer'] };
/** Alle anderen Kämpfer in zufälliger Reihenfolge, zum Schluss der eigene Schatten */
export function ladder(me: string, level: Level, seed: number): Rung[] {
  const r = rng(seed), ids = ROSTER.map((f) => f.id).filter((id) => id !== me);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const start = Math.floor(r() * ARENAS.length);
  const list = [...ids, me], [first, last] = CURVE[level], n = list.length;
  // Auf „leicht“ zieht schon der vorletzte Kampf an, damit der Schatten nicht überrascht
  const at = (i: number) => (i === 0 ? first : i === n - 1 || (level === 'leicht' && i === n - 2) ? last : level);
  return list.map((id, i) => ({ id, arena: ARENAS[(start + i) % ARENAS.length].id, level: at(i) }));
}
