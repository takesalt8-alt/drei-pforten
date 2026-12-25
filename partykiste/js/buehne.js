// Gemeinsames Werkzeug: Speicher, Bildschirme, Uhr, Wörter ziehen, Spieler wählen.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const zufall = l => l[Math.floor(Math.random() * l.length)];
const mische = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* ---------- Speichern ---------- */
const laden = (k, sonst) => { try { return JSON.parse(localStorage.getItem('partykiste.' + k)) ?? sonst; } catch (e) { return sonst; } };
const sichern = (k, v) => { try { localStorage.setItem('partykiste.' + k, JSON.stringify(v)); } catch (e) {} };

// spieler: n Name, f Figur, p Punkte, z wie oft schon dran. mix: laufender Partymix oder null
const opt = Object.assign({
  spieler: [0, 1, 2].map(f => ({ n: '', f, p: 0, z: 0 })), ton: true, zeit: 60, runden: 10, mix: null, eigene: {},
}, laden('opt', {}));
let daheim = null; // während einer Online-Party: die Mitspieler und der Mix von diesem Handy
const optSichern = () => { sichern('opt', { ...opt, ...daheim }); if (daheim) Online.merken(); };
const benutzt = laden('benutzt', {}); // je Topf die schon gezeigten Begriffe
const nameVon = i => opt.spieler[i].n.trim() || FIGUREN[opt.spieler[i].f].n;

/* ---------- Seiten ---------- */
function zeige(seite, farbe, schrift = K) {
  for (const m of document.querySelectorAll('main')) m.hidden = m.id !== seite;
  document.body.dataset.seite = seite;
  if (farbe) { const w = document.documentElement.style; w.setProperty('--f', farbe); w.setProperty('--t', schrift); $('themenfarbe').content = farbe; }
  scrollTo(0, 0);
}
// Verkleinert Schrift, bis das Wort in sein Feld passt
function passen() {
  for (const e of document.querySelectorAll('main:not([hidden]) [data-passt]')) {
    e.style.fontSize = e.style.overflowWrap = '';
    let g = parseFloat(getComputedStyle(e).fontSize);
    const eltern = e.parentElement;
    while (g > 13 && (e.scrollWidth > e.clientWidth + 1 || (e.dataset.passt === 'hoch' && eltern.scrollHeight > eltern.clientHeight + 1))) e.style.fontSize = (g -= g > 24 ? 2 : 1) + 'px';
    e.style.overflowWrap = e.scrollWidth > e.clientWidth + 1 ? 'anywhere' : ''; // Notlösung für sehr lange Wörter
  }
}
addEventListener('resize', passen);
document.fonts?.ready.then(passen);

/* ---------- Uhr: steht bei Pause still ---------- */
let steht = false, zuletzt = performance.now();
const auftraege = new Set(); // {rest, jedes, fertig}
function nach(rest, fertig, jedes) { const a = { rest, fertig, jedes }; auftraege.add(a); return a; }
setInterval(() => {
  const t = performance.now(), dt = (t - zuletzt) / 1000;
  zuletzt = t;
  if (steht) return;
  for (const a of [...auftraege]) {
    if (!auftraege.has(a)) continue;
    a.rest -= dt;
    a.jedes?.(Math.max(0, a.rest));
    if (a.rest <= 0 && auftraege.delete(a)) a.fertig();
  }
}, 50);

/* ---------- Ein Bildschirm im Minispiel ---------- */
// Zeigt html und wartet, bis ein Knopf mit data-w getippt wird oder die Zeit um ist ("zeit").
// klick(wert, ende, knopf) bestimmt selbst, wann Schluss ist. Beim Abbrechen wird ABBRUCH geworfen.
const ABBRUCH = Symbol('Abbruch');
let aktiv = null;
function schirm(html, { klick, sek, bereit } = {}) {
  return new Promise((ok, nein) => {
    auftraege.clear();
    $('brett').innerHTML = html;
    zeige('buehne');
    const schluss = f => w => { if (aktiv !== b) return; aktiv = null; auftraege.clear(); f(w); };
    const b = aktiv = { seit: performance.now() };
    b.ende = schluss(ok); b.abbruch = schluss(nein); b.klick = klick;
    if (sek) {
      const uhr = $('brett').querySelector('.uhr');
      let letzte = Math.ceil(sek);
      nach(sek, () => { if (uhr) { Ton.gong(); ruettel([200, 80, 200]); } b.ende('zeit'); }, rest => {
        if (!uhr) return;
        uhr.style.setProperty('--rest', rest / sek);
        const s = Math.ceil(rest);
        if (s === letzte) return;
        letzte = s;
        uhr.lastElementChild.textContent = s > 99 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s;
        if (s <= 10 && s > 0) { uhr.classList.add('eilig'); Ton.tick(s % 2); }
      });
    }
    bereit?.(b.ende);
    passen();
  });
}
const uhr = sek => `<div class="uhr" role="timer" style="--rest:1"><i></i><b>${sek > 99 ? Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0') : sek}</b></div>`;
$('brett').addEventListener('click', e => {
  const k = e.target.closest('[data-w]');
  // Doppeltipper dürfen nicht gleich den nächsten Bildschirm wegklicken
  if (!k || !aktiv || steht || performance.now() - aktiv.seit < 350) return;
  Ton.plop();
  if (aktiv.klick) aktiv.klick(k.dataset.w, aktiv.ende, k); else aktiv.ende(k.dataset.w);
});

