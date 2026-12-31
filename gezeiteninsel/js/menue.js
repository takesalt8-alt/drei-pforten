// Anzeigen, Baumenü und alle Bildschirme.
import { G, up, stufe, kosten, kann, platz, trage, ladung, naechste, wahl, naechsterTag, punkte, sterne, dauer, hat, fehlt } from './spiel.js';
import { ROH, BAU, STARK, TURMBAU, LEUTE, PLUS, STUFEN, ABEND, TAGE, peakOf, lowOf, FOGDAYS } from './daten.js';
import { S, iconURL } from './figuren.js';
import { save, sichern } from './speicher.js';
import { $, clamp, canvas } from './util.js';
import { ton, laut } from './ton.js';

export const IC = {}; const img = (n, c = '') => `<img class="px ${c}" src="${IC[n]}" alt="">`;
const preis = k => Object.keys(k).map(r => `<span class="${G.run && G.run.vorrat[r] < k[r] ? 'fehl' : ''}">${img(r)}${k[r]}</span>`).join('');
export function bilder() {
  for (const r in S.icon) IC[r] = iconURL(S.icon[r], 3); const b = { damm: S.damm[0][0], stein: S.damm[1][0], steg: S.steg, lager: S.lager, werk: S.werk, garten: S.garten[0], reuse: S.reuse, pumpe: S.pumpe[0], laterne: S.laterne, linse: S.linse, turm: S.turm5, krabbe: S.krabbe[0], held: S.held[0][0][0], fischerin: S.fischerin[0][0][0], zimmermann: S.zimmermann[0][0][0], funkerin: S.funkerin[0][0][0], sack: S.sack[1] }; for (const n in b) IC[n] = iconURL(b[n], 3);
  $('#vorrat').innerHTML = Object.keys(ROH).map(r => `<div class="chip" data-r="${r}">${img(r)}<b>0</b></div>`).join(''); $('#rucksack').innerHTML = `${img('sack')}<b></b><i></i>`;
}

// ---------- Leiste im Spiel ----------
let alt = {}; const setz = (k, v, f) => { if (alt[k] !== v) { alt[k] = v; f(v); } };
export const neuZeichnen = () => { alt = {}; };
export function hud() {
  const r = G.run, p = G.pl; if (!r || !p) return; const d = dauer(), m = platz();
  for (const k in ROH) setz('v' + k, r.vorrat[k] + '/' + m, () => { const e = $(`.chip[data-r=${k}]`); e.querySelector('b').textContent = r.vorrat[k]; e.classList.toggle('voll', r.vorrat[k] >= m); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (G.bau) bauUI(); });
  setz('lad', ladung() + '/' + trage(), v => { $('#rucksack b').textContent = v; $('#rucksack i').style.width = ladung() / trage() * 100 + '%'; $('#rucksack').classList.toggle('voll', ladung() >= trage()); });
  const rest = Math.ceil(d[G.phase] - G.t), n = { ebbe: 'Ebbe', warn: 'Flut naht', flut: r.tag === TAGE ? 'Sturmflut' : 'Flut' }[G.phase]; setz('ph', r.tag + G.phase + rest, () => { $('#tag').textContent = `Tag ${r.tag}`; $('#phase').textContent = n; $('#zeit').textContent = `${rest / 60 | 0}:${String(rest % 60).padStart(2, '0')}`; document.body.dataset.phase = G.phase; }); $('#lauf i').style.transform = `scaleX(${clamp(1 - G.t / d[G.phase], 0, 1)})`;
  const a = G.act, b = $('#tun'); setz('act', a ? a.key + a.label + (a.sub || '') + a.ok : '-', () => { b.classList.toggle('leer', !a); b.classList.toggle('nein', !!a && !a.ok); b.querySelector('strong').textContent = a ? a.label : ''; b.querySelector('small').textContent = a ? a.sub || (a.ok ? 'Halten' : '') : ''; b.querySelector('img').src = IC[!a ? 'held' : a.art === 'turm' ? 'turm' : a.art === 'wrack' ? 'sack' : 'damm']; });
  b.style.setProperty('--p', p.prog); $('#licht').style.setProperty('--p', 1 - p.lcd / (up('lampe') ? 2.2 : 3.6)); $('#licht').classList.toggle('bereit', p.lcd <= 0);
  setz('sp', G.speed, v => $('#vor').classList.toggle('an', v > 1)); setz('foot', G.foot < 100 ? G.foot | 0 : -1, v => { $('#turmnot').classList.toggle('aus', v < 0); if (v >= 0) $('#turmnot i').style.width = v + '%'; });
  if ((G.fr = (G.fr || 0) + 1) % 8 === 0) pegelBild();
}
function pegelBild() { const c = $('#pegel canvas'), g = c.getContext('2d'), n = naechste(), y = h => Math.round(70 - (clamp(h, -34, 40) + 34) / 74 * 66); g.clearRect(0, 0, 24, 74); g.fillStyle = '#f3e6c8'; g.fillRect(7, 2, 10, 70); for (const [a, b, f] of [[-34, 9, '#c6a676'], [9, 16, '#ebc992'], [16, 25, '#70a34f'], [25, 31, '#45804b'], [31, 40, '#cf4631']]) { g.fillStyle = f; g.fillRect(8, y(b), 8, y(a) - y(b)); } g.fillStyle = 'rgba(42,127,142,.86)'; g.fillRect(8, y(G.L), 8, 71 - y(G.L)); g.fillStyle = '#e4fbf5'; g.fillRect(6, y(G.L), 12, 1); g.fillStyle = '#ff5a3c'; const p = y(n.L); g.fillRect(3, p, 18, 2); g.fillRect(0, p - 2, 3, 6); setz('pg', n.L + '' + n.morgen, () => { $('#pegel span').textContent = n.morgen ? 'morgen' : 'heute'; }); }

