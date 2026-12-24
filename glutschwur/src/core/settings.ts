export type Quality = 'auto' | 'hoch' | 'mittel' | 'niedrig';
export type Action = 'up' | 'down' | 'left' | 'right' | 'lp' | 'hp' | 'lk' | 'hk' | 'block' | 'throw' | 'super';
export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'left', label: 'Links' }, { id: 'right', label: 'Rechts' }, { id: 'up', label: 'Springen' }, { id: 'down', label: 'Ducken' },
  { id: 'lp', label: 'Leichter Schlag' }, { id: 'hp', label: 'Schwerer Schlag' }, { id: 'lk', label: 'Leichter Tritt' }, { id: 'hk', label: 'Schwerer Tritt' },
  { id: 'block', label: 'Block' }, { id: 'throw', label: 'Wurf' }, { id: 'super', label: 'Super' },
];
export type Keys = Record<Action, string>;
export const DEFAULT_KEYS: [Keys, Keys] = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', lp: 'KeyU', hp: 'KeyI', lk: 'KeyJ', hk: 'KeyK', block: 'Space', throw: 'KeyL', super: 'KeyO' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', lp: 'Numpad4', hp: 'Numpad5', lk: 'Numpad1', hk: 'Numpad2', block: 'Numpad0', throw: 'Numpad3', super: 'Numpad6' },
];
export interface Settings { master: number; music: number; sfx: number; quality: Quality; shake: boolean; level: 'leicht' | 'mittel' | 'schwer'; keys: [Keys, Keys]; p1: string; p2: string; /** Arena-ID oder 'zufall' */ arena: string; /** Durchgespielte Arcade-Läufe: Kämpfer-ID und Stufe */ done: string[] }
const KEY = 'glutschwur.v1';
const base = (): Settings => ({ master: 0.8, music: 0.55, sfx: 0.9, quality: 'auto', shake: true, level: 'mittel', keys: structuredClone(DEFAULT_KEYS), p1: 'varek', p2: 'ilva', arena: 'giesskathedrale', done: [] });

export const settings: Settings = load();
function load(): Settings {
  const b = base();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...b, ...s, keys: [{ ...b.keys[0], ...s.keys?.[0] }, { ...b.keys[1], ...s.keys?.[1] }] };
  } catch { return b; }
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privates Fenster: Einstellungen gelten nur jetzt */ } }

const NAMES: Record<string, string> = { Space: 'Leertaste', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Umschalt L', ShiftRight: 'Umschalt R', ControlLeft: 'Strg L', ControlRight: 'Strg R', Enter: 'Enter', Tab: 'Tab', Comma: ',', Period: '.', Minus: '-', KeyZ: 'Y', KeyY: 'Z', Semicolon: 'Ö', Quote: 'Ä', BracketLeft: 'Ü' };
export const keyName = (c: string) => NAMES[c] ?? c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
