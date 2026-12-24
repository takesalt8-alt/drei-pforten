import { arenaById } from '../../data/arenas';
import type { ArenaDef } from '../../data/arenas';
import type { Arena } from '../arena';
import { loadModel, type ModelFile } from '../model';
import { Giesskathedrale } from './giesskathedrale';
import { Sturmdeck } from './sturmdeck';
import { Wurzelbahnhof } from './wurzelbahnhof';

/** Kulissen je Arena-ID. Neue Arena: Klasse anlegen, hier eintragen, Licht und Text in data/arenas.ts beschreiben. */
const BUILD: Record<string, new (d: ArenaDef, k: ModelFile, l: number) => Arena> = { giesskathedrale: Giesskathedrale, sturmdeck: Sturmdeck, wurzelbahnhof: Wurzelbahnhof };

export async function loadArena(id: string, level: number): Promise<Arena> {
  const d = arenaById(id), a = new BUILD[d.id](d, await loadModel(d.id), level); a.build(); return a;
}