const nb = i => `<span class="nb">${esc(nameVon(i))}</span>`; // Name ohne Umbruch
const knopf = (w, text, klasse = '') => `<button class="gross ${klasse}" data-w="${w}">${text}</button>`;
const leise = (w, text) => `<button type="button" class="leise" data-w="${w}">${text}</button>`;
const kopf = (i, stimmung) => figur(opt.spieler[i].f, stimmung);

/* ---------- Bausteine, die mehrere Spiele nutzen ---------- */
async function gib(i, hinweis) {
  const f = opt.spieler[i].f, alt = [document.documentElement.style.getPropertyValue('--f'), document.documentElement.style.getPropertyValue('--t')];
  const p = schirm(`<div class="mitte gib strahlen"><p class="ansage">Gib das Handy an</p><h1 class="wortmarke" data-passt>${esc(nameVon(i))}</h1>${kopf(i, 'jubel')}</div>
    <div class="unten"><p class="tipp">${hinweis}</p>${knopf('ok', 'Ich hab es!')}</div>`);
  zeige('buehne', FIGUREN[f].f);
  try { await p; Ton.stimme(f); } finally { zeige('buehne', ...alt); }
}
async function countdown(text, los = 'Los!') {
  for (const n of [3, 2, 1]) { Ton.zaehl(); await schirm(`<div class="mitte strahlen"><p class="ansage frage" data-passt="hoch">${text}</p><p class="zahl">${n}</p></div>`, { sek: .85 }); }
  Ton.los(); ruettel(120);
  await schirm(`<div class="mitte strahlen"><p class="ansage frage" data-passt="hoch">${text}</p><p class="zahl los">${los}</p></div>`, { sek: .9 });
}
const spielerknopf = (i, an) => `<button class="spieler" data-w="${i}" ${an === undefined ? '' : `aria-pressed="${an}"`}>${kopf(i, an ? 'jubel' : 'froh')}<span data-passt>${esc(nameVon(i))}</span></button>`;
// Eine Person antippen; extra ist ein zusätzlicher Knopf darunter
async function wer(frage, ausser = [], extra = '') {
  const w = await schirm(`<div class="mitte oben-an"><h1 data-passt>${frage}</h1><div class="spielerwahl">${opt.spieler.map((_, i) => ausser.includes(i) ? '' : spielerknopf(i)).join('')}</div></div>${extra && `<div class="unten">${extra}</div>`}`);
  if (!isNaN(w)) Ton.stimme(opt.spieler[w].f);
  return isNaN(w) ? w : +w;
}
// Wer am seltensten dran war, kommt zuerst; bei Gleichstand entscheidet das Los
function waehle(anzahl) {
  const l = mische(opt.spieler.keys()).sort((a, b) => opt.spieler[a].z - opt.spieler[b].z).slice(0, anzahl);
  for (const i of l) opt.spieler[i].z++;
  optSichern();
  return l;
}
// Zieht ohne Wiederholung, bis alles dran war. Eigene Begriffe kommen bevorzugt.
// meiden: Funktion, die Einträge für diesen Zug ausschließt.
function zieh(topf, meiden) {
  const schluessel = x => x.w ?? x, weg = () => new Set(benutzt[topf] || []);
  const frei = (l, w) => (l || []).filter(x => !w.has(schluessel(x)));
  let w = weg(), e = frei(opt.eigene[topf], w), f = frei(INHALTE[topf], w);
  if (!e.length && !f.length) { // alles war dran: von vorn, nur nicht gleich dasselbe
    benutzt[topf] = benutzt[topf].slice(-1);
    w = weg(); e = frei(opt.eigene[topf], w); f = frei(INHALTE[topf], w);
  }
  const ohne = l => meiden ? l.filter(x => !meiden(x)) : l;
  if (ohne(e).length + ohne(f).length) { e = ohne(e); f = ohne(f); }
  const x = zufall(e.length && (!f.length || Math.random() < .5) ? e : f);
  (benutzt[topf] ||= []).push(schluessel(x));
  sichern('benutzt', benutzt);
  return x;
}
// Gezogen, aber nicht gespielt: kommt zurück in die Kiste
function zurueck(topf, x) { benutzt[topf] = benutzt[topf].filter(y => y !== (x.w ?? x)); sichern('benutzt', benutzt); }
