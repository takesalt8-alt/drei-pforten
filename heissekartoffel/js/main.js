{
const MIN_SEK = 30, MAX_SEK = 60; // Dauer einer Runde: jedes Mal neu ausgelost
const MAX_SPIELER = 12;
document.body.insertAdjacentHTML('afterbegin', VERLAEUFE);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const zufall = liste => liste[Math.floor(Math.random() * liste.length)];

/* ---------- Speichern ---------- */
const laden = (k, sonst) => { try { return JSON.parse(localStorage.getItem('kartoffel.' + k)) ?? sonst; } catch (e) { return sonst; } };
const sichern = (k, v) => { try { localStorage.setItem('kartoffel.' + k, JSON.stringify(v)); } catch (e) {} };

const opt = Object.assign({ namen: ['', '', ''], leben: 3, arten: ['mit', 'ohne'], eigene: '', ton: true }, laden('opt', {}));
let benutzt = laden('benutzt', []); // schon gezeigte Kategorien
let S = laden('spiel', null);       // laufendes Spiel: {spieler:[{n,l,raus}], max, dran, runde}
// Jeder Name hat eine feste Figur; ältere Spielstände kennen noch keine
const freieFigur = () => { const f = FIGUREN.findIndex((_, i) => !opt.figuren.includes(i)); return f < 0 ? 0 : f; };
if (!Array.isArray(opt.figuren)) opt.figuren = [];
opt.figuren.length = Math.min(opt.figuren.length, opt.namen.length);
while (opt.figuren.length < opt.namen.length) opt.figuren.push(freieFigur());
S?.spieler.forEach((p, i) => { p.f ??= i; });
const optSichern = () => sichern('opt', opt);
const spielSichern = () => sichern('spiel', S);

function zeige(seite) {
  for (const m of document.querySelectorAll('main')) m.hidden = m.id !== seite;
  document.body.dataset.seite = seite;
  document.body.style.removeProperty('--hitze');
  scrollTo(0, 0);
}

/* ---------- Startseite ---------- */
function maleNamen() {
  $('namen').innerHTML = opt.namen.map((n, i) => `<li><button class="figur" data-figur="${i}" aria-label="Figur wechseln: ${FIGUREN[opt.figuren[i]][0]}">${kopf(opt.figuren[i])}</button><input id="name-${i}" data-i="${i}" maxlength="16" autocomplete="off" enterkeyhint="next" aria-label="Name von Spieler ${i + 1}" placeholder="Spieler ${i + 1}" value="${esc(n)}">${opt.namen.length > 2 ? `<button data-weg="${i}" aria-label="Spieler ${i + 1} entfernen"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button>` : ''}</li>`).join('');
  $('dazu').hidden = opt.namen.length >= MAX_SPIELER;
}
function maleWahl() {
  $('leben').innerHTML = [1, 2, 3, 5].map(n => `<button data-v="${n}" aria-pressed="${opt.leben === n}" aria-label="${n} Leben">${n}${minikartoffel}</button>`).join('');
  $('arten').innerHTML = [['mit', 'Mit Buchstabe'], ['ohne', 'Ohne Buchstabe'], ['eigene', 'Eigene']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${opt.arten.includes(v)}">${t}</button>`).join('');
  $('eigenfeld').hidden = !opt.arten.includes('eigene');
}
function maleTon() {
  Ton.an = opt.ton;
  for (const b of document.querySelectorAll('.ton')) { b.textContent = opt.ton ? 'Ton ist an' : 'Ton ist aus'; b.setAttribute('aria-pressed', opt.ton); }
}
function startseite() {
  maleNamen(); maleWahl(); maleTon();
  $('hinweis').textContent = '';
  $('fortsetzen').hidden = !S;
  zeige('start');
}
function spielerDazu() {
  if (opt.namen.length >= MAX_SPIELER) return;
  opt.namen.push(''); opt.figuren.push(freieFigur()); optSichern(); maleNamen();
  $('name-' + (opt.namen.length - 1)).focus();
}
$('namen').addEventListener('input', e => { opt.namen[e.target.dataset.i] = e.target.value; optSichern(); });
$('namen').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.dataset.i) return;
  const n = $('name-' + (+e.target.dataset.i + 1));
  if (n) n.focus(); else if (e.target.value.trim()) spielerDazu(); else e.target.blur();
});
$('namen').addEventListener('click', e => {
  const b = e.target.closest('[data-weg]');
  if (b) { opt.namen.splice(+b.dataset.weg, 1); opt.figuren.splice(+b.dataset.weg, 1); optSichern(); maleNamen(); }
  const f = e.target.closest('[data-figur]');
  if (f) { // nächste Figur, die noch niemand hat
    const i = +f.dataset.figur; let n = opt.figuren[i];
    do n = (n + 1) % FIGUREN.length; while (n !== opt.figuren[i] && opt.figuren.includes(n));
    opt.figuren[i] = n; optSichern(); maleNamen(); document.querySelector(`[data-figur="${i}"]`).focus({ preventScroll: true });
  }
});
$('dazu').onclick = spielerDazu;
$('leben').onclick = e => { const b = e.target.closest('button'); if (b) { opt.leben = +b.dataset.v; optSichern(); maleWahl(); } };
$('arten').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const v = b.dataset.v;
  opt.arten = opt.arten.includes(v) ? opt.arten.filter(x => x !== v) : [...opt.arten, v];
  $('hinweis').textContent = '';
  optSichern(); maleWahl();
};
$('eigene').value = opt.eigene;
$('eigene').oninput = e => { opt.eigene = e.target.value; $('hinweis').textContent = ''; optSichern(); };
for (const b of document.querySelectorAll('.ton')) b.onclick = () => { opt.ton = !opt.ton; optSichern(); maleTon(); };

