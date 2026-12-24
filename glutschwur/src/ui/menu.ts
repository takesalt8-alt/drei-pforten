import type { Sound } from '../core/audio';
import type { Controls, UiKey } from '../core/controls';
import { ACTIONS, DEFAULT_KEYS, keyName, save, settings, type Action, type Quality } from '../core/settings';
import type { Rung } from '../core/arcade';
import { arenaById, ARENAS } from '../data/arenas';
import { fighterById, ROSTER } from '../data/roster';
import type { MoveDef } from '../sim/types';
import { button, pretty } from './keys';

export type Mode = 'arcade' | 'ki' | 'zwei' | 'training';
export const DUMMY = ['steht', 'duckt', 'springt', 'blockt', 'kämpft'];
export interface MenuHost {
  mode: Mode; boxes: boolean; dummy: number;
  start(mode: Mode): void; resume(): void; quit(): void; rematch(): void; preview(): void; quality(): void;
  /** Nächste Sprosse der Arcade-Leiter, `retry` wiederholt die aktuelle */
  climb(retry: boolean): void;
}

const LEVELS = ['leicht', 'mittel', 'schwer'] as const, cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Vollbild an und aus, auf dem Handy dabei möglichst quer */
function full() {
  if (document.fullscreenElement) { void document.exitFullscreen(); return; }
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape')).catch(() => {});
}

