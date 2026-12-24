import { SYMBOLS } from '../data/symbols';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';
import { B } from '../sim/types';
import { button, type Device } from './keys';

const h = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };

/** Lebensbalken, Uhr, Combos und große Ansagen */
export class Hud {
  /** Blatt eines Kartenkämpfers: die aufgedeckte Karte leuchtet, ein Strich zeigt, welche schon getroffen haben */
  private static deck(m: Match, i: number) { const d = m.f[i].def.deck; return d ? `<span class="deck" data-q="deck${i}">${[...d.cards, d.joker].map((c) => `<svg viewBox="0 0 66 100" style="--c:${c.color}" aria-label="${c.name}"><rect x="3" y="3" width="60" height="94" rx="8"/><path transform="translate(11 28) scale(.44)" fill-rule="evenodd" d="${SYMBOLS[c.symbol]}"/></svg>`).join('')}</span>` : ''; }
  private q: Record<string, HTMLElement> = {}; private comboT = [0, 0]; private lastKeys = ''; private keyLog: string[] = []; private cache = new Map<string, string>();
  constructor(readonly root: HTMLElement) {}

  start(m: Match, training: boolean, names = ['', ''], place = '') {
    const side = (i: number) => { const d = m.f[i].def; return `<div class="side ${i ? 'r' : 'l'}"><div class="life" data-q="life${i}"><i class="lag" data-q="lag${i}"></i><i class="hp" data-q="hp${i}"></i></div><div class="who"><span>${names[i] || d.name}</span><span class="pips" data-q="pips${i}"><b></b><b></b></span>${Hud.deck(m, i)}</div></div>`; };
    const mt = (i: number) => `<div class="meter ${i ? 'r' : 'l'}" data-q="meter${i}" style="--c:${m.f[i].def.color}"><p>SUPER BEREIT</p><div class="bar"><i data-q="mp${i}"></i></div></div>`;
    this.root.innerHTML = `<div class="top">${side(0)}<div class="clock" data-q="clock"></div>${side(1)}</div>${mt(0)}${mt(1)}<div class="combo l" data-q="combo0"></div><div class="combo r" data-q="combo1"></div><div class="tag l" data-q="tag0"><b>${m.f[0].def.name}</b><p>${m.f[0].def.quote}</p></div><div class="tag r" data-q="tag1"><b>${names[1] || m.f[1].def.name}</b><p>${m.f[1].def.quote}</p></div><div class="where" data-q="where">${place}</div><div class="big" data-q="big"></div>${training ? '<div class="train" data-q="train"></div><div class="keys" data-q="keys"></div>' : ''}`;
    this.q = {}; this.cache.clear(); this.keyLog = []; this.root.querySelectorAll<HTMLElement>('[data-q]').forEach((e) => (this.q[e.dataset.q!] = e)); this.root.hidden = false; this.root.classList.toggle('hud-train', training);
  }
  hide() { this.root.hidden = true; }
  private set(k: string, v: string, f: () => void) { if (this.cache.get(k) !== v) { this.cache.set(k, v); f(); } }

  say(text: string, sub = '', sec = 1.4) { const b = this.q.big; b.classList.remove('on'); void b.offsetWidth; b.classList.toggle('long', text.length > 9); b.innerHTML = `<span>${text}</span>${sub ? `<small>${sub}</small>` : ''}`; b.style.setProperty('--d', sec + 's'); b.classList.add('on'); }

