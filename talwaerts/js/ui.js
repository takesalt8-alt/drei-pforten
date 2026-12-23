import { save, store } from './save.js';
import { TRACKS, AVALANCHE } from './tracks.js';
import { SUITS } from './skier.js';
import { clock, dez } from './util.js';
import { input } from './input.js';
export const $ = i => document.getElementById(i);
export const ALL = [...TRACKS, AVALANCHE], NAMES = ['Gold', 'Silber', 'Bronze'];
export const medal = (t, v) => v === undefined ? -1 : t.medals.findIndex(m => v <= m);
export const points = () => TRACKS.reduce((n, t) => { const m = medal(t, save.best[t.id]?.t); return n + (m < 0 ? 0 : 3 - m); }, 0);
const coin = m => `<i class="coin c${m}" title="${NAMES[m] || 'Keine Medaille'}"></i>`;
export const sign = t => t.endless ? '<span class="sign gelb"><i></i></span>' : `<span class="sign ${t.grade}">${t.nr}</span>`;
export const open = i => i == TRACKS.length || i < save.frei;

export function menu(sel) {
  $('signs').innerHTML = ALL.map((t, i) => `<button data-i="${i}" class="${i == sel ? 'sel' : ''}${open(i) ? '' : ' zu'}" aria-label="${t.name}${open(i) ? '' : ', gesperrt'}" aria-pressed="${i == sel}">${sign(t)}${t.endless || !open(i) ? '' : coin(medal(t, save.best[t.id]?.t))}</button>`).join('');
  const t = ALL[sel], b = save.best[t.id]?.t; $('m-name').textContent = t.name;
  $('m-info').textContent = open(sel) ? t.info : `Gesperrt. Fahr zuerst „${TRACKS[sel - 1].name}“ ins Ziel.`;
  $('m-best').innerHTML = t.endless ? (save.lawine ? `Rekord <b>${save.lawine} m</b>` : 'Noch kein Rekord') : `${b === undefined ? 'Noch keine Zeit' : `Bestzeit <b>${clock(b)}</b>`}<span class="ziele">${t.medals.map((m, i) => `<span>${coin(i)}${clock(m)}</span>`).join('')}</span>`;
  $('b-go').disabled = !open(sel);
}
export function panel(html, cls = '') { const u = $('ui'); u.className = 'on ' + cls; u.innerHTML = `<div class="card">${html}</div>`; (u.querySelector('button.main') || u.querySelector('button'))?.focus({ preventScroll: true }); return u; }
export const close = () => { $('ui').className = ''; $('ui').innerHTML = ''; };
const btn = (id, t, c = '') => `<button id="${id}" class="${c}">${t}</button>`;
export const bind = o => { for (const k in o) { const e = $(k); if (e) e.onclick = o[k]; } };

