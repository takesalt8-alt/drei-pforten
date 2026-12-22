import { save, store } from './save.js';
import { inp, lock } from './input.js';
import { NOTES, ORDER, LOG, ENDS } from './story.js';
import { W, H, I, solid, zone, ZONES, Z } from './map.js';
import * as A from './audio.js';
const $ = i => document.getElementById(i), ui = $('ui'); let back = null, G = null; export const bind = g => { G = g; };
function show(html, onBack) { ui.innerHTML = html; ui.classList.add('on'); ui.scrollTop = 0; back = onBack; const b = ui.querySelector('[data-f],button'); if (b && !inp.touch) b.focus(); ui.querySelectorAll('button').forEach(b => b.addEventListener('click', () => A.ui('click'))); }
export const hide = () => { ui.classList.remove('on'); ui.innerHTML = ''; back = null; };
export const open = () => ui.classList.contains('on');
const on = (s, f) => ui.querySelectorAll(s).forEach(e => e.addEventListener('click', () => f(e.dataset)));
addEventListener('keydown', e => { if (!open() || !back) return; if (e.code === 'Escape' || e.code === 'KeyE' && ui.querySelector('.paper')) { e.preventDefault(); e.stopImmediatePropagation(); const b = back; b(); } }, true);
const DN = ['Ruhig', 'Normal', 'Albtraum'];
export function title() {
  const r = save.run; show(`<div class="title"><h1>Letzter<br>Zug</h1><ul class="stops">${r ? `<li><button data-a="cont" data-f>Weiterspielen<small>${r.fuses.length} von 5 Sicherungen, ${DN[r.diff]}</small></button></li>` : ''}<li><button data-a="new" ${r ? '' : 'data-f'}>Neue Schicht</button></li><li><button data-a="opt">Einstellungen</button></li><li><button data-a="help">Steuerung</button></li></ul><p class="foot">Am besten im Dunkeln und mit Kopfhörern. Das Spiel enthält Schreckmomente und flackerndes Licht.${Object.keys(save.ends).length ? ` Gefundene Enden: ${Object.keys(save.ends).length} von 2.` : ''}</p></div>`, null);
  on('[data-a]', d => { A.init(save.set.vol); ({ cont: () => G.start(null, true), new: levels, opt: () => options(title), help: () => help(title) })[d.a](); });
}
function levels() {
  show(`<div class="sheet"><div class="plate"><h2>Neue Schicht</h2><div class="levels"><button data-d="0"><b>Ruhig</b>Er hört und sieht schlechter. Du wachst nach jedem Fang wieder auf.</button><button data-d="1" data-f><b>Normal</b>Er lernt mit jeder Sicherung dazu. Nach dem vierten Fang ist Schluss.</button><button data-d="2"><b>Albtraum</b>Scharfe Sinne, schnelle Schritte, kaum Batterien. Ein Fang, und es ist vorbei.</button></div><div class="row"><button class="b q" data-a>Zurück</button></div></div></div>`, title); on('[data-d]', d => G.start(+d.d)); on('[data-a]', title);
}
export function options(ret) {
  const s = save.set, r = (k, t, a, b, st) => `<label>${t}<input type="range" id="o-${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`, c = (k, t) => `<label>${t}<input type="checkbox" id="o-${k}" ${s[k] ? 'checked' : ''}></label>`;
  show(`<div class="sheet"><div class="plate"><h2>Einstellungen</h2><div class="opt">${r('vol', 'Lautstärke', 0, 1, .05)}${r('bright', 'Helligkeit', .7, 1.5, .05)}${r('sens', 'Empfindlichkeit', .3, 2.5, .1)}<label>Grafik<select id="o-q">${[['auto', 'Automatisch'], ['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch']].map(([v, t]) => `<option value="${v}" ${s.q === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${c('guide', 'Pfeil zum nächsten Ziel')}${c('subs', 'Geräusche als Text')}${c('shake', 'Kamera wackelt beim Gehen')}${c('inv', 'Blick hoch/runter umkehren')}${c('left', 'Linkshänder (Touch)')}</div><div class="row"><button class="b" data-a data-f>Fertig</button></div></div></div>`, ret);
  for (const e of ui.querySelectorAll('input,select')) e.addEventListener('input', () => { const k = e.id.slice(2); s[k] = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value; store(); G.applySet(); }); on('[data-a]', ret);
}
export function help(ret) {
  show(`<div class="sheet"><div class="plate"><h2>Steuerung</h2><dl>${inp.touch ? '<dt>Gehen</dt><dd>Linker Daumen auf den Schirm und ziehen</dd><dt>Rennen</dt><dd>Daumen weit nach vorn über den Ring ziehen</dd><dt>Umsehen</dt><dd>Rechts wischen</dd><dt>Knöpfe</dt><dd>Hand: benutzen. Figur: schleichen. Lampe: an und aus</dd>' : '<dt>W A S D</dt><dd>Gehen</dd><dt>Maus</dt><dd>Umsehen, Klick benutzt, Rechtsklick schaltet die Lampe</dd><dt>Umschalt</dt><dd>Rennen, laut und nur kurz</dd><dt>C</dt><dd>Schleichen, fast lautlos</dd><dt>E</dt><dd>Benutzen, aufheben, verstecken</dd><dt>F</dt><dd>Taschenlampe</dd><dt>Esc</dt><dd>Pause mit Fluchtplan</dd>'}<dt>Pfeil</dt><dd>Zeigt den Weg zum nächsten Ziel, bei einer Jagd zum nächsten Versteck</dd><dt>Kanten</dt><dd>Einfach dagegenlaufen, dann kletterst du hoch</dd></dl><div class="row"><button class="b" data-a data-f>Zurück</button></div></div></div>`, ret); on('[data-a]', ret);
}
export function pause(ret, quit) {
  const n = G.run.notes; show(`<div class="sheet"><div class="plate"><h2>Fluchtplan</h2><canvas id="map" width="1280" height="560"></canvas><p class="cap">${G.goalText()}</p><div class="docs">${ORDER.map(k => n.includes(k) ? `<button data-n="${k}">${NOTES[k].t}</button>` : '').join('')}<button disabled>${n.length} von 7 Dokumenten</button></div><div class="row"><button class="b" data-a="go" data-f>Weiter</button><button class="b q" data-a="opt">Einstellungen</button><button class="b q" data-a="help">Steuerung</button><button class="b q" data-a="quit">Zum Titel</button></div></div></div>`, ret);
  drawMap($('map')); const me = () => pause(ret, quit); on('[data-n]', d => note(d.n, me)); on('[data-a]', d => ({ go: ret, opt: () => options(me), help: () => help(me), quit })[d.a]());
}
function drawMap(cv) {
  const g = cv.getContext('2d'), s = 10, oy = -10; g.fillStyle = '#081a16'; g.fillRect(0, 0, 1280, 560); const V = G.run.vis; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const c = I(x, z), q = zone[c]; if (solid[c]) continue; const k = ZONES[q].key, seen = V.includes(q); g.fillStyle = !seen ? '#12302a' : k === 'track' || k === 'tunnel' || k === 'cross' ? '#2b2a26' : k === 'corr' || k === 'stairs' ? '#3d5a52' : k === 'train' ? '#7a3226' : '#5f8076'; g.fillRect(x * s, z * s + oy, s + .5, s + .5); }
  const nar = cv.clientWidth < 500; g.font = `600 ${nar ? 34 : 17}px Overpass`; g.textAlign = 'center'; const lab = { staff: [32, 20], signal: [45, 20.6], trafo: [60.5, 20], store: [73.5, 20], fan: [33, 8], lost: [46, 8], pump: [61, 8], beds: [75, 8], hall: [56, 39.4], mezz: [107, 41], office: [107.5, 26.3], wc: [108.5, 53], train: [58, 32.9], exit: [121.5, 39.8], cross: [7.5, 39], kiosk: [114, 32.3] };
  for (const k in lab) { if (nar && !['signal', 'hall', 'mezz', 'exit', 'office'].includes(k)) continue; const [x, z] = lab[k], seen = V.includes(Z[k]); g.fillStyle = k === 'signal' ? '#ffd467' : seen ? '#f0ebda' : '#7d9a91'; g.fillText(nar && k === 'mezz' ? 'Oben' : k === 'train' ? 'Zug' : k === 'cross' ? 'Quer' : ZONES[Z[k]].name, x * s, z * s + oy); }
  const f = G.world.fusebox; g.fillStyle = '#ffd467'; g.beginPath(); g.moveTo(f.x * s + 12, f.z * s + oy - 14); g.lineTo(f.x * s + 3, f.z * s + oy + 3); g.lineTo(f.x * s + 11, f.z * s + oy + 3); g.lineTo(f.x * s + 5, f.z * s + oy + 17); g.lineTo(f.x * s + 22, f.z * s + oy - 3); g.lineTo(f.x * s + 13, f.z * s + oy - 3); g.fill();
  const p = G.player; g.save(); g.translate(p.x * s, p.z * s + oy); g.rotate(-p.yaw); g.fillStyle = '#ff5a3c'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fill(); g.stroke(); g.restore();
}
export function note(k, ret) { const n = k === 'log' ? LOG : NOTES[k]; show(`<div class="sheet"><div class="paper ${n.k}">${n.h}</div><button class="b under" data-a data-f>${k === 'log' ? 'Eintragen' : 'Weglegen'}</button></div>`, ret); on('[data-a]', ret); }
export function strip(cs, ret) { show(`<div class="sheet"><div class="strip"></div><button class="b under" data-a data-f>Weglegen</button></div>`, ret); const s = ui.querySelector('.strip'); cs.forEach(c => s.append(c)); on('[data-a]', ret); }
export function ending(k, ret, extra = '') { const e = ENDS[k]; show(`<div class="end"><p class="k">${e.n}</p><h1>${e.t}</h1>${e.l.map((t, i) => `<p style="animation-delay:${.8 + i * 2.4}s">${t}</p>`).join('')}<p style="animation-delay:${1 + e.l.length * 2.4}s" class="cap">${extra}</p><div class="row"><button class="b" data-a>Zum Titel</button></div></div>`, null); on('[data-a]', ret); }
// Anzeigen im Spiel
let gT = 0, tT = 0; export function goal(t) { const e = $('goal'); e.textContent = t; e.classList.add('on'); gT = 9; }
export function tip(t, s = 5) { const e = $('tip'); e.textContent = t; e.classList.add('on'); tT = s; }
const subs = []; export function sub(t, sfx, s = 3) { if (sfx && !save.set.subs) return; if (subs.some(q => q.t === t)) return; const p = document.createElement('p'); p.textContent = t; if (sfx) p.className = 'sfx'; $('sub').append(p); subs.push({ t, p, s }); if (subs.length > 3) subs.shift().p.remove(); }
export function clearSubs() { while (subs.length) subs.pop().p.remove(); $('tip').classList.remove('on'); tT = 0; }
let last = ''; export function hud(dt, g, act) {
  if (gT > 0 && (gT -= dt) <= 0) $('goal').classList.remove('on'); if (tT > 0 && (tT -= dt) <= 0) $('tip').classList.remove('on'); for (let i = subs.length - 1; i >= 0; i--) if ((subs[i].s -= dt) <= 0) subs.splice(i, 1)[0].p.remove();
  const p = g.player, k = [act && act.label, g.run.fuses.length, g.run.placed, Math.round(p.battery * 40), p.lamp, p.crouch, p.hidden && p.hidden.id, p.hasLamp, Math.round(p.stam * 60), p.tired].join('|'); if (k === last) return; last = k;
  $('act').classList.toggle('on', !!act); $('dot').classList.toggle('on', !!act); $('b-use').classList.toggle('hot', !!act); if (act) $('act').lastElementChild.textContent = act.label; $('fuses').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < g.run.placed ? 'in' : i < g.run.fuses.length ? 'on' : ''}"></i>`).join(''); $('bat').style.visibility = p.hasLamp ? '' : 'hidden'; $('bat').firstElementChild.style.transform = `scaleX(${p.battery})`; $('bat').classList.toggle('low', p.battery < .2); $('b-lamp').classList.toggle('on', p.lamp); $('b-crouch').classList.toggle('on', p.crouch); $('stam').classList.toggle('on', p.stam < .98); $('stam').classList.toggle('tired', p.tired); $('stam').firstElementChild.style.width = p.stam * 100 + '%';
  const s = $('slats'); s.className = p.hidden ? 'on ' + p.hidden.type : s.className.replace('on ', '').trim();
}
let gl = ''; export function guide(o) { // o: {a: Winkel zur Blickrichtung, t: Text, warn}
  const e = $('guide'); e.classList.toggle('on', !!o); if (!o) return; e.firstElementChild.style.transform = `rotate(${-o.a}rad)`; e.classList.toggle('warn', !!o.warn); if (o.t !== gl) e.lastElementChild.textContent = gl = o.t;
}
export const live = v => { document.body.classList.toggle('live', v); $('hud').classList.toggle('on', v); };
export { lock };
