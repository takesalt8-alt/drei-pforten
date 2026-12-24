import { B } from '../sim/types';
import { settings, type Action } from './settings';

const BIT: Record<Action, number> = { up: B.U, down: B.D, left: B.L, right: B.R, lp: B.LP, hp: B.HP, lk: B.LK, hk: B.HK, block: B.BL, throw: B.TH, super: B.SU };
/** Belegung im Standard-Layout: A leichter Tritt, B schwerer Tritt, X leichter Schlag, Y schwerer Schlag */
const PAD: [number, number][] = [[12, B.U], [13, B.D], [14, B.L], [15, B.R], [2, B.LP], [3, B.HP], [0, B.LK], [1, B.HK], [5, B.BL], [7, B.BL], [4, B.TH], [6, B.SU]];

export type UiKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause';

/** Liest Tastatur, Gamepads und Touch und liefert je Spieler eine Tastenmaske */
export class Controls {
  private readonly down = new Set<string>();
  /** kurze Tipper zwischen zwei Ticks gehen nicht verloren */
  private readonly tapped = new Set<string>();
  touchMask = 0;
  onUi: (k: UiKey) => void = () => {};
  onKey: ((code: string) => void) | null = null;
  onAny: () => void = () => {};
  private padPrev: number[] = [];
  private padRepeat = 0;
  lastDevice: 'keys' | 'pad' | 'touch' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';

  constructor(private readonly inFight: () => boolean) {
    addEventListener('keydown', (e) => {
      if (e.metaKey || (e.ctrlKey && e.code !== 'ControlLeft')) return;
      this.onAny(); this.lastDevice = 'keys';
      if (this.onKey) { e.preventDefault(); this.onKey(e.code); return; }
      if (e.code === 'Escape') { e.preventDefault(); this.onUi(this.inFight() ? 'pause' : 'back'); return; }
      if (this.inFight()) { if (this.bound(e.code)) e.preventDefault(); }
      else {
        const m: Record<string, UiKey> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', Space: 'ok', Backspace: 'back' };
        if (m[e.code]) { e.preventDefault(); this.onUi(m[e.code]); }
      }
      if (!e.repeat) { this.down.add(e.code); this.tapped.add(e.code); }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.clear(); if (this.inFight()) this.onUi('pause'); } });
  }
  private bound(c: string) { return settings.keys.some((k) => Object.values(k).includes(c)); }
  clear() { this.down.clear(); this.tapped.clear(); this.touchMask = 0; }

  private keys(p: 0 | 1) { let m = 0; for (const [a, c] of Object.entries(settings.keys[p])) if (this.down.has(c) || this.tapped.has(c)) m |= BIT[a as Action]; return m; }
  private pads() { return (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g && g.connected); }
  private pad(g?: Gamepad) {
    if (!g) return 0;
    let m = 0;
    for (const [i, b] of PAD) if (g.buttons[i]?.pressed) m |= b;
    const [x = 0, y = 0] = g.axes;
    if (x < -0.45) m |= B.L; if (x > 0.45) m |= B.R; if (y < -0.55) m |= B.U; if (y > 0.5) m |= B.D;
    return m;
  }

  /** Einmal je Spieltick aufrufen */
  read(two: boolean): [number, number] {
    const pads = this.pads();
    let a = this.keys(0) | this.touchMask, b = this.keys(1);
    if (!two) { a |= b; b = 0; for (const g of pads) a |= this.pad(g); }
    else if (pads.length >= 2) { a |= this.pad(pads[0]); b |= this.pad(pads[1]); }
    else b |= this.pad(pads[0]);
    this.tapped.clear();
    return [clean(a), clean(b)];
  }

  /** Gamepad im Menü, einmal je Bild */
  pollUi(dt: number) {
    this.padRepeat -= dt;
    this.pads().forEach((g, i) => {
      const m = this.pad(g) | (g.buttons[9]?.pressed ? 1 << 20 : 0), was = this.padPrev[i] ?? 0, hit = m & ~was;
      if (m) this.lastDevice = 'pad';
      if (hit) { this.onAny(); this.padRepeat = 0.4; }
      const go = (bit: number) => hit & bit || (m & bit && this.padRepeat <= 0);
      if (this.inFight()) { if (hit & (1 << 20)) this.onUi('pause'); }
      else {
        for (const [bit, k] of [[B.U, 'up'], [B.D, 'down'], [B.L, 'left'], [B.R, 'right']] as const) if (go(bit)) { this.onUi(k); if (!(hit & bit)) this.padRepeat = 0.14; }
        if (hit & B.LK) this.onUi('ok'); if (hit & B.HK) this.onUi('back'); if (hit & (1 << 20)) this.onUi('ok');
      }
      this.padPrev[i] = m;
    });
  }

  /** Stick und Knöpfe für das Handy */
  buildTouch(root: HTMLElement, pause: () => void) {
    root.innerHTML = `<button class="ps" aria-label="Pause"><i></i><i></i></button><div class="stick"><i></i></div><div class="pads">${[['sup', 'Super', B.SU], ['th', 'Wurf', B.TH], ['bl', 'Block', B.BL], ['lp', 'Schlag', B.LP], ['hp', 'Schlag<br>schwer', B.HP], ['lk', 'Tritt', B.LK], ['hk', 'Tritt<br>schwer', B.HK]].map(([c, l, b]) => `<b class="${c}" data-b="${b}"><span>${l}</span></b>`).join('')}</div>`;
    root.querySelector('.ps')!.addEventListener('click', pause);
    const stick = root.querySelector<HTMLElement>('.stick')!, nub = stick.querySelector('i')!, pads = root.querySelector<HTMLElement>('.pads')!;
    const held = new Map<number, number>(); let sid = -1, dir = 0;
    const upd = () => { let m = dir; for (const b of held.values()) m |= b; this.touchMask = m; };
    const move = (e: PointerEvent) => {
      const r = stick.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5, l = Math.hypot(x, y), k = Math.min(1, 0.36 / (l || 1));
      nub.style.transform = `translate(${x * k * r.width}px,${y * k * r.height}px)`;
      dir = 0; if (l > 0.13) { const a = Math.round(Math.atan2(-y, x) / (Math.PI / 4)); if (Math.abs(a) <= 1) dir |= B.R; if (Math.abs(a) >= 3) dir |= B.L; if (a >= 1 && a <= 3) dir |= B.U; if (a <= -1 && a >= -3) dir |= B.D; }
      upd();
    };
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); this.lastDevice = 'touch'; sid = e.pointerId; stick.setPointerCapture(sid); move(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) move(e); });
    const end = (e: PointerEvent) => { if (e.pointerId === sid) { sid = -1; dir = 0; nub.style.transform = ''; upd(); } };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    const at = (e: PointerEvent) => +((document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-b]')?.dataset.b ?? 0);
    const mark = () => pads.querySelectorAll<HTMLElement>('[data-b]').forEach((b) => b.classList.toggle('on', !!(this.touchMask & +b.dataset.b!)));
    pads.addEventListener('pointerdown', (e) => { e.preventDefault(); this.lastDevice = 'touch'; const b = at(e); if (b) { held.set(e.pointerId, b); upd(); mark(); } });
    pads.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) { const b = at(e); if (b) held.set(e.pointerId, b); upd(); mark(); } });
    const up = (e: PointerEvent) => { held.delete(e.pointerId); upd(); mark(); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
}
/** Gegensätzliche Richtungen heben sich auf */
function clean(m: number) { if ((m & 12) === 12) m &= ~12; if ((m & 3) === 3) m &= ~3; return m; }