/** Alle Menüseiten. Bedienbar mit Maus, Touch, Tastatur und Gamepad. */
export class Menu {
  private back: (() => void) | null = null; private sel = 0; open = false;
  constructor(readonly root: HTMLElement, readonly host: MenuHost, readonly sound: Sound, readonly controls: Controls) {
    root.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b && e.pointerType === 'mouse') { const i = this.items().indexOf(b); if (i >= 0 && i !== this.sel) { this.sel = i; this.mark(); this.sound.ui('move'); } } });
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) { this.sel = this.items().indexOf(b); this.mark(); this.act(b); } });
  }
  private acts: Record<string, () => void> = {};
  private items() { return [...this.root.querySelectorAll<HTMLElement>('[data-a]')]; }
  private mark() { this.items().forEach((b, i) => b.classList.toggle('sel', i === this.sel)); this.items()[this.sel]?.scrollIntoView({ block: 'nearest' }); }
  private act(b: HTMLElement) { this.sound.unlock(); this.sound.ui(b.dataset.a === 'back' ? 'back' : 'ok'); this.acts[b.dataset.a!]?.(); }
  private show(html: string, acts: Record<string, () => void>, back: (() => void) | null, keep = false) { this.root.innerHTML = html; this.acts = acts; this.back = back; this.open = true; if (!keep) this.sel = 0; this.sel = Math.min(this.sel, Math.max(0, this.items().length - 1)); this.mark(); }
  close() { this.root.innerHTML = ''; this.open = false; this.back = null; }

  key(k: UiKey) {
    if (!this.open) return; const it = this.items(); if (!it.length) return;
    if (k === 'ok') { this.act(it[this.sel]); return; }
    if (k === 'back' || k === 'pause') { if (this.back) { this.sound.ui('back'); this.back(); } return; }
    // Zum räumlich nächsten Knopf in dieser Richtung
    const a = it[this.sel].getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2; let best = -1, bd = 1e9;
    it.forEach((b, i) => { if (i === this.sel) return; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy; const main = k === 'up' ? -dy : k === 'down' ? dy : k === 'left' ? -dx : dx, off = k === 'up' || k === 'down' ? Math.abs(dx) : Math.abs(dy); if (main < 4) return; const d = main + off * 2.2; if (d < bd) { bd = d; best = i; } });
    if (best < 0 && (k === 'up' || k === 'down')) best = k === 'down' ? 0 : it.length - 1;
    if (best >= 0) { this.sel = best; this.mark(); this.sound.ui('move'); }
  }

  title() {
    this.show(`<div class="screen"><div><h1>Glutschwur</h1><p>Alte Magie. Kaltes Eisen. Ein Schwur.</p></div><div class="list"><button data-a="arcade">Arcade</button><button data-a="ki">Einzelkampf</button><button data-a="zwei">Zwei Spieler</button><button data-a="training">Training</button><button data-a="set">Einstellungen</button>${document.fullscreenEnabled ? '<button data-a="full">Vollbild</button>' : ''}</div><p class="hint">${matchMedia('(pointer: coarse)').matches ? 'Tippe auf einen Eintrag' : '<kbd>↑</kbd> <kbd>↓</kbd> wählen, <kbd>Enter</kbd> bestätigen'}</p></div>`,
      { arcade: () => this.pick('arcade'), ki: () => this.pick('ki'), zwei: () => this.pick('zwei'), training: () => this.pick('training'), set: () => this.settings(() => this.title()), full }, null);
  }

  /** Kämpferwahl. Das 3D-Bild dahinter zeigt die Auswahl sofort. */
  pick(mode: Mode, keep = false) {
    const solo = mode === 'arcade';
    const card = (id: string, i: number) => { const f = fighterById(id); return `<div class="card ${i ? 'r' : ''}" style="--c:${f.color}"><p class="st">${i ? (mode === 'ki' ? 'Gegner' : mode === 'zwei' ? 'Spieler 2' : 'Übungspartner') : mode === 'zwei' ? 'Spieler 1' : 'Du'}</p><h3>${f.name}</h3><p class="st">${f.title} · ${f.style}</p><p class="story">${esc(f.story)}</p><div class="row">${ROSTER.map((r) => `<button class="chip ${r.id === id ? 'on' : ''}" style="--c:${r.color}" data-a="p${i}${r.id}">${r.name.split(' ')[0]}</button>`).join('')}</div></div>`; };
    const lv = LEVELS.map((l) => `<button class="chip ${settings.level === l ? 'on' : ''}" data-a="lv${l}">${cap(l)}</button>`).join('');
    const acts: Record<string, () => void> = { go: () => (solo ? this.host.start(mode) : this.arena(mode)), back: () => this.title() };
    for (const r of ROSTER) for (const i of [0, 1] as const) acts[`p${i}${r.id}`] = () => { settings[i ? 'p2' : 'p1'] = r.id; save(); this.host.preview(); this.pick(mode, true); };
    for (const l of LEVELS) acts['lv' + l] = () => { settings.level = l; save(); this.pick(mode, true); };
    const won = solo && settings.done.includes(`${settings.p1}:${settings.level}`) ? '<p class="st">Auf dieser Stufe schon durchgespielt</p>' : '';
    this.show(`<div class="pick ${solo ? 'solo' : ''}"><h2>Wer schwört?</h2>${card(settings.p1, 0)}${solo ? `<div class="card r"><p class="st">${ROSTER.length} Kämpfe</p><p>Erst alle anderen, dann der eigene Schatten. Der letzte Kampf ist der härteste.</p>${won}</div>` : card(settings.p2, 1)}<div class="foot"><button class="chip" data-a="back">Zurück</button>${mode === 'ki' || solo ? lv : ''}<button class="go" data-a="go">${solo ? 'Den Schwur antreten' : 'Weiter'}</button></div></div>`, acts, () => this.title(), keep);
    if (!keep) { this.sel = this.items().findIndex((b) => b.dataset.a === 'go'); this.mark(); }
  }

  /** Arenawahl, die Kulisse dahinter wechselt mit */
  arena(mode: Mode, keep = false) {
    const acts: Record<string, () => void> = { go: () => this.host.start(mode), back: () => this.pick(mode) };
    for (const id of [...ARENAS.map((a) => a.id), 'zufall']) acts['a' + id] = () => { if (settings.arena === id) { this.host.start(mode); return; } settings.arena = id; save(); if (id !== 'zufall') this.host.preview(); this.arena(mode, true); };
    const tile = (id: string, name: string, text: string, color: string) => `<button class="place ${settings.arena === id ? 'on' : ''}" style="--c:${color}" data-a="a${id}"><b>${name}</b><span>${text}</span></button>`;
    this.show(`<div class="pick stage"><h2>Wo wird gekämpft?</h2><div class="places">${ARENAS.map((a) => tile(a.id, a.name, a.text, a.color)).join('')}${tile('zufall', 'Zufall', 'Das Los entscheidet.', '#a2968a')}</div><div class="foot"><button class="chip" data-a="back">Zurück</button><button class="go" data-a="go">In die Arena</button></div></div>`, acts, () => this.pick(mode), keep);
    if (!keep) { this.sel = this.items().findIndex((b) => b.dataset.a === 'go'); this.mark(); }
  }

  /** Die Arcade-Leiter zwischen zwei Kämpfen */
  ladder(list: Rung[], at: number, lost: boolean) {
    const next = fighterById(list[at].id), last = at === list.length - 1;
    const row = (r: Rung, i: number) => { const f = fighterById(r.id); return `<li class="${i < at ? 'won' : i === at ? 'now' : ''}" style="--c:${f.color}"><b>${i === list.length - 1 ? 'Dein Schatten' : f.name}</b><span>${i < at ? 'besiegt' : i === at ? `${arenaById(r.arena).name}, ${cap(r.level)}` : ''}</span></li>`; };
    this.show(`<div class="screen"><div><h2>${lost ? 'Noch nicht vorbei' : `Kampf ${at + 1} von ${list.length}`}</h2><p class="st">${last ? 'Jetzt stehst du dir selbst gegenüber.' : `${next.name}, ${next.title}: „${esc(next.quote)}“`}</p></div><ol class="ladder">${list.map(row).join('')}</ol><div class="list"><button data-a="go">${lost ? 'Noch einmal versuchen' : 'Kämpfen'}</button><button data-a="quit">Schwur brechen</button></div></div>`,
      { go: () => this.host.climb(true), quit: () => this.host.quit() }, null);
  }
  /** Geschafft: Schlusstext des Kämpfers */
  ending(id: string, first: boolean) {
    const f = fighterById(id);
    this.show(`<div class="screen"><div><h2>${f.name}</h2><p class="st">Der Schwur ist erfüllt${first ? ', zum ersten Mal auf dieser Stufe' : ''}</p></div><p class="end">${esc(f.ending)}</p><div class="list"><button data-a="pick">Anderen Kämpfer wählen</button><button data-a="quit">Hauptmenü</button></div></div>`,
      { pick: () => { this.host.quit(); this.pick('arcade'); }, quit: () => this.host.quit() }, () => this.host.quit());
  }

  pause() {
    const h = this.host, train = h.mode === 'training', again = () => { const i = this.sel; this.pause(); this.sel = i; this.mark(); };
    const opt = train ? `<div class="row"><button class="chip ${h.boxes ? 'on' : ''}" data-a="box">Trefferzonen ${h.boxes ? 'an' : 'aus'}</button><button class="chip" data-a="dum">Gegner ${DUMMY[h.dummy]}</button></div>` : '';
    this.show(`<div class="screen"><h2>Pause</h2>${opt}<div class="list"><button data-a="go">Weiter</button><button data-a="moves">Move-Liste</button><button data-a="set">Einstellungen</button><button data-a="again">Neu starten</button><button data-a="quit">Zum Hauptmenü</button></div></div>`,
      { box: () => { h.boxes = !h.boxes; again(); }, dum: () => { h.dummy = (h.dummy + 1) % DUMMY.length; again(); }, go: () => this.host.resume(), moves: () => this.moves(settings.p1), set: () => this.settings(() => this.pause()), again: () => this.host.rematch(), quit: () => this.host.quit() }, () => this.host.resume());
  }

  result(name: string, line: string, quote: string) {
    this.show(`<div class="screen"><div><h2>${name}</h2><p class="st">${line}</p></div><p style="max-width:22em;color:#cfc3b4">„${esc(quote)}“</p><div class="list"><button data-a="again">Revanche</button><button data-a="pick">Kämpfer wählen</button><button data-a="arena">Arena wechseln</button><button data-a="quit">Hauptmenü</button></div></div>`,
      { again: () => this.host.rematch(), pick: () => { this.host.quit(); this.pick(this.host.mode); }, arena: () => { this.host.quit(); this.arena(this.host.mode); }, quit: () => this.host.quit() }, () => this.host.quit());
  }

  moves(id: string) {
    const f = fighterById(id), g = (k: string) => f.moves.filter((m) => (k === 'normal' ? ['normal', 'throw'].includes(m.kind) : m.kind === k) && m.input !== '-');
    const dev = this.controls.lastDevice, sum = (m?: MoveDef) => (m?.script?.hits ?? []).reduce((a, h) => a + h.damage, 0), dmg = (m: MoveDef) => (m.kind === 'finisher' ? 0 : (m.windows ? m.windows.reduce((a, w) => a + (w.damage ?? m.damage), 0) : m.damage) + sum(m) + sum(f.moves.find((x) => x.id === m.onHit)));
    const row = (m: MoveDef) => `<div><b>${m.name}</b><em>${pretty(m.input, dev)}</em><small>${[m.hint, dmg(m) ? `Schaden ${dmg(m)}, Start ${m.startup} Bilder` : ''].filter(Boolean).join('. ')}</small></div>`;
    const routes = f.ai.combos.map((c) => `<div><b>Combo</b><em>${c.map((s) => pretty(s, dev)).join(', ')}</em></div>`).join('');
    const acts: Record<string, () => void> = { back: () => this.pause() }; for (const r of ROSTER) acts['m' + r.id] = () => this.moves(r.id);
    this.show(`<div class="screen full"><h2>${f.name}</h2><div class="row"><button class="chip" data-a="back">Zurück</button>${ROSTER.map((r) => `<button class="chip ${r.id === id ? 'on' : ''}" data-a="m${r.id}">${r.name.split(' ')[0]}</button>`).join('')}</div><div class="moves">${[...g('special'), ...g('super'), ...g('finisher')].map(row).join('')}${routes}${g('normal').map(row).join('')}</div><p class="hint">${dev === 'touch' ? 'Die großen Knöpfe sind die schweren Angriffe.' : `${button('LP', dev)} leichter Schlag, ${button('HP', dev)} schwerer Schlag, ${button('LK', dev)} leichter Tritt, ${button('HK', dev)} schwerer Tritt.`} Pfeile gelten beim Blick nach rechts.</p></div>`, acts, () => this.pause());
  }

  settings(back: () => void) {
    const r = (k: 'master' | 'music' | 'sfx', l: string) => `<label>${l}<input type="range" min="0" max="1" step="0.05" value="${settings[k]}" data-r="${k}"></label>`;
    const q = (['auto', 'hoch', 'mittel', 'niedrig'] as Quality[]).map((x) => `<button class="chip ${settings.quality === x ? 'on' : ''}" data-a="q${x}">${x[0].toUpperCase() + x.slice(1)}</button>`).join('');
    const again = () => { const i = this.sel; this.settings(back); this.sel = i; this.mark(); };
    const acts: Record<string, () => void> = { back, shake: () => { settings.shake = !settings.shake; save(); this.host.quality(); again(); }, reset: () => { settings.keys = structuredClone(DEFAULT_KEYS); save(); again(); } };
    for (const x of ['auto', 'hoch', 'mittel', 'niedrig'] as Quality[]) acts['q' + x] = () => { settings.quality = x; save(); this.host.quality(); again(); };
    for (const p of [0, 1] as const) for (const a of ACTIONS) acts[`k${p}${a.id}`] = () => this.bind(p, a.id, again);
    this.show(`<div class="screen full"><h2>Einstellungen</h2><div class="set"><div><h3>Ton</h3>${r('master', 'Gesamt')}${r('music', 'Musik')}${r('sfx', 'Effekte')}<h3>Grafik</h3><div class="row">${q}</div><label>Kamerawackeln<button class="chip ${settings.shake ? 'on' : ''}" data-a="shake">${settings.shake ? 'An' : 'Aus'}</button></label></div><div><h3>Tasten</h3><div class="bind"><span></span><span class="hint">Spieler 1</span><span class="hint">Spieler 2</span>${ACTIONS.map((a) => `<span>${a.label}</span>${[0, 1].map((p) => `<button class="chip" data-a="k${p}${a.id}">${keyName(settings.keys[p][a.id])}</button>`).join('')}`).join('')}</div><p class="hint" style="margin-top:1em">Gamepad: X und Y schlagen, A und B treten, RB blockt, LB wirft, LT zündet die Super. Zweimal schnell vor oder zurück für den Dash.</p></div></div><div class="row"><button class="chip" data-a="back">Zurück</button><button class="chip" data-a="reset">Tasten zurücksetzen</button></div></div>`, acts, back);
    this.root.querySelectorAll<HTMLInputElement>('[data-r]').forEach((i) => i.addEventListener('input', () => { settings[i.dataset.r as 'master'] = +i.value; save(); this.sound.volumes(); }));
  }
  private bind(p: 0 | 1, a: Action, done: () => void) {
    const b = this.items()[this.sel]; b.classList.add('wait'); b.textContent = 'Taste?';
    this.controls.onKey = (code) => {
      this.controls.onKey = null;
      if (code !== 'Escape') { const k = settings.keys, old = k[p][a]; for (const q of [0, 1] as const) for (const x of ACTIONS) if (k[q][x.id] === code) k[q][x.id] = old; k[p][a] = code; save(); }
      done();
    };
  }
}
