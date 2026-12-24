import type { FighterDef } from '../sim/types';
import varek from './fighters/varek.json';
import ilva from './fighters/ilva.json';
import brockmar from './fighters/brockmar.json';
import quint from './fighters/quint.json';
import fennick from './fighters/fennick.json';
import tolvan from './fighters/tolvan.json';
import corvin from './fighters/corvin.json';

/** Neue Kämpfer: JSON anlegen, hier eintragen, Modell und Animationen ergänzen (siehe README). */
export const ROSTER: FighterDef[] = [varek, ilva, brockmar, quint, fennick, tolvan, corvin] as unknown as FighterDef[];
export const fighterById = (id: string) => {
  const f = ROSTER.find((r) => r.id === id);
  if (!f) throw new Error(`Kämpfer ${id} fehlt in roster.ts`);
  return f;
};
