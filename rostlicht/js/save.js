// Spielstand und Einstellungen. Alles liegt lokal im Browser.
const KEY = 'rostlicht-v1';
export const defaults = () => ({
  v: 1,
  settings: {
    sens: 1, adsSens: 0.7, btn: 1, lefty: false, invertY: false, assist: true, autofire: false,
    shake: true, music: 0.7, sfx: 0.9, quality: 'auto', autores: true, vibrate: true, fov: 1, fps: false, btnAlpha: 1
  },
  diff: 1,
  unlocked: 1,          // höchstes freigeschaltetes Level
  finished: false,      // Geschichte durchgespielt
  scrap: 0,
  weapons: ['pistole'], // gefundene Waffen
  up: {},               // Werkstatt: id -> Stufe
  levels: {},           // nr -> {done,time,kills,total,secrets,diff}
  secrets: {},          // nr -> [ids]
  run: null,            // Speicherpunkt im laufenden Level
  endless: { best: 0, wave: 0 },
  stats: { kills: 0, deaths: 0, time: 0, shots: 0, hits: 0 },
  seenIntro: false
});
let mem = null;
function merge(base, o) {
  for (const k in o) {
    if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], o[k]);
    else base[k] = o[k];
  }
  return base;
}
export function loadSave() {
  const d = defaults();
  try { const raw = localStorage.getItem(KEY); if (raw) merge(d, JSON.parse(raw)); } catch (e) { /* defekter Stand -> neu */ }
  mem = d; return d;
}
export function store() {
  if (!mem) return false;
  try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; }
}
export function wipe() {
  const s = mem.settings; const d = defaults(); d.settings = s;
  for (const k in mem) delete mem[k];
  Object.assign(mem, d); store();
}