/* ---------- Kategorien ziehen, ohne Wiederholung ---------- */
function topf() {
  const t = [];
  if (opt.arten.includes('mit')) for (const [w, bs] of MIT_BUCHSTABE) t.push([...bs].map(b => ({ w, b })));
  if (opt.arten.includes('ohne')) for (const w of OHNE_BUCHSTABE) t.push([{ w }]);
  if (opt.arten.includes('eigene')) for (const w of new Set(opt.eigene.split('\n').map(z => z.trim().slice(0, 80)).filter(Boolean))) t.push([{ w }]);
  return t; // je Wort eine Gruppe
}
const schluessel = k => k.w + '|' + (k.b || '');
let kat = null;
function zieheKategorie() {
  const alle = topf(), frisch = l => l.map(g => g.filter(k => !benutzt.includes(schluessel(k)))).filter(g => g.length);
  let rest = frisch(alle);
  if (!rest.length) { benutzt = []; rest = alle; }
  // Mit und ohne Buchstabe kommen gleich oft vor; dasselbe Wort nicht zweimal nacheinander
  const mit = rest.filter(g => g[0].b), ohne = rest.filter(g => !g[0].b);
  let l = !mit.length ? ohne : !ohne.length ? mit : Math.random() < .5 ? mit : ohne;
  const anders = l.filter(g => g[0].w !== kat?.w);
  if (anders.length) l = anders;
  kat = zufall(zufall(l));
  benutzt.push(schluessel(kat));
  sichern('benutzt', benutzt);
}

/* ---------- Ablauf ---------- */
const lebt = i => S.spieler[i].l > 0;
function naechster(i, schritt = 1) {
  const n = S.spieler.length;
  do i = (i + schritt + n) % n; while (!lebt(i));
  return i;
}
function neuesSpiel() {
  if (!topf().length) { $('hinweis').textContent = opt.arten.includes('eigene') ? 'Trag mindestens eine eigene Kategorie ein.' : 'Wähle mindestens eine Art von Kategorien.'; return; }
  S = { spieler: opt.namen.map((n, i) => ({ n: n.trim() || 'Spieler ' + (i + 1), f: opt.figuren[i], l: opt.leben, raus: 0 })), max: opt.leben, dran: 0, runde: 1 };
  S.dran = Math.floor(Math.random() * S.spieler.length);
  Ton.start();
  karte();
}
function karte() {
  spielSichern();
  zieheKategorie(); maleKarte();
  zeige('karte');
}
function maleKarte() {
  $('runde').textContent = 'Runde ' + S.runde;
  $('k-kat').textContent = kat.w;
  $('k-kat').classList.toggle('lang', Math.max(...kat.w.split(/[\s-]/).map(w => w.length)) > 12 || kat.w.length > 26);
  $('k-buch').hidden = !kat.b;
  $('k-buch').textContent = kat.b || '';
  $('k-buch').setAttribute('aria-label', 'mit ' + kat.b);
  $('k-buch').style.setProperty('--magnet', ['#e63b2e', '#2f7de1', '#16a37c', '#f08a12', '#7a4bd0'][(kat.b || 'A').charCodeAt(0) % 5]);
  $('k-wer').innerHTML = `${kopf(S.spieler[S.dran].f)}<span>${esc(S.spieler[S.dran].n)} fängt an</span>`;
}

