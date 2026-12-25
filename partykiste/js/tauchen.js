// Tieftaucher: Alle schreiben heimlich ein Wort zur Kategorie. Je seltener, desto tiefer taucht die Figur.
const WORT = {}; // Wortvergleich, den auch die Online-Spiele nutzen
{
const RUNDEN = 7, SEKUNDEN = 30, GRUND = 1000; // Meter, die ein Wort höchstens bringt
const glatt = s => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/([aou])e/g, '$1')
  .replace(/^(der|die|das|ein|eine|einen)\s+/, '').replace(/[^a-z0-9]/g, '');
// Tippfehler: Zahl der Buchstaben, die man ändern, streichen, einfügen oder vertauschen muss
function abstand(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const mehrzahl = (a, b) => /^(e|n|en|er|s)$/.test(a.startsWith(b) ? a.slice(b.length) : b.startsWith(a) ? b.slice(a.length) : '');
const tiefeVon = (i, n) => Math.round((50 + (GRUND - 50) * i / (n - 1)) / 10) * 10;
// Sucht das Wort in der Liste: {i, name} oder null
function suche(l, text, person) {
  const g = glatt(text); if (!g) return null;
  let bester = null, wert = 9;
  const pruefe = t => l.forEach((x, i) => x.forEach(y => {
    const z = glatt(y), lang = Math.min(t.length, z.length);
    const w = t === z ? 0 : !person && lang > 2 && mehrzahl(t, z) ? .5 : lang < 5 ? 9 : abstand(t, z);
    if (w < wert && w <= (lang >= 9 ? 2 : w && t[0] !== z[0] ? 0 : 1)) { wert = w; bester = { i, name: y }; }
  }));
  pruefe(g);
  if (person && wert) { // Nachname allein genügt, egal was davor steht
    const nach = s => glatt(s.trim().split(/\s+/).at(-1)), allein = !/\s/.test(text.trim()), n = nach(text);
    const i = l.findIndex(x => allein && nach(x[0]) === n);
    if (i >= 0) return { i, name: l[i][0] };
  }
  return bester;
}
// Tiefe in Metern, 0 für falsch, null wenn die Runde entscheiden muss
function werte(kat, text) {
  if (!glatt(text)) return { m: 0, name: '' };
  const t = kat.l && suche(kat.l, text, kat.person);
  if (t) return { m: tiefeVon(t.i, kat.l.length), name: t.name };
  if (kat.buchstabe && glatt(text.replace(/^(der|die|das)\s+/i, ''))[0] !== kat.buchstabe.toLowerCase()) return { m: 0, name: text, grund: `Kein ${kat.buchstabe} am Anfang!` };
  return { m: null, name: text };
}
// Geratenes Wort prüfen: 2 richtig, 1 nah dran, 0 daneben. nachname: bei "Albert Einstein" genügt "Einstein"
function rate(text, wort, nachname) {
  const g = glatt(text), z = glatt(wort);
  if (!g) return 0;
  const lang = Math.min(g.length, z.length), d = abstand(g, z);
  if (g === z || (lang > 2 && mehrzahl(g, z)) || (lang > 4 && d <= (lang > 8 ? 2 : 1))) return 2;
  const teile = t => t.split(/[^\p{L}\p{N}]+/u).filter(x => !/^(der|die|das|dem|den|ein|eine|einen|einem|einer|mit|im|in|am|an|auf|aus|und|vom|von|zum|zur|ohne|über|unter|durch|sich)$/i.test(x)).map(glatt).filter(Boolean);
  const a = teile(text), b = teile(wort);
  const trifft = b.filter(x => a.some(y => x === y || mehrzahl(x, y) || (Math.min(x.length, y.length) > 4 && abstand(x, y) < 2)));
  if (b.length > 1 && (trifft.length === b.length || (nachname && trifft.includes(b.at(-1)) && a.length === 1))) return 2;
  return trifft.length || (lang > 4 && d <= 2) ? 1 : 0;
}
const zone = m => m >= 850 ? 'Marianengraben!' : m >= 600 ? 'Tiefsee!' : m >= 350 ? 'Dämmerzone' : m >= 150 ? 'Korallenriff' : m ? 'Planschbecken' : 'Auf dem Trockenen';
const meter = m => m.toLocaleString('de-DE') + ' m';

// Wasserfarbe von der Oberfläche bis 7000 Meter
const FARBEN = [[41, 182, 235], [24, 120, 205], [27, 70, 160], [28, 38, 110], [16, 13, 52]];
function wasser(m) {
  const x = Math.min(1, m / (RUNDEN * GRUND)) * (FARBEN.length - 1), i = Math.min(FARBEN.length - 2, Math.floor(x));
  return `rgb(${FARBEN[i].map((c, k) => Math.round(c + (FARBEN[i + 1][k] - c) * (x - i))).join()})`;
}
function schwarm(von, um) {
  const arten = von + um < 1500 ? ['fisch', 'schildkroete', 'fisch'] : von + um < 3500 ? ['fisch', 'qualle', 'krill'] : von + um < 5000 ? ['qualle', 'kalmar', 'krill'] : ['angler', 'kalmar', 'qualle'];
  const farben = ['#ff8a1f', '#ffcf1f', '#ff4f8b', '#8ff0c3'];
  return Array.from({ length: 3 + Math.round(um / 130) }, (_, i) => `<i style="top:${60 + i * 190 + Math.random() * 90}px;${i % 2 ? 'right' : 'left'}:${Math.round(Math.random() * 26 - 24)}px;--b:${62 + Math.round(Math.random() * 34)}px">${TIERE[arten[i % 3]](farben[i % 4])}</i>`).join('');
}

Object.assign(WORT, { glatt, rate, werte, wasser, meter, RUNDEN, SEKUNDEN, GRUND });

SPIELE.tauchen = {
  n: 'Tieftaucher', f: '#1878cd', t: '#fff',
  regel: `Zu jeder der ${RUNDEN} Kategorien tippt jeder heimlich ein Wort, zum Beispiel einen Fußballspieler. Je seltener dein Wort, desto tiefer taucht deine Figur. Falsche Antworten bleiben an der Oberfläche.`,
  punkte: ['1 Punkt je 1.000 Meter'],
  async los() {
    const n = opt.spieler.length, tiefe = punkteliste(), dran = new Set();
    let erster = Math.floor(Math.random() * n);
    for (let k = 1; k <= RUNDEN; k++, erster++) {
      let kat = zieh('tauchen', x => dran.has(x.basis));
      if (typeof kat === 'string') kat = { w: kat, basis: kat }; // eigene Kategorie: die Runde entscheidet
      dran.add(kat.basis);
      const reihe = opt.spieler.map((_, i) => (erster + i) % n), worte = [];
      for (const i of reihe) {
        await gib(i, `Kategorie ${k} von ${RUNDEN}. Die Zeit läuft sofort, nur du darfst gucken!`);
        worte[i] = await this.tippen(kat);
      }
      zeige('buehne', this.f, this.t);
      await schirm(`<div class="mitte strahlen"><p class="ansage">Kategorie ${k} von ${RUNDEN}</p><h1 class="blase frage" data-passt="hoch">${esc(kat.w)}</h1>${bild('tauchen')}</div><div class="unten"><p class="tipp">Alle Wörter sind drin. Guckt zusammen aufs Handy!</p>${knopf('ok', 'Abtauchen!')}</div>`);
      const urteile = new Map(), runde = [];
      for (const i of reihe) {
        const e = werte(kat, worte[i]), g = glatt(worte[i]);
        if (e.m === null) {
          if (!urteile.has(g)) urteile.set(g, +await this.urteil(kat, i, worte[i]));
          e.m = urteile.get(g);
        }
        await this.tauchgang(i, e, tiefe[i], worte[i]);
        tiefe[i] += e.m; runde[i] = e;
      }
      if (await this.stand(kat, k, runde, tiefe) === 'auf') break;
    }
    return tiefe.map(m => Math.floor(m / GRUND));
  },
  async tippen(kat) {
    const w = await schirm(`${uhr(SEKUNDEN)}<form class="mitte oben-an" id="tippen"><h1 class="wortmarke" data-passt>${esc(kat.w)}</h1><input id="antwort" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="Deine Antwort" placeholder="Dein Wort"><button type="button" class="gross gelb" data-w="ok">Fertig</button><p class="tipp" id="mahnung" role="status">Je seltener, desto tiefer!</p><button type="button" class="leise" data-w="nix">Mir fällt nichts ein</button></form>`, {
      sek: SEKUNDEN,
      bereit(ende) {
        const f = $('antwort');
        f.focus({ preventScroll: true });
        $('tippen').onsubmit = e => { e.preventDefault(); if (steht) return; if (f.value.trim()) { Ton.plop(); ende('ok'); } };
      },
      klick(w, ende) {
        if (w === 'nix' || $('antwort').value.trim()) return ende(w);
        $('mahnung').textContent = 'Schreib erst ein Wort ins Feld!'; $('antwort').focus();
      },
    });
    const text = w === 'nix' ? '' : $('antwort').value.replace(/\s+/g, ' ').trim();
    $('antwort').blur();
    return text;
  },
  // Steht das Wort nicht in der Kiste, entscheidet die Runde
  urteil(kat, i, text) {
    zeige('buehne', this.f, this.t);
    return schirm(`<div class="mitte"><p class="ansage">${esc(kat.w)}</p>${karte(`${nb(i)} schreibt`, text)}<p class="tipp">${kat.l ? 'Das Wort steht nicht in der Kiste. ' : ''}Was sagt die Runde?</p></div><div class="unten urteil">${knopf(900, 'Stimmt, sehr selten!', 'gruen')}${knopf(500, 'Stimmt, kennt man', 'gelb')}${knopf(150, 'Stimmt, sagt jeder')}${knopf(0, 'Falsch', 'rot')}</div>`);
  },
  async tauchgang(i, e, von, text) {
    zeige('buehne', wasser(von), '#fff');
    if (e.m) Ton.tauchen(1.2 + e.m / 900); else Ton.weiter();
    const dauer = e.m ? 1.2 + e.m / 900 : .6, anzeige = e.name && glatt(e.name) !== glatt(text) ? `${text} (${e.name})` : text;
    await schirm(`<div class="meer" style="--dauer:${dauer}s" aria-hidden="true"><div>${schwarm(von, e.m)}</div></div>
      <div class="mitte tauchgang"><p class="wortmarke">${nb(i)}</p><h1 class="blase" data-passt>${esc(anzeige || 'Nichts eingefallen')}</h1>${figur(opt.spieler[i].f, e.m ? 'jubel' : 'doof', e.m ? 'taucht' : '')}<p class="wortmarke meter" id="meter">0 m</p><p class="zone" id="zone"></p></div><div class="unten"><p class="tipp">Insgesamt <b id="gesamt">${meter(von)}</b></p></div>`, {
      sek: dauer + 1.7,
      bereit() {
        const meer = $('brett').querySelector('.meer>div');
        requestAnimationFrame(() => requestAnimationFrame(() => { meer.style.transform = `translateY(${-e.m * 1.6}px)`; if (aktiv) document.documentElement.style.setProperty('--f', wasser(von + e.m)); }));
        nach(dauer, () => {
          $('meter').textContent = meter(e.m); $('gesamt').textContent = meter(von + e.m);
          $('zone').textContent = e.grund || zone(e.m); $('zone').classList.add('da');
          $('brett').querySelector('.taucht')?.classList.remove('taucht');
          if (e.m >= 850) { Ton.tusch(); ruettel([100, 60, 200]); } else if (e.m) Ton.richtig(); else Ton.hupe();
        }, rest => {
          const x = 1 - rest / dauer, m = Math.round(e.m * (x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2));
          $('meter').textContent = meter(m); $('gesamt').textContent = meter(von + m);
        });
      },
      klick() {},
    });
  },
  // Ein paar tiefe Wörter verraten, die niemand hatte
  tipps(kat, runde) {
    const gesagt = new Set(runde.map(e => glatt(e?.name || '')));
    return kat.l ? mische(kat.l.slice(Math.floor(kat.l.length * .7)).filter(x => !x.some(y => gesagt.has(glatt(y))))).slice(0, 3).map(x => x[0]) : [];
  },
  tabelle(k, runde, tiefe, tief) {
    zeige('buehne', wasser(Math.max(...tiefe)), '#fff');
    const l = [...tiefe.keys()].filter(i => runde[i]).sort((a, b) => tiefe[b] - tiefe[a]);
    return `<div class="mitte oben-an"><h1 class="wortmarke" data-passt>${k === RUNDEN ? 'Endstand' : 'So tief seid ihr'}</h1><ol class="tabelle tiefen">${l.map((i, p) => `<li style="--i:${p};--c:${FIGUREN[opt.spieler[i].f].f}">${kopf(i, p ? 'froh' : 'jubel')}<span data-passt>${esc(nameVon(i))}<small>${esc(runde[i].name || 'kein Wort')}: ${meter(runde[i].m)}</small></span><b class="stand">${meter(tiefe[i])}</b></li>`).join('')}</ol>${tief.length ? `<p class="tipp">Tief getaucht wärt ihr auch mit: ${tief.map(esc).join(', ')}</p>` : ''}</div>`;
  },
  stand(kat, k, runde, tiefe) {
    return schirm(`${this.tabelle(k, runde, tiefe, this.tipps(kat, runde))}<div class="unten">${k === RUNDEN ? knopf('ok', 'Punkte zählen') : knopf('ok', 'Nächste Kategorie') + leise('auf', 'Jetzt auftauchen und werten')}</div>`);
  },
};
}