let tq = []; export function toast(s, wichtig) { const e = document.createElement('div'); e.className = 'toast' + (wichtig ? ' rot' : ''); e.textContent = s; const b = $('#toasts'); if ([...b.children].some(c => c.textContent === s && !c.dataset.w)) return; b.append(e); while (b.children.length > 2) b.firstChild.remove(); setTimeout(() => { e.dataset.w = 1; e.classList.add('weg'); setTimeout(() => e.remove(), 300); }, wichtig ? 3800 : 2600); }
export function banner(a, b) { const e = $('#banner'); e.innerHTML = '<strong></strong><span></span>'; e.firstChild.textContent = a; e.lastChild.textContent = b || ''; e.classList.remove('an'); void e.offsetWidth; e.classList.add('an'); }
export function tipp(s, i) { const e = $('#tipp'); if (!s) { e.classList.add('aus'); return; } e.innerHTML = `${img(i || 'held')}<p></p>`; e.lastChild.textContent = s; e.classList.remove('aus'); }

// ---------- Baumenü ----------
export const KARTEN = [...Object.keys(BAU), 'weg'];
export function bauUI() {
  const l = $('#leiste'); if (!G.bau) return; if (!l.children.length) { l.innerHTML = KARTEN.map((k, i) => `<button data-k="${k}">${k === 'weg' ? '<svg class="px" viewBox="0 0 16 16"><path d="M3 2h3l2 4 2-4h3L10 8l3 6h-3l-2-4-2 4H3l3-6z" fill="#ff8d6b"/></svg>' : img(k)}<b>${k === 'weg' ? 'Abreißen' : BAU[k].name}</b><em></em></button>`).join(''); l.onclick = e => { const b = e.target.closest('button'); if (b) waehle(b.dataset.k); }; }
  for (const b of l.children) { const k = b.dataset.k; b.classList.toggle('an', G.bau.t === k); if (k === 'weg') { b.querySelector('em').textContent = 'halb zurück'; continue; } const ko = kosten(k), zu = BAU[k].braucht && !hat(BAU[k].braucht) || BAU[k].eins && hat(k); b.classList.toggle('arm', !kann(ko) || zu); b.querySelector('em').innerHTML = zu ? (BAU[k].eins ? 'steht schon' : 'Werkstatt nötig') : preis(ko); }
  const n = naechste(); $('#baumtext').innerHTML = `<p></p><small>Die rote Linie zeigt die Flut von <b>${n.morgen ? 'morgen' : 'heute'}</b>.</small>`; $('#baumtext p').textContent = G.bau.t === 'weg' ? 'Tippe auf ein Bauwerk. Heute Gebautes gibt es voll zurück, Älteres zur Hälfte.' : G.bau.t ? BAU[G.bau.t].text : 'Wähle etwas aus und tippe dann auf die Insel. Die Zeit läuft langsamer.';
}
export function waehle(k) { if (!G.bau) return; ton('knopf'); G.bau.t = G.bau.t === k ? null : k; G.ziel = null; bauUI(); const b = $(`#leiste [data-k=${k}]`); if (b) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }

// ---------- Bildschirme ----------
const ui = () => $('#ui'); export let offen = null;
export function zeig(name, html, kl = '') { offen = name; ui().className = 'an ' + kl; ui().innerHTML = html; ui().scrollTop = 0; document.body.classList.toggle('menu', name === 'haupt'); }
export function zu() { offen = null; ui().className = ''; ui().innerHTML = ''; document.body.classList.remove('menu'); }
const klick = (map) => { ui().onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; ton('knopf'); map[b.dataset.a] && map[b.dataset.a](b.dataset.v, b); }; };
export const tun = {}; // wird von main.js gefüllt

export function haupt() {
  const l = save.lauf; zeig('haupt', `<div class="titel"><h1>Gezeiten&shy;insel</h1><p>Zehn Tage, ein kaputter Leuchtturm und ein Meer, das jeden Abend zurückkommt.</p></div>
  <nav>${l ? `<button class="gross" data-a="weiter">Weiterspielen<small>Tag ${l.tag}${l.endlos || l.tag > TAGE ? ', endlos' : ''}, ${STUFEN[l.stufe].name}</small></button>` : ''}<button class="${l ? '' : 'gross'}" data-a="neu">Neues Spiel</button>${save.frei ? `<button data-a="endlos">Endlosmodus${save.endlos ? `<small>Bestwert: ${save.endlos} Tage</small>` : ''}</button>` : ''}<div class="zwei"><button data-a="hilfe">So geht’s</button><button data-a="opt">Optionen</button></div></nav>`, 'haupt');
  klick({ weiter: () => tun.weiter(), neu: () => stufenwahl(false), endlos: () => stufenwahl(true), hilfe: () => hilfe(haupt), opt: () => optionen(haupt) });
}
function stufenwahl(endlos) {
  zeig('stufe', `<div class="tafel"><h2>${endlos ? 'Endlosmodus' : 'Neues Spiel'}</h2>${save.lauf ? `<p class="hinweis">Dein Stand von Tag ${save.lauf.tag} wird dabei ersetzt.</p>` : endlos ? '<p>Das Wasser steigt jeden Tag weiter. Wie lange hältst du durch?</p>' : '<p>Wie schlecht gelaunt soll das Meer sein?</p>'}<div class="wahl">${STUFEN.map((s, i) => `<button data-a="los" data-v="${i}" class="${i === save.stufe ? 'an' : ''}"><b>${s.name}</b><span>${s.text}</span>${save.best[s.id] && !endlos ? `<small>Bestwert ${save.best[s.id].toLocaleString('de-DE')}</small>` : ''}</button>`).join('')}</div><button data-a="zur">Zurück</button></div>`);
  klick({ los: v => tun.neu(+v, endlos), zur: haupt });
}
export function hilfe(zurueck) {
  const z = [['held', 'Bei Ebbe', 'Lauf hinaus auf den Meeresboden und sammle. Weiter draußen liegt Besseres. Kisten und Wracks lohnen sich am meisten.'], ['turm', 'Abladen', 'Am Leuchtturm legst du alles ab. Dort baust du auch seine fünf Abschnitte. Die Lampe braucht eine Linse aus einem Wrack weit draußen.'], ['damm', 'Bei Flut', 'Das Wasser steigt jeden Tag höher und schwemmt Treibgut an. Schließ gefährdete Stellen mit Dämmen, ohne Lücke, auch nicht über Eck. Lecks stopfst du mit dem großen Knopf.'], ['garten', 'Essen', 'Jeder auf der Insel isst abends 1. Hunger macht langsam, ein voller Vorrat gibt ein Festmahl und macht schnell.'], ['krabbe', 'Krabben', 'Sie klauen aus dem Rucksack und später aus dem Lager. Mit der Lampe verjagst du sie.'], ['linse', 'Ziel', 'Am zehnten Tag kommt die Sturmflut. Bis dahin muss die Lampe brennen, und das Wasser darf nicht in den Turm.']];
  zeig('hilfe', `<div class="tafel breit"><h2>So geht’s</h2><div class="punkte">${z.map(([i, a, b]) => `<div>${img(i)}<p><b>${a}</b>${b}</p></div>`).join('')}</div><p class="tasten">Am PC: WASD laufen, E halten zum Benutzen, B bauen, F Lampe, T schneller, Esc Pause.</p><button class="gross" data-a="zur">Verstanden</button></div>`); klick({ zur: zurueck });
}
export function optionen(zurueck) {
  const s = save.set, voll = document.fullscreenEnabled; zeig('opt', `<div class="tafel"><h2>Optionen</h2><label class="regler">Musik<input id="o-musik" type="range" min="0" max="1" step=".05" value="${s.musik}"></label><label class="regler">Geräusche<input id="o-ton" type="range" min="0" max="1" step=".05" value="${s.ton}"></label><label class="schalter"><span>Linkshänder<small>Laufen rechts, Knöpfe links</small></span><input id="o-links" type="checkbox" ${s.links ? 'checked' : ''}></label><label class="schalter"><span>Weniger Bewegung<small>Kein Wackeln, keine Blitze</small></span><input id="o-ruhig" type="checkbox" ${s.ruhig ? 'checked' : ''}></label>${voll ? '<button data-a="voll">Vollbild an oder aus</button>' : ''}<button class="gross" data-a="zur">Fertig</button></div>`);
  ui().querySelectorAll('input').forEach(i => i.addEventListener('input', () => { const k = i.id.slice(2); s[k] = i.type === 'checkbox' ? i.checked : +i.value; laut(); document.body.classList.toggle('links', s.links); sichern(); })); klick({ zur: zurueck, voll: () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p && p.catch && p.catch(() => { }); } });
}
export function pause() {
  const r = G.run, s = TURMBAU[r.turm]; zeig('pause', `<div class="tafel"><h2>Pause</h2><p>Tag ${r.tag}, ${stufe().name}. Gespeichert wird zu Beginn jedes Tages.</p>${s ? `<div class="ziel">${img('turm')}<p><b>Nächster Abschnitt: ${s.name}</b><span class="preis">${preis(s.k)}${s.linse ? `<span class="${r.linse ? '' : 'fehl'}">${img('linse')}${r.linse ? 'da' : 'fehlt'}</span>` : ''}</span></p></div>` : ''}${leuteZeile(r)}${plusZeile(r)}<button class="gross" data-a="los">Weiter</button><div class="zwei"><button data-a="hilfe">So geht’s</button><button data-a="opt">Optionen</button></div><button data-a="ende">Zum Hauptmenü</button></div>`);
  klick({ los: () => tun.los(), hilfe: () => hilfe(pause), opt: () => optionen(pause), ende: () => tun.menue() });
}
const leuteZeile = r => r.leute.length ? `<div class="crew">${r.leute.map(l => `<div>${img(l)}<p><b>${LEUTE[l].name}</b>${LEUTE[l].text}</p></div>`).join('')}</div>` : '';
const plusZeile = r => { const p = PLUS.filter(q => r.plus[q.id]); return p.length ? `<p class="plus">${p.map(q => q.name + (r.plus[q.id] > 1 ? ' ×' + r.plus[q.id] : '')).join(', ')}</p>` : ''; };
export function fund(id) {
  const l = id === 'linse' ? { name: 'Die Linse', fund: 'Schwer, staubig und ohne Kratzer. Damit kann die Lampe wieder brennen, sobald der Turm hoch genug ist.' } : LEUTE[id]; zeig('fund', `<div class="tafel klein">${img(id, 'portrait')}<h2>${l.name}</h2><p>${l.fund}</p><button class="gross" data-a="los">Weiter</button></div>`); klick({ los: () => tun.los() });
}
function profil(c, heute, morgen) { // Querschnitt der Insel mit den Wasserständen
  const g = c.getContext('2d'), w = c.width, h = c.height, y = v => Math.round(h - 4 - v * 1.15), land = x => x < 52 ? x / 52 * 9 : x < 106 ? 9 + (x - 52) / 54 * 5.5 : x < 176 ? 17 + (x - 106) / 70 * 5 : 28 + (x - 176) / 84 * 2; g.fillStyle = '#e59a86'; g.fillRect(0, 0, w, h); g.fillStyle = '#efb08c'; g.fillRect(0, h * .3, w, h); g.fillStyle = '#f7cf9b'; g.fillRect(0, h * .55, w, h);
  const t = S['turm' + G.run.turm]; g.drawImage(t, 0, 0, 64, 122, 204, y(29) - 43, 24, 46); for (let x = 0; x < w; x++) { const v = land(x), Y = y(v); if (v < morgen) { g.fillStyle = '#2a7f8e'; g.fillRect(x, y(morgen), 1, h); if ((x + (x >> 3)) % 7 < 3) { g.fillStyle = '#a8dcc6'; g.fillRect(x, y(morgen), 1, 1); } } g.fillStyle = v >= 28 ? '#45804b' : v >= 17 ? '#70a34f' : '#ebc992'; g.fillRect(x, Y, 1, 3); g.fillStyle = v < 17 ? '#cf9f66' : '#7d5b47'; g.fillRect(x, Y + 3, 1, h); if (v < morgen) { g.fillStyle = 'rgba(31,103,124,.45)'; g.fillRect(x, Y, 1, h); } }
  g.fillStyle = '#fff6dc'; for (let x = 0; x < w; x += 6) if (land(x) < heute + 1.5) g.fillRect(x, y(heute), 3, 1);
}
export function abend(b) {
  const r = G.run, w = wahl(), n = r.tag + 1, kommt = n === TAGE && !r.endlos, funk = r.leute.includes('funkerin'); const zone = v => v > 31 ? 'über den Hügel' : v > 27.9 ? 'auf den Hügel' : v > 22 ? 'über die ganze Wiese' : v > 17 ? 'auf die Wiese' : v > 13 ? 'über den ganzen Strand' : v > 9 ? 'auf den Strand' : 'bis kurz vor den Strand';
  const vor = [kommt ? 'Morgen kommt die <b>Sturmflut</b>. Sie steigt über den Hügel, also braucht der Turm einen geschlossenen Ring aus Dämmen.' : `Morgen steigt das Wasser <b>${zone(peakOf(n))}</b>.`]; const neu = G.land.wr.filter(q => q.h > lowOf(n) + .8 && q.h <= lowOf(r.tag) + .8 && !(q.id === 'linse' ? r.linse : r.leute.includes(q.id))); if (neu.length) vor.push(`Die Ebbe legt morgen ein Wrack frei: <b>${neu.map(q => q.name).join(' und ')}</b>.`); if (funk) vor.push(`Übermorgen: ${zone(peakOf(n + 1))}.${FOGDAYS(n) ? ' Morgen früh gibt es Nebel.' : ''}`);
  zeig('abend', `<div class="tafel breit abend"><section><h2>Abend, Tag ${r.tag}</h2><p class="spruch">${r.tag <= 10 ? ABEND[r.tag - 1] : ABEND[(r.tag * 3) % 8]}</p><canvas class="profil" width="260" height="84"></canvas><p>${vor.join(' ')}</p><ul><li><span>Gefunden</span><b>${b.funde}</b></li>${b.treibgut ? `<li><span>Treibgut</span><b>+${b.treibgut} Holz</b></li>` : ''}<li class="${b.verlust ? 'rot' : ''}"><span>Weggespült</span><b>${b.verlust || 'nichts'}</b></li>${b.essen.map(([a, v]) => `<li><span>${a}</span><b>${v > 0 ? '+' + v : '−' + -v} Essen</b></li>`).join('')}<li class="${b.hunger ? 'rot' : ''}"><span>${b.hunger ? 'Zu wenig Essen, morgen läufst du langsamer' : 'Essen übrig'}</span><b>${r.vorrat.food}</b></li></ul></section>
  <section><h3>Such dir etwas aus</h3><div class="wahl">${w.map(p => `<button data-a="nimm" data-v="${p.id}"><b>${p.name}${up(p.id) ? ' ' + 'II III IV'.split(' ')[up(p.id) - 1] : ''}</b><span>${p.text}</span></button>`).join('') || '<button data-a="nimm" data-v=""><b>Ausschlafen</b><span>Du hast schon alles.</span></button>'}</div></section></div>`, 'nacht');
  profil(ui().querySelector('.profil'), peakOf(r.tag), peakOf(n)); klick({ nimm: v => { klick({}); tun.naechster(v || null); } });
}
const stern = v => `<svg viewBox="0 0 16 16" class="stern ${v ? 'an' : ''}"><path d="M8 1l2 5h5l-4 3 2 6-5-4-5 4 2-6-4-3h5z"/></svg>`;
export function sieg(neu) {
  const r = G.run, s = sterne(r), p = punkte(r); zeig('sieg', `<div class="tafel klein"><div class="sterne">${[1, 2, 3].map(i => stern(s >= i)).join('')}</div><h2>Das Licht brennt</h2><p>Die Sturmflut ist durch, der Turm steht, und am Horizont hupt ein Schiff. Es fährt sogar in deine Richtung.</p><ul><li><span>Turm repariert und Sturm überstanden</span><b>1 Stern</b></li><li class="${r.leute.length === 3 ? '' : 'matt'}"><span>Alle drei gerettet</span><b>${r.leute.length} von 3</b></li><li class="${r.stat.weg ? 'matt' : ''}"><span>Nie von der Flut erwischt</span><b>${r.stat.weg ? r.stat.weg + '×' : 'geschafft'}</b></li><li><span>Punkte</span><b>${p.toLocaleString('de-DE')}${neu ? ', Bestwert' : ''}</b></li></ul><button class="gross" data-a="weiter">Auf der Insel bleiben<small>Endlos weiterspielen</small></button><button data-a="ende">Zum Hauptmenü</button></div>`); klick({ weiter: () => tun.endlosWeiter(), ende: () => tun.menue() });
}
export function ende(art, neu) {
  const r = G.run, e = r.endlos || r.tag > TAGE; zeig('ende', `<div class="tafel klein"><h2>${art === 'dunkel' ? 'Kein Licht, kein Schiff' : e ? `${r.tag - 1} Tage durchgehalten` : 'Der Turm steht im Wasser'}</h2><p>${art === 'dunkel' ? 'Du hast die Sturmflut überlebt. Leider ist das Schiff im Dunkeln vorbeigefahren. Beim nächsten Mal muss die Lampe bis Tag 10 brennen.' : e ? 'Das Meer hat gewonnen. Es hatte auch mehr Zeit.' : `Die Flut kam bis in den Turm. ${r.tag === TAGE ? 'Gegen die Sturmflut hilft ein geschlossener Ring aus Dämmen direkt um den Turm.' : 'Schließ die Dämme ohne Lücke und stopf Lecks sofort.'}`}</p><ul><li><span>Tag</span><b>${r.tag}</b></li><li><span>Turm</span><b>${r.turm} von 5</b></li><li><span>Gerettet</span><b>${r.leute.length} von 3</b></li><li><span>Punkte</span><b>${punkte(r).toLocaleString('de-DE')}${neu ? ', Bestwert' : ''}</b></li></ul>${save.lauf ? `<button class="gross" data-a="nochmal">Tag ${save.lauf.tag} nochmal versuchen</button>` : ''}<button data-a="neu">Neues Spiel</button><button data-a="ende">Zum Hauptmenü</button></div>`); klick({ nochmal: () => tun.weiter(), neu: () => stufenwahl(false), ende: () => tun.menue() });
}
