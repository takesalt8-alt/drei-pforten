import type { Controls } from '../core/controls';
import { keyName, settings } from '../core/settings';

export type Device = Controls['lastDevice'];
type Btn = 'LP' | 'HP' | 'LK' | 'HK' | 'TH' | 'SU' | 'BL';
const ACTION = { LP: 'lp', HP: 'hp', LK: 'lk', HK: 'hk', TH: 'throw', SU: 'super', BL: 'block' } as const;
const PAD: Record<Btn, string> = { LP: 'X', HP: 'Y', LK: 'A', HK: 'B', TH: 'LB', SU: 'LT', BL: 'RB' };
const TOUCH: Record<Btn, string> = { LP: 'Schlag', HP: 'Schlag schwer', LK: 'Tritt', HK: 'Tritt schwer', TH: 'Wurf', SU: 'Super', BL: 'Block' };
const ARROW: Record<string, string> = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 6: '→', 7: '↖', 8: '↑', 9: '↗' };

/** Name eines Knopfs auf dem Gerät, das gerade benutzt wird */
export function button(b: Btn, dev: Device) { return dev === 'pad' ? PAD[b] : dev === 'touch' ? TOUCH[b] : keyName(settings.keys[0][ACTION[b]]); }

/** "236P" lesbar machen: ↓↘→ + U / I. P und K stehen für beide Stärken. */
export function pretty(input: string, dev: Device) {
  return input.split('>').map((s) => {
    const [, dirs, b] = /^(\d*)(.*)$/.exec(s.trim())!;
    const names = dev === 'touch' && (b === 'P' || b === 'K') ? (b === 'P' ? 'Schlag' : 'Tritt') : b === 'P' ? `${button('LP', dev)} / ${button('HP', dev)}` : b === 'K' ? `${button('LK', dev)} / ${button('HK', dev)}` : button(b as Btn, dev);
    return (dirs ? [...dirs].map((c) => ARROW[c]).join('') + ' + ' : '') + names;
  }).join(', ');
}