let R = null; // laufende Runde: {dauer, t (vergangene Sekunden), tick, hoch, letzte, laeuft}
let uhr = 0, wach = null;
async function wachbleiben() { try { wach = await navigator.wakeLock.request('screen'); } catch (e) { wach = null; } }
function schlafen() { wach?.release?.().catch(() => {}); wach = null; }

function runde() {
  Ton.start(); wachbleiben();
  R = { dauer: MIN_SEK + Math.random() * (MAX_SEK - MIN_SEK), t: 0, tick: 0, hoch: false, zug: -1, zuege: 0, laeuft: true, zuletzt: performance.now() };
  $('s-kat').innerHTML = esc(kat.w) + (kat.b ? ` <b>mit ${kat.b}</b>` : '');
  $('s-bild').innerHTML = szene('ruhig', S.spieler[S.dran].f);
  $('pause').hidden = true;
  zeige('spiel');
  maleZug(); hitze();
  clearInterval(uhr); uhr = setInterval(schlag, 40);
}
function maleZug() {
  $('s-wer').textContent = S.spieler[S.dran].n;
  $('s-weiter').innerHTML = `Gesagt!<small>Weiter an ${esc(S.spieler[naechster(S.dran)].n)}</small>`;
  $('s-zurueck').style.visibility = R.zuege ? '' : 'hidden';
}
// Tempo, Farbe und Gesicht hängen nur von der vergangenen Zeit ab.
// So verrät nichts, wie lange die ausgeloste Runde noch dauert.
const abstand = t => t < MIN_SEK ? .95 - .4 * t / MIN_SEK : Math.max(.2, .55 - .35 * (t - MIN_SEK) / (MAX_SEK - MIN_SEK));
function hitze() {
  const h = Math.min(1, R.t / MAX_SEK), svg = $('s-bild').firstElementChild;
  document.body.style.setProperty('--hitze', h.toFixed(3)); // steuert Feuer, Feuerschein und Farbe der Kartoffel
  const s = R.t < 15 ? 'ruhig' : R.t < MIN_SEK ? 'nervoes' : 'panik';
  if (!svg.classList.contains(s)) svg.setAttribute('class', 'szene ' + s);
}
function schlag() {
  if (!R?.laeuft) return;
  const jetzt = performance.now();
  R.t += (jetzt - R.zuletzt) / 1000; R.zuletzt = jetzt;
  if (R.t >= R.dauer) return bumm();
  if (R.t >= R.tick) { Ton.tick(R.hoch = !R.hoch); R.tick = R.t + abstand(R.t); hitze(); }
}
function wirf(rueck) {
  const g = $('s-bild').querySelector('.flug');
  g.innerHTML = knolle(S.spieler[S.dran].f);
  g.setAttribute('class', 'flug'); void g.getBoundingClientRect(); g.setAttribute('class', rueck ? 'flug wurf rueck' : 'flug wurf');
}
$('s-weiter').onclick = () => {
  if (!R?.laeuft || R.t - R.zug < .5) return; // Doppeltipper abfangen
  R.zug = R.t; R.zuege++;
  S.dran = naechster(S.dran);
  Ton.weiter(); ruettel(25); wirf(false); maleZug();
};
$('s-zurueck').onclick = () => {
  if (!R?.laeuft || !R.zuege) return;
  R.zug = R.t; R.zuege--;
  S.dran = naechster(S.dran, -1);
  Ton.zurueck(); wirf(true); maleZug();
};
function pause() { if (R?.laeuft) { R.laeuft = false; $('pause').hidden = false; $('p-weiter').focus({ preventScroll: true }); } }
$('s-pause').onclick = pause;
$('p-weiter').onclick = () => { Ton.start(); wachbleiben(); $('pause').hidden = true; R.zuletzt = performance.now(); R.laeuft = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function abbrechen() { clearInterval(uhr); R = null; schlafen(); startseite(); }
$('p-ende').onclick = abbrechen;
$('k-ende').onclick = abbrechen;

/* ---------- Bumm ---------- */
let verlierer = 0;
function bumm() {
  clearInterval(uhr); R.laeuft = false;
  verlierer = S.dran;
  Ton.bumm(); ruettel([400, 80, 200]);
  $('b-zeit').textContent = `Geplatzt nach ${Math.floor(R.t)} Sekunden.`;
  maleBumm();
  zeige('bumm');
  $('b-weiter').disabled = true; // niemand soll das Ergebnis im Eifer wegtippen
  setTimeout(() => { $('b-weiter').disabled = false; }, 900);
}
const uebrig = () => S.spieler.filter((p, i) => p.l - (i === verlierer) > 0).length;
function maleBumm() {
  const p = S.spieler[verlierer];
  $('b-bild').innerHTML = brei(p.f);
  $('b-titel').textContent = p.l > 1 ? `Bumm! ${p.n} verliert ein Leben` : `Bumm! ${p.n} ist raus`;
  $('b-liste').innerHTML = S.spieler.map((s, i) => {
    if (!lebt(i)) return '';
    const l = s.l - (i === verlierer);
    return `<li><button data-i="${i}" aria-pressed="${i === verlierer}">${kopf(s.f)}<span>${esc(s.n)}</span><span class="herz" role="img" aria-label="${l} von ${S.max} Leben">${Array.from({ length: S.max }, (_, k) => k < l ? minikartoffel : minikartoffel.replace('<svg', '<svg class="weg"')).join('')}</span></button></li>`;
  }).join('');
  $('b-weiter').textContent = uebrig() > 1 ? 'Nächste Runde' : 'Zum Ergebnis';
}
$('b-liste').onclick = e => { const b = e.target.closest('button'); if (b) { verlierer = +b.dataset.i; maleBumm(); } };
$('b-weiter').onclick = () => {
  const p = S.spieler[verlierer];
  p.l--;
  if (!p.l) p.raus = S.runde;
  const fertig = S.spieler.filter(s => s.l > 0).length < 2;
  R = null;
  if (fertig) return ende();
  S.dran = p.l ? verlierer : naechster(verlierer); // wer verloren hat, fängt an
  S.runde++;
  karte();
};

/* ---------- Ende ---------- */
function ende() {
  const liste = [...S.spieler].sort((a, b) => b.l - a.l || b.raus - a.raus);
  $('e-bild').innerHTML = szene('ruhig', liste[0].f, POKAL) + '<div class="konfetti">' + Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 3.6).toFixed(1)}%;top:${Math.floor(Math.random() * 88)}%;--d:${(Math.random() * 1.1).toFixed(2)}s;--w:${i * 47 % 360}deg;background:${['#e63b2e', '#ffcf33', '#fff', '#ff8fb0', '#6fd3ff'][i % 5]}"></i>`).join('') + '</div>';
  $('e-titel').textContent = liste[0].n + ' gewinnt!';
  $('e-liste').innerHTML = liste.map((p, i) => `<li><b>${i + 1}</b>${kopf(p.f)}<span>${esc(p.n)}</span><span class="rest">${p.l ? (p.l === 1 ? '1 Leben übrig' : p.l + ' Leben übrig') : 'raus in Runde ' + p.raus}</span></li>`).join('');
  S = null; spielSichern(); schlafen();
  Ton.sieg();
  zeige('ende');
}
$('los').onclick = neuesSpiel;
$('e-nochmal').onclick = neuesSpiel;
$('e-start').onclick = startseite;
$('fortsetzen').onclick = () => { if (!topf().length) return neuesSpiel(); Ton.start(); karte(); };
$('k-los').onclick = runde;
$('k-neu').onclick = () => { zieheKategorie(); maleKarte(); };

$('titelbild').innerHTML = szene('ruhig', 0);
$('geraete').innerHTML = GERAETE;
startseite();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
