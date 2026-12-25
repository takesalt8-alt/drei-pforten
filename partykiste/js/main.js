{
const MAX_SPIELER = 12, MIN_SPIELER = 2;
const KREUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
document.body.insertAdjacentHTML('afterbegin', FORMEN);
document.addEventListener('click', () => Ton.start(), true);

/* ---------- Startseite: Namen und Figuren ---------- */
const freieFigur = () => { const f = FIGUREN.findIndex((_, i) => !opt.spieler.some(s => s.f === i)); return f < 0 ? 0 : f; };
const hatPunkte = () => opt.spieler.some(s => s.p);
const punkteText = p => p === 1 ? '1 Punkt' : p + ' Punkte';
function maleKiste() { $('titelbild').innerHTML = kiste(opt.spieler.map(s => s.f)); }
function maleNamen() {
  $('namen').innerHTML = opt.spieler.map((s, i) => `<li><button class="wechsel" data-figur="${i}" style="--c:${FIGUREN[s.f].f}" aria-label="Figur ${FIGUREN[s.f].n} wechseln">${figur(s.f)}</button>
    <input id="name-${i}" data-i="${i}" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" aria-label="Name von Spieler ${i + 1}" placeholder="${FIGUREN[s.f].n}" value="${esc(s.n)}">
    ${s.p ? `<b class="stand" aria-label="${punkteText(s.p)}">${s.p}</b>` : ''}${opt.spieler.length > MIN_SPIELER ? `<button class="weg" data-weg="${i}" aria-label="${esc(nameVon(i))} entfernen">${KREUZ}</button>` : ''}</li>`).join('');
  $('dazu').hidden = opt.spieler.length >= MAX_SPIELER;
  $('null').hidden = !hatPunkte();
}
function maleTon() {
  Ton.an = opt.ton;
  for (const b of document.querySelectorAll('.ton')) { b.setAttribute('aria-label', opt.ton ? 'Ton ausschalten' : 'Ton einschalten'); b.classList.toggle('stumm', !opt.ton); }
  $('p-ton').textContent = opt.ton ? 'Ton ist an' : 'Ton ist aus';
}
function startseite() { maleKiste(); maleNamen(); zeige('start', '#ffcf1f'); }
function spielerDazu() {
  if (opt.spieler.length >= MAX_SPIELER) return;
  const f = freieFigur();
  opt.spieler.push({ n: '', f, p: 0, z: Math.min(...opt.spieler.map(s => s.z)) }); // Nachzügler sind nicht ständig dran
  optSichern(); maleKiste(); maleNamen(); Ton.stimme(f);
  $('name-' + (opt.spieler.length - 1)).focus();
}
$('namen').addEventListener('input', e => { opt.spieler[e.target.dataset.i].n = e.target.value; optSichern(); });
$('namen').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.dataset.i) return;
  const n = $('name-' + (+e.target.dataset.i + 1));
  if (n) n.focus(); else if (e.target.value.trim()) spielerDazu(); else e.target.blur();
});
$('namen').addEventListener('click', e => {
  const weg = e.target.closest('[data-weg]'), fig = e.target.closest('[data-figur]');
  if (weg) { opt.spieler.splice(+weg.dataset.weg, 1); Ton.weiter(); optSichern(); maleKiste(); maleNamen(); }
  if (fig) { // nächste freie Figur; sind alle vergeben, wird getauscht
    const i = +fig.dataset.figur, s = opt.spieler[i], voll = opt.spieler.length === FIGUREN.length;
    let n = s.f;
    do n = (n + 1) % FIGUREN.length; while (!voll && opt.spieler.some(x => x.f === n));
    const anderer = opt.spieler.find(x => x.f === n);
    if (anderer) anderer.f = s.f;
    s.f = n; optSichern(); Ton.stimme(n); maleKiste(); maleNamen();
    document.querySelector(`[data-figur="${i}"]`).focus({ preventScroll: true });
  }
});
$('dazu').onclick = spielerDazu;
$('null').onclick = () => { neueParty(); startseite(); };
$('los').onclick = () => { Ton.plop(); menue(); };
for (const b of document.querySelectorAll('.ton, #p-ton')) b.onclick = () => { opt.ton = !opt.ton; optSichern(); maleTon(); Ton.plop(); };