  event(m: Match, e: SimEvent, training: boolean, superKey: string) {
    if (e.type === 'round' && !training) this.say(m.f[0].rounds === 1 && m.f[1].rounds === 1 ? 'Letzte Runde' : `Runde ${e.n}`, '', 1.35);
    if (e.type === 'fight' && !training) this.say('Kämpft!', '', 0.9);
    if (e.type === 'ko' && m.phase !== 'finisher') this.say('K.O.', '', 1.9);
    if (e.type === 'timeup') this.say('Zeit um', '', 1.6);
    if (e.type === 'finishHim') this.say('Vollende den Schwur', superKey, 2.6);
    if (e.type === 'finisher') { const f = m.f[e.who]; this.say(f.move!.name, f.def.name, 2.2); }
    if (e.type === 'super') { const f = m.f[e.who]; this.say(f.move!.name, '', 1.0); }
    if (e.type === 'roundWon' && e.who !== -1 && !m.matchOver && m.f[e.who].hp >= m.f[e.who].def.stats.health) setTimeout(() => !this.root.hidden && this.say('Makellos', '', 1.2), 1700);
    if (e.type === 'hit' && e.combo >= 2) { const i = 1 - e.who; const c = this.q['combo' + i]; c.innerHTML = `${e.combo} Treffer<small>${Math.round(m.f[e.who].comboDamage)} Schaden</small>`; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); this.comboT[i] = 1.5; }
    if (e.type === 'throwBreak') this.say('Gelöst', '', 0.7);
  }

  update(m: Match, dt: number, input: number, debug: boolean, dev: Device = 'keys') {
    m.f.forEach((f, i) => {
      const max = f.def.stats.health, hp = (f.hp / max).toFixed(3), lag = (f.lagHp / max).toFixed(3), mp = (f.meter / 100).toFixed(2);
      this.set('hp' + i, hp, () => { this.q['hp' + i].style.transform = `scaleX(${hp})`; this.q['life' + i].classList.toggle('low', +hp < 0.25); });
      this.set('lag' + i, lag, () => (this.q['lag' + i].style.transform = `scaleX(${lag})`));
      this.set('mp' + i, mp, () => { this.q['mp' + i].style.transform = `scaleX(${mp})`; this.q['meter' + i].classList.toggle('full', f.meter >= 100); });
      this.set('r' + i, String(f.rounds), () => this.q['pips' + i].querySelectorAll('b').forEach((b, k) => b.classList.toggle('on', k < f.rounds)));
      if (f.def.deck) this.set('dk' + i, `${f.top}:${f.landed}`, () => { const q = this.q['deck' + i], n = f.def.deck!.cards.length; q.classList.toggle('joker', f.top === n); [...q.children].forEach((c, k) => { c.classList.toggle('on', k === f.top); c.classList.toggle('hit', k < n && !!(f.landed & (1 << k))); }); });
      if (this.comboT[i] > 0 && (this.comboT[i] -= dt) <= 0) this.q['combo' + i].classList.remove('on');
      this.q['tag' + i].classList.toggle('on', m.phase === 'intro' && (i === 0 ? m.phaseT > 8 && m.phaseT < 70 : m.phaseT > 84 && m.phaseT < 146));
    });
    this.q.where.classList.toggle('on', m.phase === 'intro' && m.phaseT < 100);
    const sec = m.opt.training ? '∞' : String(Math.ceil(m.clock / 60)); this.set('clock', sec, () => { this.q.clock.textContent = sec; this.q.clock.classList.toggle('low', +sec <= 10); });
    this.root.classList.toggle('cine', m.phase === 'intro' || m.phase === 'finisher' || m.phase === 'end' || (m.phase === 'ko' && m.matchOver));
    if (this.q.train) {
      const f = m.f[0], o = m.f[1], v = f.move; const s = v ? `<b>${v.name}</b>\nSchaden ${v.damage || (v.onHit ? 'im Griff' : v.script?.hits?.reduce((n, q) => n + q.damage, 0)) || '-'}\nStart ${v.startup}  Aktiv ${v.active}  Ende ${v.recovery}\nBild ${f.t} von ${f.total || v.script?.len || 0}\nBetäubung ${v.hitstun}  Block ${v.blockstun}` : `<b>${debug ? 'Trefferzonen an' : 'Training'}</b>\nF1 Trefferzonen  F2 Einzelbild\nF3 Gegner: steht, duckt, springt, blockt, kämpft\nAbstand ${Math.abs(f.x - o.x).toFixed(2)} m`;
      this.set('train', s, () => (this.q.train.innerHTML = s));
      const k = glyph(input, dev); if (k !== this.lastKeys) { this.lastKeys = k; if (k) { this.keyLog.unshift(k); this.keyLog.length = Math.min(12, this.keyLog.length); this.q.keys.textContent = this.keyLog.join('\n'); } }
    }
  }
}
function glyph(m: number, dev: Device) { const d = (m & B.U ? 1 : 0) - (m & B.D ? 1 : 0), x = (m & B.R ? 1 : 0) - (m & B.L ? 1 : 0); const a = [['↙', '↓', '↘'], ['←', '', '→'], ['↖', '↑', '↗']][d + 1][x + 1]; const b = ([[B.LP, 'LP'], [B.HP, 'HP'], [B.LK, 'LK'], [B.HK, 'HK'], [B.BL, 'BL'], [B.TH, 'TH'], [B.SU, 'SU']] as const).filter(([q]) => m & q).map(([, n]) => button(n, dev)).join(' + '); return [a, b].filter(Boolean).join(' '); }
export { h };
