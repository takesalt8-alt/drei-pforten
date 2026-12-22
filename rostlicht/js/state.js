// Gemeinsamer Spielzustand, damit Module sich nicht im Kreis einbinden.
import { Emitter } from './util.js';
export const G = {
  save: null, set: null, bus: new Emitter(), world: null, level: null, player: null, enemies: [], shots: [], picks: [], boss: null,
  mode: 'menu', time: 0, dt: 0, slow: 1, shake: 0, paused: false, touch: false, diff: null, assistTarget: null, bot: false
};
export const DIFFS = [
  { id: 0, name: 'Leicht', hint: 'Für die Geschichte. Gegner treffen schwächer.', dmg: .55, hp: .8, speed: .9, tokens: 2, aim: .8, scrap: 1, regen: 1.5 },
  { id: 1, name: 'Normal', hint: 'So ist Rostlicht gedacht.', dmg: 1, hp: 1, speed: 1, tokens: 3, aim: 1, scrap: 1, regen: 1 },
  { id: 2, name: 'Schwer', hint: 'Schnelle Maschinen, harte Treffer, mehr Schrott.', dmg: 1.55, hp: 1.25, speed: 1.12, tokens: 5, aim: 1.25, scrap: 1.25, regen: .75 }
];