/* ---------- Spieleauswahl ---------- */
const RUNDEN = [5, 10, 15], ZEITEN = [45, 60, 90];
function menue() {
  if (Online.an && !Online.host) return;
  Online.lobby();
  lobby();
  const m = opt.mix;
  $('mix-text').textContent = !m ? 'Das Spiel würfelt für euch. Wie viele Runden?' : m.nr > m.von ? 'Alle Runden sind gespielt.' : `Ihr seid in Runde ${m.nr} von ${m.von}.`;
  $('runden').hidden = !!m; $('mix-neu').hidden = !m;
  $('mix-los').textContent = !m ? 'Partymix starten' : m.nr > m.von ? 'Zur Siegerehrung' : 'Weiterspielen';
  $('runden').innerHTML = RUNDEN.map(r => `<button data-v="${r}" aria-pressed="${opt.runden === r}" aria-label="${r} Runden">${r}</button>`).join('');
  $('zeiten').innerHTML = ZEITEN.map(z => `<button data-v="${z}" aria-pressed="${opt.zeit === z}">${z} Sekunden</button>`).join('');
  $('ehren').hidden = !hatPunkte();
  for (const b of $('comic').children) b.disabled = !spielbar(b.dataset.spiel);
  $('mix-los').disabled = Online.an && Online.anwesend().length < 2 && !(m && m.nr > m.von);
  zeige('menue', '#ff4f8b');
}
$('comic').innerHTML = Object.entries(SPIELE).map(([id, s]) => `<button data-spiel="${id}" style="--p:${s.f}"><span class="feld">${bild(id)}${s.ab ? `<i>ab ${s.ab} Leuten</i>` : ''}<b>${s.n}</b></span></button>`).join('');
$('comic').onclick = e => { const b = e.target.closest('[data-spiel]'); if (b) { Ton.plop(); runde(b.dataset.spiel); } };
$('runden').onclick = e => { const b = e.target.closest('button'); if (b) { opt.runden = +b.dataset.v; Ton.plop(); optSichern(); menue(); } };
$('zeiten').onclick = e => { const b = e.target.closest('button'); if (b) { const y = scrollY; opt.zeit = +b.dataset.v; Ton.plop(); optSichern(); menue(); scrollTo(0, y); } };
$('mix-los').onclick = () => {
  if (opt.mix && opt.mix.nr > opt.mix.von) return Online.an ? Online.ehrung() : ehrung();
  opt.mix ||= { von: opt.runden, nr: 1, id: null, beutel: [], zuletzt: null };
  mixrunde();
};
$('mix-neu').onclick = () => { opt.mix = null; optSichern(); Ton.weiter(); menue(); };
$('zu-namen').onclick = e => {
  Ton.plop();
  if (!Online.an) return startseite();
  if (e.target.dataset.sicher) return Online.raus(); // zweimal tippen, sonst ist die Party aus Versehen weg
  e.target.dataset.sicher = 1; e.target.textContent = 'Wirklich beenden?';
};
// Kopf des Menüs beim Gastgeber: Code und wer schon da ist
function lobby() {
  const an = Online.an, l = an ? Online.anwesend() : [];
  $('party').hidden = !an; document.body.classList.toggle('online', an);
  if ($('menue').hidden || !an) { delete $('zu-namen').dataset.sicher; $('zu-namen').textContent = an ? 'Party beenden' : 'Mitspieler'; }
  if (!an) return;
  $('party-code').textContent = Online.code;
  $('party-leute').innerHTML = Online.koepfe(l);
  $('party-text').textContent = l.length < 2 ? 'Noch bist du allein. Gib den anderen den Code!' : `${l.length} Leute sind da. Sucht euch ein Spiel aus!`;
  $('party-teilen').hidden = Netz.imClaude();
  $('mix-los').disabled = l.length < 2 && !(opt.mix && opt.mix.nr > opt.mix.von);
  for (const b of $('comic').children) b.disabled = !spielbar(b.dataset.spiel);
}
$('party-teilen').onclick = async () => {
  const url = location.href.split('#')[0] + '#' + Online.code, sag = t => { $('party-teilen').textContent = t; setTimeout(() => { $('party-teilen').textContent = 'Link teilen'; }, 2500); };
  Ton.plop();
  try { if (navigator.share) return await navigator.share({ title: 'Partykiste', text: `Komm in meine Partykiste! Code: ${Online.code}`, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); sag('Link kopiert!'); } catch (e) { sag('Sag ihnen den Code!'); }
};
$('zu-eigene').onclick = () => { Ton.plop(); eigene(); };
$('ehren').onclick = () => Online.an ? Online.ehrung() : ehrung();

/* ---------- Eine Runde ---------- */
let wach = null, abbruchgrund = '';
async function wachbleiben() { try { wach = await navigator.wakeLock.request('screen'); } catch (e) { wach = null; } }
function schlafen() { wach?.release?.().catch(() => {}); wach = null; }

// Jedes Spiel kommt einmal dran, bevor sich eins wiederholt
function mixrunde() {
  const m = opt.mix;
  m.beutel = m.beutel.filter(spielbar);
  if (!m.id || !spielbar(m.id)) {
    if (!m.beutel.length) m.beutel = mische(Object.keys(SPIELE).filter(spielbar));
    if (m.beutel[0] === m.zuletzt) m.beutel.push(m.beutel.shift());
    m.id = m.beutel.shift(); m.zuletzt = m.id;
    optSichern();
  }
  runde(m.id, true);
}
async function runde(id, mix = false) {
  if (Online.an) return Online.runde(id, mix);
  const s = SPIELE[id];
  abbruchgrund = '';
  wachbleiben();
  $('b-name').textContent = mix ? `Runde ${opt.mix.nr} von ${opt.mix.von}` : s.n;
  $('p-neu').hidden = !mix;
  try {
    if (mix) {
      zeige('buehne', '#ff4f8b', K);
      Ton.rumpel(); ruettel([60, 60, 60, 60, 60, 60, 60]);
      await schirm(`<div class="mitte strahlen ruettel"><p class="ansage">Was steckt in der Kiste?</p>${kiste(mische(opt.spieler.map(p => p.f)).slice(0, 3))}</div>`, { sek: 1.6 });
      Ton.tusch();
    }
    zeige('buehne', s.f, s.t);
    await schirm(`<div class="mitte erklaerung strahlen">${bild(id)}<h1 class="wortmarke" data-passt>${s.n}</h1><p class="blase">${zuZweit() && s.regel2 || s.regel}</p><ul class="chips">${(zuZweit() && s.punkte2 || s.punkte).map(p => `<li>${p}</li>`).join('')}</ul></div><div class="unten">${knopf('los', 'Los geht’s!')}</div>`);
    const plus = await s.los();
    plus.forEach((p, i) => { opt.spieler[i].p += p; });
    if (mix) { opt.mix.nr++; opt.mix.id = null; }
    optSichern();
    punktestand(id, plus, mix);
  } catch (e) {
    if (e !== ABBRUCH) console.error(e);
    if (abbruchgrund === 'neu') { opt.mix.id = null; return mixrunde(); }
    schlafen(); menue();
  }
}

/* ---------- Pause ---------- */
function pause() {
  if (!aktiv || steht) return;
  const an = Online.an;
  steht = !an; $('pause').hidden = false; // online läuft die Zeit für alle weiter
  $('p-text').textContent = an ? 'Die anderen spielen weiter!' : 'Die Uhr steht. Holt euch was zu knabbern!';
  $('p-ende').textContent = an && !Online.host ? 'Party verlassen' : 'Runde abbrechen';
  if (an) $('p-neu').hidden = true; $('p-weiter').focus({ preventScroll: true });
}
function pauseWeg() { steht = false; $('pause').hidden = true; }
$('b-pause').onclick = pause;
$('p-weiter').onclick = () => { pauseWeg(); wachbleiben(); };
$('p-neu').onclick = () => { abbruchgrund = 'neu'; pauseWeg(); aktiv?.abbruch(ABBRUCH); };
$('p-ende').onclick = () => { pauseWeg(); if (!Online.an) aktiv?.abbruch(ABBRUCH); else if (Online.host) Online.abbrechen(); else Online.raus(); };
document.addEventListener('visibilitychange', () => { if (!Online.an) { if (document.hidden) pause(); } else if (!document.hidden) wachbleiben(); });

/* ---------- Punktestand ---------- */
const rang = i => 1 + opt.spieler.filter(s => s.p > opt.spieler[i].p).length;
const nachPunkten = () => [...opt.spieler.keys()].sort((a, b) => opt.spieler[b].p - opt.spieler[a].p);
function punktestand(id, plus, mix) {
  const m = opt.mix, fertig = mix && m.nr > m.von;
  $('s-spiel').textContent = SPIELE[id].n;
  $('s-titel').textContent = plus.some(Boolean) ? 'Punktestand' : 'Keine neuen Punkte';
  $('s-liste').innerHTML = nachPunkten().map((i, k) => `<li style="--i:${k};--c:${FIGUREN[opt.spieler[i].f].f}"><b class="rang">${rang(i)}</b>${kopf(i, plus[i] ? 'jubel' : 'froh')}<span data-passt>${esc(nameVon(i))}</span>${plus[i] ? `<em>+${plus[i]}</em>` : ''}<b class="stand" aria-label="${punkteText(opt.spieler[i].p)}">${opt.spieler[i].p}</b></li>`).join('');
  $('s-weiter').textContent = !mix ? 'Nochmal' : fertig ? 'Zur Siegerehrung' : `Weiter zu Runde ${m.nr}`;
  $('s-weiter').onclick = () => { Ton.plop(); if (!mix) runde(id); else if (fertig) ehrung(); else mixrunde(); };
  $('s-menue').textContent = mix ? 'Zum Menü' : 'Anderes Spiel';
  $('s-menue').onclick = () => { Ton.plop(); schlafen(); menue(); };
  zeige('stand', '#2fd0c0'); passen();
}

/* ---------- Siegerehrung ---------- */
const TROST = ['Weltmeister im Mitfiebern', 'Goldener Lachmuskel', 'Königliche Hoheit der Ausreden', 'Preis für die beste Stimmung', 'Geheimfavorit fürs nächste Mal', 'Ehrenmitglied der Kiste', 'Held der Herzen', 'Pokal fürs Dabeisein', 'Meister der dramatischen Pause'];
const uhren = [];
function ehrung() {
  if (opt.mix && opt.mix.nr > opt.mix.von) { opt.mix = null; optSichern(); }
  if (!Online.an) schlafen();
  const gast = Online.an && !Online.host;
  $('e-neu').hidden = $('e-weiter').hidden = gast; $('e-warten').hidden = !gast; $('e-warten').textContent = gast ? `${nameVon(0)} startet gleich die nächste Runde.` : '';
  const l = nachPunkten(), sieger = l.filter(i => rang(i) === 1), trost = mische(TROST);
  const namen = sieger.map(nameVon);
  $('e-titel').textContent = sieger.length === l.length ? (l.length === 2 ? 'Unentschieden!' : 'Alle gewinnen!') : sieger.length > 3 ? 'Gleichstand an der Spitze!' : (namen.length > 1 ? namen.slice(0, -1).join(', ') + ' und ' + namen.at(-1) + ' gewinnen!' : namen[0] + ' gewinnt!');
  // Zweiter links, Erster in der Mitte, Dritter rechts; aufgedeckt wird von hinten
  $('podest').innerHTML = [1, 0, 2].filter(k => k < l.length).map(k => { const i = l[k], r = rang(i); return `<li class="platz p${r}" style="--c:${FIGUREN[opt.spieler[i].f].f};--w:${[2.1, 1.2, .3][k]}s">${kopf(i, r === 1 ? 'jubel' : 'froh')}<span data-passt>${esc(nameVon(i))}</span><div><b>${r}</b><small>${punkteText(opt.spieler[i].p)}</small></div></li>`; }).join('');
  $('e-liste').innerHTML = l.slice(3).map((i, k) => `<li style="--c:${FIGUREN[opt.spieler[i].f].f}"><b class="rang">${rang(i)}</b>${kopf(i)}<span data-passt>${esc(nameVon(i))}<small>${trost[k]}</small></span><b class="stand">${opt.spieler[i].p}</b></li>`).join('');
  $('konfetti').innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--d:${(2.2 + Math.random() * 1.8).toFixed(2)}s;--s:${(2.4 + Math.random() * 1.6).toFixed(2)}s;--r:${i * 47 % 360}deg;background:${['#f5323c', '#ffcf1f', '#2fa4ff', '#1fc27e', '#fff', '#ff79b9'][i % 6]}"></i>`).join('');
  zeige('ende', '#6a3df0', '#fff'); passen();
  Ton.trommel(2.1); // Trommelwirbel, dann der Sieger
  uhren.splice(0).forEach(clearTimeout);
  uhren.push(setTimeout(() => { if (!$('ende').hidden) { Ton.sieg(); ruettel([200, 100, 400]); } }, 2300));
}
function neueParty() { for (const s of opt.spieler) s.p = 0; opt.mix = null; optSichern(); }
$('e-neu').onclick = () => { Ton.plop(); neueParty(); menue(); };
$('e-weiter').onclick = () => { Ton.plop(); menue(); };

/* ---------- Eigene Wörter und Fragen ---------- */
const TOEPFE = {
  kritzeln: ['Kritzeln', 'Ein Wort, das man malen kann', 'Gummistiefel'],
  spion: ['Spion', 'Ein Ort oder Ding, das alle kennen', 'Omas Küche'],
  stirn: ['Stirnraten', 'Eine Person, ein Tier oder ein Ding', 'Onkel Peter'],
  verboten: ['Verbotene Wörter', 'Der Begriff, den man erklären muss', 'Pizza'],
  pantomime: ['Pantomime', 'Etwas zum Vorspielen', 'Eine Tür streichen'],
  eher: ['Wer würde eher?', 'Wer würde eher …', 'im Stehen einschlafen'],
  wahrheit: ['Wahrheit', 'Eine Frage, die man ehrlich beantworten kann', 'Was ist dein Lieblingswitz?'],
  pflicht: ['Pflicht', 'Eine lustige, harmlose Aufgabe', 'Belle wie ein Dackel.'],
  tauchen: ['Tieftaucher', 'Eine Kategorie, zu der alle ein Wort schreiben', 'Leute aus unserer Familie'],
};
let topf = 'kritzeln';
function eigene() {
  const [, frage, beispiel] = TOEPFE[topf], l = opt.eigene[topf] || [];
  $('toepfe').innerHTML = Object.entries(TOEPFE).map(([k, [n]]) => `<button data-v="${k}" aria-pressed="${k === topf}">${n}${opt.eigene[k]?.length ? ` <i>${opt.eigene[k].length}</i>` : ''}</button>`).join('');
  $('wort-label').textContent = frage;
  $('neu-wort').placeholder = 'z. B. ' + beispiel;
  $('neu-wort').maxLength = ['eher', 'wahrheit', 'pflicht'].includes(topf) ? 110 : 32;
  $('tabufelder').hidden = topf !== 'verboten';
  $('eigene-liste').innerHTML = l.map((x, i) => `<li><span>${esc(x.w ?? x)}${x.v ? `<small>${x.v.map(esc).join(', ')}</small>` : ''}</span><button class="weg" data-weg="${i}" aria-label="${esc(x.w ?? x)} löschen">${KREUZ}</button></li>`).join('');
  $('leer').hidden = l.length > 0;
  $('leer').textContent = `Noch nichts Eigenes. ${INHALTE[topf].length} Einträge sind schon in der Kiste.`;
  zeige('eigene', '#1fc27e');
}
$('toepfe').onclick = e => { const b = e.target.closest('button'); if (b) { topf = b.dataset.v; $('meldung').textContent = ''; Ton.plop(); eigene(); } };
$('wortform').onsubmit = e => {
  e.preventDefault();
  const sauber = s => s.replace(/\s+/g, ' ').trim(), feld = $('neu-wort'), w = sauber(feld.value);
  const melde = (t, f) => { $('meldung').textContent = t; f?.focus(); };
  if (!w) return melde('Schreib erst etwas ins Feld.', feld);
  if ([...INHALTE[topf], ...(opt.eigene[topf] || [])].some(x => (x.w ?? x).toLowerCase() === w.toLowerCase())) return melde('Das ist schon in der Kiste.', feld);
  let x = w;
  if (topf === 'verboten') {
    const felder = [...$('tabufelder').querySelectorAll('input')], v = felder.map(f => sauber(f.value));
    if (v.some(t => !t)) return melde('Es fehlen noch verbotene Wörter, ihr braucht fünf.', felder[v.findIndex(t => !t)]);
    x = { w, v }; felder.forEach(f => { f.value = ''; });
  }
  (opt.eigene[topf] ||= []).unshift(x);
  optSichern(); feld.value = ''; Ton.richtig(); eigene();
  melde(`„${w}“ ist jetzt in der Kiste.`, feld);
};
$('eigene-liste').onclick = e => {
  const b = e.target.closest('[data-weg]'); if (!b) return;
  opt.eigene[topf].splice(+b.dataset.weg, 1); $('meldung').textContent = '';
  optSichern(); Ton.weiter(); eigene();
};
$('e-zurueck').onclick = () => { Ton.plop(); menue(); };

/* ---------- Zurück-Geste soll keine Runde beenden ---------- */
let gesichert = false;
const sperre = () => { if (gesichert) return; try { history.pushState({ kiste: 1 }, ''); gesichert = true; } catch (e) {} };
document.addEventListener('pointerup', sperre);
addEventListener('popstate', () => {
  gesichert = false;
  const s = document.body.dataset.seite;
  if (s === 'start') return;
  sperre();
  if (Online.an) { if (s === 'buehne') pause(); else if (s === 'eigene') menue(); return; }
  if (s === 'buehne') pause(); else if (s === 'menue' || s === 'online') startseite(); else menue();
});

/* ---------- Zum Startbildschirm ---------- */
const alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let einbau = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); einbau = e; $('einbau').hidden = $('einbau-los').hidden = false; $('einbau-text').textContent = 'Partykiste wie eine App starten, auch ohne Internet.'; });
$('einbau-los').onclick = async () => { einbau?.prompt(); await einbau?.userChoice; $('einbau').hidden = true; };
if (/iP(hone|ad|od)/.test(navigator.userAgent) && !alsApp && self === top) {
  $('einbau').hidden = false; $('einbau-los').hidden = true;
  $('einbau-text').textContent = 'Als App auf dem iPhone: in Safari auf Teilen tippen, dann auf „Zum Home-Bildschirm“.';
}