export function suits(done) {
  const p = points(), draw = () => { panel(`<h2>Anzug</h2><p>Jede Medaille zählt: Gold 3, Silber 2, Bronze 1. Du hast <b>${p} von 15</b> Punkten.</p><div class="suits">${SUITS.map(s => `<button data-s="${s.id}" ${p < s.need ? 'disabled' : ''} class="${save.anzug == s.id ? 'sel' : ''}"><span class="sw">${s.c.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${s.name}</b><small>${p < s.need ? `ab ${s.need} Punkten` : save.anzug == s.id ? 'angezogen' : 'frei'}</small></button>`).join('')}</div><div class="row">${btn('x-ok', 'Fertig', 'main')}</div>`, 'side');
    document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { save.anzug = +b.dataset.s; store(); done(true); draw(); }); bind({ 'x-ok': () => { close(); done(); } }); }; draw();
}
export function options(done, change) {
  const s = save.set, sl = (k, n) => `<label for="o-${k}"><span>${n}</span><input id="o-${k}" type="range" min="0" max="1" step=".05" value="${s[k]}"></label>`, ck = (k, n) => `<label for="o-${k}"><span>${n}</span><input id="o-${k}" type="checkbox" ${s[k] ? 'checked' : ''}></label>`;
  panel(`<h2>Optionen</h2><div class="opts">${sl('ton', 'Geräusche')}${sl('musik', 'Musik')}${ck('geist', 'Geist der Bestzeit zeigen')}${ck('wackeln', 'Kamera wackelt')}${ck('links', 'Touch-Knöpfe tauschen')}<label for="o-grafik"><span>Grafik</span><select id="o-grafik">${[['auto', 'Automatisch'], ['hoch', 'Hoch'], ['niedrig', 'Niedrig']].map(([v, n]) => `<option value="${v}" ${s.grafik == v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="row">${btn('x-help', 'Steuerung')}${btn('x-ok', 'Fertig', 'main')}</div>`);
  for (const k of Object.keys(s)) { const e = $('o-' + k); if (e) e.oninput = () => { s[k] = e.type == 'checkbox' ? e.checked : e.type == 'range' ? +e.value : e.value; store(); change(k); }; }
  bind({ 'x-ok': () => { close(); done(); }, 'x-help': () => help(() => options(done, change)) });
}
export function help(done) {
  const t = input.touch, r = t ? [['Ziehen links und rechts', 'lenken'], ['Nach vorn', 'Hocke: schneller, aber träger'], ['Nach hinten', 'bremsen'], ['Rechts tippen', 'springen']] : [['← → oder A D', 'lenken'], ['↑ oder W', 'Hocke: schneller, aber träger'], ['↓ oder S', 'bremsen'], ['Leertaste', 'springen'], ['R', 'neu starten'], ['Esc', 'Pause']];
  const a = t ? [['Seitlich halten', 'drehen'], ['Neu nach vorn oder hinten', 'Salto'], ['Rechts neu halten', 'Grab']] : [['← → halten', 'drehen'], ['↑ oder ↓ neu drücken', 'Salto'], ['Leertaste neu halten', 'Grab']], dl = l => `<dl>${l.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  panel(`<h2>So fährst du</h2><div class="two"><div><h3>Auf dem Schnee</h3>${dl(r)}</div><div><h3>In der Luft</h3>${dl(a)}</div></div><p>Jedes verpasste Tor kostet 1,5 Sekunden. Tricks, umgefahrene Schneemänner und knappe Vorbeifahrten ziehen Zeit ab. Lande mit den Ski in Fahrtrichtung, vorwärts oder rückwärts.</p><div class="row">${btn('x-ok', 'Verstanden', 'main')}</div>`, 'wide'); bind({ 'x-ok': () => { close(); done(); } });
}
export const pause = o => { panel(`<h2>Pause</h2><div class="col">${btn('x-go', 'Weiterfahren', 'main')}${btn('x-re', 'Neu starten')}${btn('x-op', 'Optionen')}${btn('x-me', 'Zur Pistenwahl')}</div>`); bind({ 'x-go': o.go, 'x-re': o.re, 'x-op': o.op, 'x-me': o.me }); };
export function result(t, r, o) {
  const m = r.medal, next = m == 0 ? '' : `Für ${NAMES[(m < 0 ? 3 : m) - 1]} fehlen ${dez(r.t - t.medals[(m < 0 ? 3 : m) - 1], 2)}\u00a0s.`;
  panel(`<div class="head">${sign(t)}<h2>${t.name}</h2></div><div class="big">${m >= 0 ? coin(m) : ''}<b>${clock(r.t)}</b></div><p>${r.rec ? (r.old === undefined ? 'Deine erste Zeit auf dieser Piste.' : `Neue Bestzeit, ${dez(r.old - r.t, 2)} s schneller.`) : `Bestzeit ${clock(r.old)}, ${dez(r.t - r.old, 2)} s dahinter.`} ${next}</p>
<table><tr><td>Fahrzeit<td>${clock(r.raw)}</tr><tr><td>Verpasste Tore: ${r.miss} von ${r.gates}<td>${r.miss ? '+' : ''}${dez(r.miss * 1.5)} s</tr><tr><td>Tricks und Schneemänner<td>${r.bonus ? '−' : ''}${dez(r.bonus)} s</tr><tr><td>Höchsttempo<td>${r.vmax} km/h</tr></table>${r.news ? `<p class="news">${r.news}</p>` : ''}<div class="row">${btn('x-me', 'Pistenwahl')}${btn('x-re', 'Nochmal', r.nx ? '' : 'main')}${r.nx ? btn('x-nx', 'Nächste Piste', 'main') : ''}</div>`, 'side'); bind({ 'x-re': o.re, 'x-me': o.me, 'x-nx': o.nx });
}
export function buried(r, o) { panel(`<div class="head">${sign(AVALANCHE)}<h2>Verschüttet</h2></div><div class="big"><b>${r.m} m</b></div><p>${r.rec ? 'Neuer Rekord.' : `Dein Rekord steht bei ${save.lawine} m.`} Die Bergwacht hat dich schon ausgegraben.</p><table><tr><td>Fahrzeit<td>${clock(r.raw)}</tr><tr><td>Tricks<td>${r.tricks}</tr><tr><td>Höchsttempo<td>${r.vmax} km/h</tr></table><div class="row">${btn('x-me', 'Pistenwahl')}${btn('x-re', 'Nochmal', 'main')}</div>`, 'side'); bind({ 'x-re': o.re, 'x-me': o.me }); }

export const pop = (txt, val, cls = '') => { const e = document.createElement('div'); e.className = 'pop ' + cls; e.innerHTML = '<span></span><b></b>'; e.firstChild.textContent = txt; e.lastChild.textContent = val || ''; const p = $('pops'); p.append(e); while (p.children.length > 3) p.firstChild.remove(); setTimeout(() => e.remove(), 1700); };
let tipT; export const tip = (t, ms = 4200) => { const e = $('tip'); clearTimeout(tipT); e.textContent = t; e.classList.toggle('on', !!t); if (t) tipT = setTimeout(() => e.classList.remove('on'), ms); };
