// Spielstand, Bestwerte und Einstellungen im Browser.
const KEY = 'gezeiteninsel_v1';
export const save = { set: { musik: .6, ton: .8, links: false, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches }, stufe: 1, lauf: null, best: {}, endlos: 0, frei: false, siege: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { Object.assign(save, s, { set: { ...save.set, ...s.set } }); } } catch (e) { /* ohne Speicher spielt es sich auch */ }
export function sichern() { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch (e) { return false; } }