/* ---------- Online-Party ---------- */
opt.ich ||= { n: '', f: opt.spieler[0].f };
const FRISCH = 6 * 3600e3; // so lange lässt sich eine eigene Party wieder öffnen
function onlineSeite(meldung = '') {
  const alt = laden('party', null), wieder = alt && Date.now() - alt.t < FRISCH && alt.spieler?.length > 1 ? alt.code : '';
  lobby();
  $('o-ich').innerHTML = `<button type="button" class="wechsel" id="o-figur" style="--c:${FIGUREN[opt.ich.f].f}" aria-label="Figur ${FIGUREN[opt.ich.f].n} wechseln">${figur(opt.ich.f)}</button>`;
  $('o-name').value = opt.ich.n; $('o-name').placeholder = FIGUREN[opt.ich.f].n;
  $('o-wieder').hidden = !wieder; $('o-wieder').textContent = `Party ${wieder} wieder öffnen`; $('o-wieder').dataset.code = wieder;
  const gast = laden('gast', null);
  if (!$('o-code').value && gast && Date.now() - gast.t < FRISCH) $('o-code').value = Online.sauber(gast.code);
  $('o-meldung').textContent = meldung;
  zeige('online', '#2fd0c0');
}
async function verbinde(los, text) {
  opt.ich.n = opt.ich.n.trim();
  if (!opt.ich.n) { $('o-meldung').textContent = 'Schreib erst deinen Namen dazu.'; return $('o-name').focus(); }
  optSichern(); Ton.plop(); $('online').inert = true; $('o-meldung').textContent = text;
  document.activeElement?.blur();
  try { await los(); wachbleiben(); $('o-meldung').textContent = 'Verbunden, gleich geht es los …'; } catch (e) {
    $('o-meldung').textContent = { netz: 'Keine Verbindung zu den Party-Servern. Prüf dein Internet und versuch es nochmal.', claude: 'Online spielen klappt in dieser Ansicht nicht. Melde dich bei Claude an oder nimm die Fassung auf GitHub.', unsicher: 'Online spielen braucht eine sichere Adresse mit https.' }[e?.message] || 'Das hat nicht geklappt. Versuch es gleich nochmal.';
  }
  $('online').inert = false;
}
$('zu-online').onclick = () => { Ton.plop(); onlineSeite(); };
$('o-zurueck').onclick = () => { Ton.plop(); if (Online.an) Online.raus(); startseite(); };
$('o-ich').onclick = () => { opt.ich.f = (opt.ich.f + 1) % FIGUREN.length; optSichern(); Ton.stimme(opt.ich.f); onlineSeite(); $('o-figur').focus({ preventScroll: true }); };
$('o-name').oninput = e => { opt.ich.n = e.target.value; optSichern(); };
$('o-name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('o-neu').onclick = () => verbinde(() => Online.eroeffne(), 'Party wird eröffnet …');
$('o-wieder').onclick = e => verbinde(() => Online.eroeffne(e.target.dataset.code), 'Party wird geöffnet …');
$('o-code').oninput = e => { const c = Online.sauber(e.target.value); if (c !== e.target.value) e.target.value = c; };
$('o-form').onsubmit = e => {
  e.preventDefault();
  const c = Online.sauber($('o-code').value);
  if (c.length < Online.LAENGE) { $('o-meldung').textContent = `Der Code hat ${Online.LAENGE} Zeichen.`; return $('o-code').focus(); }
  verbinde(() => Online.beitreten(c), 'Suche die Party …');
  sichern('gast', { code: c, t: Date.now() }); // nach dem Neuladen steht der Code gleich da
};
window.Haupt = { menue, lobby, mixrunde, ehrung, onlineSeite };

maleTon(); startseite();
const einladung = Online.sauber(location.hash.slice(1));
if (einladung.length === Online.LAENGE) { onlineSeite(opt.ich.n ? '' : 'Du bist eingeladen! Schreib deinen Namen dazu.'); $('o-code').value = einladung; }
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
}
