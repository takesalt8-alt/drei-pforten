// Acht Minispiele, zwei weitere stehen in tauchen.js und finger.js. los() spielt eine Runde und gibt die Punkte je Spieler zurück.
// regel2 und punkte2 gelten zu zweit, ab ist die Mindestzahl an Spielern (sonst 2).
const zuZweit = () => opt.spieler.length === 2;
const spielbar = id => (Online.an ? Online.anwesend().length : opt.spieler.length) >= (SPIELE[id].ab || 2);
const punkteliste = () => opt.spieler.map(() => 0);
const karte = (oben, wort, klasse = '') => `<div class="karte ${klasse}"><p>${oben}</p><h1 data-passt>${esc(wort)}</h1></div>`;

/* Geheimes Wort zeigen, einmal tauschen erlaubt */
async function geheimwort(topf, i, los, hinweis) {
  await gib(i, `Gleich siehst du ein geheimes Wort. ${zuZweit() ? nb(1 - i) + ' guckt' : 'Alle anderen gucken'} weg!`);
  let wort = zieh(topf), getauscht = false;
  while (await schirm(`<div class="mitte">${karte('Dein Geheimwort', wort)}<p class="tipp">${hinweis}</p></div><div class="unten">${knopf('los', los)}${getauscht ? '' : leise('neu', 'Anderes Wort')}</div>`) === 'neu') {
    wort = zieh(topf); getauscht = true;
  }
  return wort;
}
/* Kritzeln und Pantomime enden gleich: Erraten oder Zeit um */
async function aufloesung(erraten, wort, i) {
  const plus = punkteliste();
  if (erraten !== 'erraten') {
    const w = await schirm(`<div class="mitte"><h1 class="wortmarke">Zeit um!</h1>${karte('Das Wort war', wort)}${kopf(i, 'doof')}</div><div class="unten">${knopf('weiter', 'Weiter')}${leise('doch', 'Wurde gerade noch erraten')}</div>`);
    if (w !== 'doch') return plus;
  } else Ton.richtig();
  const r = zuZweit() ? 1 - i : await wer(`Wer hat „${esc(wort)}“ erraten?`, [i]);
  plus[r] += 2; plus[i] += 2;
  return plus;
}

/* Viele Wörter in einer Runde: Stirnraten und Verbotene Wörter */
async function wortlauf(topf, zeichne, tasten) {
  const l = []; let x = zieh(topf), zuletzt = 0;
  await schirm(`${uhr(opt.zeit)}<div class="mitte" id="wort">${zeichne(x)}</div><div class="unten ${topf}">${tasten}</div>`, {
    sek: opt.zeit,
    klick(w, ende, k) {
      if (performance.now() - zuletzt < 300) return;
      zuletzt = performance.now();
      l.push({ x, e: w });
      if (w === 'ja') Ton.richtig(); else if (w === 'hupe') { Ton.hupe(); ruettel(200); } else Ton.weiter();
      x = zieh(topf);
      $('wort').innerHTML = zeichne(x);
      const b = document.createElement('i'); b.className = 'blitz ' + w; $('wort').append(b);
      passen();
    },
  });
  l.push({ x, e: 'offen' });
  return l;
}
/* Liste zum Nachbessern: Antippen wechselt zwischen erraten und nicht erraten */
async function nachlese(l, titel) {
  const zeile = (a, i) => `<li><button data-w="${i}" aria-pressed="${a.e === 'ja'}"><span>${esc(a.x.w ?? a.x)}</span><b>${{ ja: 'erraten', hupe: 'verboten' }[a.e] || 'nicht erraten'}</b></button></li>`;
  const treffer = () => { const n = l.filter(a => a.e === 'ja').length; return n === 1 ? '1 Wort erraten' : n + ' Wörter erraten'; };
  await schirm(`<div class="mitte oben-an"><h1 class="wortmarke">${titel}</h1><p class="ansage" id="treffer">${treffer()}</p><ul class="nachlese">${l.map(zeile).join('')}</ul><p class="tipp">Stimmt etwas nicht? Tippe das Wort an.</p></div><div class="unten">${knopf('ok', 'Fertig')}</div>`, {
    klick(w, ende, k) {
      if (w === 'ok') return ende();
      l[w].e = l[w].e === 'ja' ? 'offen' : 'ja';
      k.parentElement.outerHTML = zeile(l[w], w);
      $('treffer').textContent = treffer();
    },
  });
  return l.filter(a => a.e === 'ja').length;
}

/* Malfläche mit Stiften, auch für online */
const MAL = {
  farben: [K, '#f5323c', '#ff8a1f', '#ffcf1f', '#24ab5e', '#2fa4ff', '#9a5cf5', '#9a5a2b', '#fff'], // Weiß ist der Radierer
  namen: ['Schwarz', 'Rot', 'Orange', 'Gelb', 'Grün', 'Blau', 'Lila', 'Braun'],
  dicken: [5, 11, 24, 34],
  // Punkte als Anteil der Blattbreite, damit Drehen nichts kaputt macht
  linie(stift, s) {
    const b = stift.canvas.width, [x0, y0] = s.p[0];
    stift.strokeStyle = MAL.farben[s.f]; stift.lineWidth = MAL.dicken[s.d] * b / 360; stift.lineCap = stift.lineJoin = 'round';
    stift.beginPath(); stift.moveTo(x0 * b, y0 * b);
    for (const [x, y] of s.p) stift.lineTo(x * b, y * b);
    stift.stroke();
  },
  alles(stift, striche) { stift.fillStyle = '#fff'; stift.fillRect(0, 0, stift.canvas.width, stift.canvas.height); for (const s of striche) MAL.linie(stift, s); },
  // Passt die Auflösung an und ruft neu auf, sobald sich die Größe ändert
  spanne(blatt, neu) {
    const groesse = () => { const d = Math.min(3, devicePixelRatio || 1); blatt.width = blatt.clientWidth * d; blatt.height = blatt.clientHeight * d; neu(); };
    groesse(); new ResizeObserver(groesse).observe(blatt);
  },
  werkzeug() {
    const waag = w => `<button data-w="${w[0]}" aria-label="${w[1]}">${w[2]}</button>`;
    return `<div class="farben">${this.namen.map((n, i) => `<button data-w="f${i}" style="background:${this.farben[i]}" aria-label="${n}"></button>`).join('')}</div>
      <div class="stifte">${['Dünn', 'Mittel', 'Dick'].map((n, i) => waag(['d' + i, n, `<i style="width:${this.dicken[i] + 2}px;height:${this.dicken[i] + 2}px"></i>`])).join('')}
      ${[['radier', 'Radiergummi', '<svg viewBox="0 0 24 24"><path d="M9 20l-6-6L14 3l7 7-10 10zM8 9l7 7M9 20h12"/></svg>'], ['zurueck', 'Letzten Strich zurück', '<svg viewBox="0 0 24 24"><path d="M8 4L3 9l5 5M3 9h11a6 6 0 010 12H8"/></svg>'], ['leer', 'Alles löschen', '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V3h6v4M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg>']].map(waag).join('')}</div>`;
  },
  // melde bekommt jeden Schritt: ('strich', s), ('punkt', [x, y]), ('zurueck'), ('leer')
  flaeche(melde = () => {}) {
    const striche = [];
    let farbe = 0, dicke = 1, radier = false, blatt, stift;
    const zeigeWahl = () => {
      const an = (w, ja) => $('brett').querySelector(`[data-w="${w}"]`).setAttribute('aria-pressed', ja);
      for (let i = 0; i < 8; i++) an('f' + i, !radier && i === farbe);
      for (let i = 0; i < 3; i++) an('d' + i, i === dicke);
      an('radier', radier);
    };
    return {
      bereit() {
        blatt = $('blatt'); stift = blatt.getContext('2d');
        MAL.spanne(blatt, () => MAL.alles(stift, striche));
        let finger = null;
        const ort = e => { const r = blatt.getBoundingClientRect(); return [(e.clientX - r.left - blatt.clientLeft) / blatt.clientWidth, (e.clientY - r.top - blatt.clientTop) / blatt.clientWidth]; };
        blatt.onpointerdown = e => {
          if (finger !== null || steht) return;
          finger = e.pointerId; try { blatt.setPointerCapture(finger); } catch (x) {}
          const s = { f: radier ? 8 : farbe, d: radier ? 3 : dicke, p: [ort(e)] };
          striche.push(s); MAL.linie(stift, s); melde('strich', s);
        };
        blatt.onpointermove = e => {
          if (e.pointerId !== finger || !striche.length) return;
          const s = striche.at(-1), ab = s.p.length - 1;
          for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = ort(x); s.p.push(p); melde('punkt', p); }
          MAL.linie(stift, { ...s, p: s.p.slice(ab) });
        };
        blatt.onpointerup = blatt.onpointercancel = e => { if (e.pointerId === finger) finger = null; };
        zeigeWahl();
      },
      klick(w) {
        if (w === 'radier') radier = !radier;
        else if (w === 'zurueck' || w === 'leer') { if (w === 'leer') striche.length = 0; else striche.pop(); MAL.alles(stift, striche); melde(w); }
        else if (w[0] === 'f') { farbe = +w[1]; radier = false; } else dicke = +w[1];
        zeigeWahl();
      },
    };
  },
};

const SPIELE = {
  /* ================= Kritzeln ================= */
  kritzeln: {
    n: 'Kritzeln', f: '#ffcf1f', t: K,
    regel: 'Einer bekommt ein geheimes Wort und malt es mit dem Finger. Alle anderen raten laut drauflos, bis die Zeit um ist. Buchstaben und Zahlen sind verboten!',
    regel2: 'Einer bekommt ein geheimes Wort und malt es mit dem Finger. Der andere rät laut drauflos, bis die Zeit um ist. Buchstaben und Zahlen sind verboten!',
    punkte: ['2 Punkte fürs Erraten', '2 fürs Malen'],
    async los() {
      const [m] = waehle(1);
      const wort = await geheimwort('kritzeln', m, 'Los, malen!', 'Merk es dir gut. Beim Malen steht es nicht mehr da.');
      return aufloesung(await this.malen(), wort, m);
    },
    malen() {
      const f = MAL.flaeche();
      return schirm(`${uhr(opt.zeit)}<canvas id="blatt" aria-label="Malfläche"></canvas>${MAL.werkzeug()}<div class="unten">${knopf('erraten', 'Erraten!', 'gruen')}</div>`, {
        sek: opt.zeit, bereit: () => f.bereit(), klick(w, ende) { if (w === 'erraten') ende(w); else f.klick(w); },
      });
    },
  },

  /* ================= Wer ist der Spion? ================= */
  spion: {
    n: 'Wer ist der Spion?', ab: 3, f: '#3a2f8f', t: '#fff',
    regel: 'Alle sehen dasselbe Wort, nur der Spion nicht. Stellt euch reihum Fragen dazu, ohne zu viel zu verraten. Danach stimmt ihr ab, wer der Spion ist.',
    punkte: ['Spion erwischt: 2 Punkte für alle', 'Spion entwischt: 3 für ihn'],
    async los() {
      const n = opt.spieler.length, spion = Math.floor(Math.random() * n), erster = Math.floor(Math.random() * n), wort = zieh('spion'), plus = punkteliste();
      for (let k = 0; k < n; k++) {
        const i = (erster + k) % n;
        await gib(i, 'Nur du darfst gucken. Verzieh keine Miene!');
        // Gleiche Farbe und gleicher Aufbau, damit ein Seitenblick nichts verrät
        await schirm(`<div class="mitte">${i === spion ? karte('Pssst, Geheimsache', 'Du bist der Spion!') : karte('Das Geheimwort', wort)}<p class="tipp">${i === spion ? 'Tu so, als wüsstest du das Wort, und finde es heraus.' : 'Einer kennt dieses Wort nicht. Finde ihn!'}</p></div><div class="unten">${knopf('ok', 'Gemerkt!')}</div>`);
      }
      const start = Math.floor(Math.random() * n), sek = Math.min(300, Math.max(120, n * 35));
      await schirm(`${uhr(sek)}<div class="mitte">${kopf(start, 'jubel')}<h1 data-passt>${nb(start)} stellt die erste Frage</h1><p class="blase">Zum Beispiel: „Warst du heute schon dort?“ oder „Würdest du das verschenken?“ Wer gefragt wurde, fragt als Nächstes.</p></div><div class="unten">${knopf('ok', 'Jetzt abstimmen')}</div>`, { sek });
      await countdown('Zeigt auf euren Verdächtigen!', 'Zeigt!');
      const tipp = await wer('Auf wen zeigen die meisten?', [], leise('keiner', 'Unentschieden'));
      Ton.trommel(1.8);
      await schirm(`<div class="mitte strahlen"><p class="ansage">Der Spion ist</p><p class="zahl">?</p></div>`, { sek: 1.9 });
      Ton.tusch(); ruettel(200);
      const erwischt = tipp === spion;
      if (!erwischt) {
        plus[spion] = 3;
        await schirm(`<div class="mitte strahlen"><p class="ansage">Entwischt! Der Spion war</p><h1 class="wortmarke" data-passt>${esc(nameVon(spion))}</h1>${kopf(spion, 'jubel')}${karte('Das Wort war', wort, 'klein')}</div><div class="unten">${knopf('ok', 'Weiter')}</div>`);
        return plus;
      }
      plus.fill(2); plus[spion] = 0;
      await schirm(`<div class="mitte strahlen"><p class="ansage">Erwischt! Der Spion ist</p><h1 class="wortmarke" data-passt>${esc(nameVon(spion))}</h1>${kopf(spion, 'doof')}</div><div class="unten"><p class="tipp">Letzte Chance: Errät der Spion das Wort, bekommt er auch 2 Punkte.</p>${knopf('ok', 'Wort aufdecken')}</div>`);
      if (await schirm(`<div class="mitte">${karte('Das Wort war', wort)}<p class="ansage">Hat ${nb(spion)} es erraten?</p></div><div class="unten zwei">${knopf('ja', 'Ja', 'gruen')}${knopf('nein', 'Nein', 'rot')}</div>`) === 'ja') plus[spion] = 2;
      return plus;
    },
  },

  /* ================= Stirnraten ================= */
  stirn: {
    n: 'Stirnraten', f: '#ff8124', t: K,
    regel: 'Halte dir das Handy an die Stirn, ohne hinzugucken. Die anderen erklären dir das Wort, und du rätst. Tippe auf „Richtig“, wenn du es hast, und auf „Weiter“, wenn du festhängst.',
    regel2: 'Halte dir das Handy an die Stirn, ohne hinzugucken. Der andere erklärt dir das Wort, und du rätst. Tippe auf „Richtig“, wenn du es hast, und auf „Weiter“, wenn du festhängst.',
    punkte: ['1 Punkt je Wort, höchstens 5'],
    async los() {
      const [i] = waehle(1), plus = punkteliste();
      await gib(i, 'Nicht gucken! Halte es gleich mit dem Bildschirm nach vorn an die Stirn.');
      await countdown('Handy an die Stirn!');
      const l = await wortlauf('stirn', w => `<h1 class="riesenwort" data-passt="hoch">${esc(w)}</h1>`, knopf('ja', 'Richtig', 'gruen') + knopf('weiter', 'Weiter', 'gelb'));
      plus[i] = Math.min(5, await nachlese(l, 'Zeit um!'));
      return plus;
    },
  },

  /* ================= Verbotene Wörter ================= */
  verboten: {
    n: 'Verbotene Wörter', f: '#f23645', t: '#fff',
    regel: 'Erkläre den Begriff, ohne die fünf verbotenen Wörter zu sagen. Dein Aufpasser guckt mit aufs Handy und drückt bei jedem Patzer auf die Hupe. Alle anderen raten.',
    regel2: 'Erkläre den Begriff, ohne die fünf verbotenen Wörter zu sagen. Der andere rät und darf nicht aufs Handy gucken. Rutscht dir eins raus, sei ehrlich und drück auf die Hupe.',
    punkte: ['1 Punkt je erratenes Wort', '1 je Hupe für den Aufpasser'],
    punkte2: ['1 Punkt je erratenes Wort', '1 je Hupe für den anderen'],
    async los() {
      const [i] = waehle(1), a = (i + 1) % opt.spieler.length, plus = punkteliste();
      await gib(i, zuZweit() ? `Du erklärst, ${nb(a)} rät und darf nicht gucken.` : `${nb(a)} ist dein Aufpasser und setzt sich neben dich. Alle anderen dürfen nicht gucken.`);
      await countdown('Gleich geht es los!');
      const l = await wortlauf('verboten', x => `<div class="karte tabu"><h1 data-passt>${esc(x.w)}</h1><ul>${x.v.map(v => `<li>${esc(v)}</li>`).join('')}</ul></div>`,
        knopf('ja', 'Erraten!', 'gruen') + knopf('hupe', 'Hupe!', 'rot') + knopf('weiter', 'Weiter', 'gelb'));
      const hupen = l.filter(x => x.e === 'hupe').length;
      plus[i] = Math.min(5, await nachlese(l, 'Zeit um!'));
      plus[a] = Math.min(3, hupen);
      return plus;
    },
  },

  /* ================= Pantomime ================= */
  pantomime: {
    n: 'Pantomime', f: '#1fc27e', t: K,
    regel: 'Spiel den Begriff vor, ohne ein Wort oder ein Geräusch. Die anderen raten, bis die Zeit um ist.',
    regel2: 'Spiel den Begriff vor, ohne ein Wort oder ein Geräusch. Der andere rät, bis die Zeit um ist.',
    punkte: ['2 Punkte fürs Erraten', '2 fürs Vorspielen'],
    async los() {
      const [i] = waehle(1);
      const wort = await geheimwort('pantomime', i, 'Los, vorspielen!', 'Leg das Handy danach so hin, dass ihr die Zeit seht.');
      const e = await schirm(`${uhr(opt.zeit)}<div class="mitte strahlen"><p class="ansage">Psst! ${nb(i)} spielt vor</p>${figur(opt.spieler[i].f, 'jubel', 'tanzt')}</div><div class="unten">${knopf('erraten', 'Erraten!', 'gruen')}</div>`, { sek: opt.zeit });
      return aufloesung(e, wort, i);
    },
  },

  /* ================= Wer würde eher? ================= */
  eher: {
    n: 'Wer würde eher?', f: '#ff79b9', t: K,
    regel: 'Eine Frage erscheint, und der Countdown läuft. Bei „Zeigt!“ zeigen alle gleichzeitig auf die Person, die am besten passt. Wer die meisten Finger abbekommt, kriegt einen Punkt.',
    regel2: 'Eine Frage erscheint, und der Countdown läuft. Bei „Zeigt!“ zeigt ihr gleichzeitig auf euch selbst oder den anderen. Seid ihr euch einig, bekommt diese Person einen Punkt.',
    punkte: ['3 Fragen, je 1 Punkt'],
    async los() {
      const plus = punkteliste();
      for (let k = 1; k <= 3; k++) {
        let f;
        do {
          f = zieh('eher');
          f = esc(/\?$/.test(f) ? f : `Wer würde eher ${f.replace(/^wer würde eher\s+/i, '')}?`);
        } while (await schirm(`<div class="mitte"><p class="ansage">Frage ${k} von 3</p><h1 class="blase frage" data-passt="hoch">${f}</h1>${figur(6, 'jubel')}</div><div class="unten">${knopf('ok', 'Alle bereit!')}${leise('neu', 'Andere Frage')}</div>`) === 'neu');
        await countdown(f, 'Zeigt!');
        if (zuZweit()) {
          const w = await wer('Auf wen habt ihr beide gezeigt?', [], leise('keiner', 'Wir sind uns nicht einig'));
          if (w !== 'keiner') plus[w]++;
          continue;
        }
        const an = new Set();
        await schirm(`<div class="mitte oben-an"><h1 data-passt>Wer hat die meisten Finger?</h1><p class="tipp">Bei Gleichstand mehrere antippen.</p><div class="spielerwahl">${opt.spieler.map((_, i) => spielerknopf(i, false)).join('')}</div></div><div class="unten">${knopf('ok', 'Weiter')}</div>`, {
          klick(w, ende, b) {
            if (w === 'ok') return ende();
            an.has(+w) ? an.delete(+w) : (an.add(+w), Ton.stimme(opt.spieler[w].f));
            b.outerHTML = spielerknopf(+w, an.has(+w));
          },
        });
        for (const i of an) plus[i]++;
      }
      return plus;
    },
  },

  /* ================= Wahrheit oder Pflicht ================= */
  wahrheit: {
    n: 'Wahrheit oder Pflicht', f: '#2fa4ff', t: K,
    regel: 'Drei von euch sind nacheinander dran. Du entscheidest: eine Frage ehrlich beantworten oder eine Quatschaufgabe machen. Wer kneift, bekommt keine Punkte.',
    regel2: 'Ihr seid nacheinander dran. Du entscheidest: eine Frage ehrlich beantworten oder eine Quatschaufgabe machen. Wer kneift, bekommt keine Punkte.',
    punkte: ['2 Punkte, wenn du es schaffst'],
    async los() {
      const plus = punkteliste();
      for (const i of waehle(3)) {
        const art = await schirm(`<div class="mitte strahlen"><p class="ansage">${nb(i)}, du bist dran!</p>${kopf(i, 'froh')}</div><div class="unten hoch">${knopf('wahrheit', 'Wahrheit', 'gelb')}${knopf('pflicht', 'Pflicht', 'rot')}</div>`);
        let getauscht = false, w;
        do {
          if (w) getauscht = true;
          w = await schirm(`<div class="mitte"><p class="ansage">${art === 'pflicht' ? 'Pflicht' : 'Wahrheit'} für ${nb(i)}</p><h1 class="blase frage" data-passt="hoch">${esc(zieh(art))}</h1>${kopf(i, 'froh')}</div><div class="unten">${knopf('ja', 'Geschafft!', 'gruen')}<div class="reihe">${leise('nein', 'Ich kneife')}${getauscht ? '' : leise('neu', art === 'pflicht' ? 'Andere Aufgabe' : 'Andere Frage')}</div></div>`);
        } while (w === 'neu');
        if (w === 'ja') { plus[i] = 2; Ton.richtig(); } else Ton.weiter();
      }
      return plus;
    },
  },

  /* ================= Reaktionsduell ================= */
  duell: {
    n: 'Reaktionsduell', f: '#b9e31f', t: K,
    regel: 'Zwei Spieler legen das Handy zwischen sich, jeder bekommt eine Hälfte. Tippe sofort, wenn „Jetzt!“ kommt, aber fall nicht auf Quatsch wie „Jacke!“ herein. Wer zu früh tippt, verliert den Durchgang, und wer zuerst zwei gewinnt, siegt.',
    punkte: ['3 Punkte für den Sieg'],
    async los() {
      const wer = waehle(2), plus = punkteliste();
      await schirm(`<div class="mitte strahlen gegen"><div>${kopf(wer[0], 'jubel')}<h1 data-passt>${esc(nameVon(wer[0]))}</h1></div><p class="zahl los">gegen</p><div>${kopf(wer[1], 'jubel')}<h1 data-passt>${esc(nameVon(wer[1]))}</h1></div></div><div class="unten"><p class="tipp">Legt das Handy flach zwischen euch auf den Tisch.</p>${knopf('ok', 'Handy liegt')}</div>`);
      const s = await this.duell(wer);
      Ton.tusch();
      plus[wer[s]] = 3;
      await schirm(`<div class="mitte strahlen"><p class="ansage">Schnellster Finger</p><h1 class="wortmarke" data-passt>${esc(nameVon(wer[s]))}</h1>${kopf(wer[s], 'jubel')}</div><div class="unten">${knopf('ok', 'Weiter')}</div>`);
      return plus;
    },
    duell(wer) {
      const siege = [0, 0], bereit = [false, false];
      let phase = 'bereit', signal = 0;
      return schirm(`<div class="duell">${[1, 0].map(i => `<div class="haelfte" data-seite="${i}" role="button" tabindex="0" aria-label="Hälfte von ${esc(nameVon(wer[i]))}"><p class="siege"></p>${kopf(wer[i])}<p class="ruf" data-passt>Bereit?</p><p class="klein">${esc(nameVon(wer[i]))}, tippe hier</p></div>`).join('')}</div>`, {
        bereit(ende) {
          const h = [0, 1].map(i => $('brett').querySelector(`[data-seite="${i}"]`));
          const sag = (i, ruf, klein, klasse) => {
            h[i].className = 'haelfte ' + klasse;
            h[i].querySelector('.ruf').textContent = ruf; h[i].querySelector('.klein').textContent = klein;
            h[i].querySelector('.siege').innerHTML = [0, 1].map(k => `<i class="${k < siege[i] ? 'an' : ''}"></i>`).join('');
            h[i].querySelector('svg').setAttribute('class', 'figur ' + ({ sieg: 'jubel', pech: 'doof' }[klasse] || 'froh'));
          };
          const beide = (...a) => { sag(0, ...a); sag(1, ...a); passen(); };
          const warte = fallen => {
            beide('Warte …', 'Erst bei „Jetzt!“ tippen', 'wartet');
            nach(1.2 + Math.random() * 2.6, () => {
              if (fallen) { Ton.plop(); beide(zufall(FALLEN), 'Erst bei „Jetzt!“ tippen', 'wartet falle'); nach(.9, () => warte(fallen - 1)); return; }
              phase = 'jetzt'; signal = performance.now();
              beide('Jetzt!', 'Tipp, tipp, tipp!', 'jetzt'); Ton.los();
            });
          };
          const durchgang = () => { phase = 'warten'; warte(Math.floor(Math.random() * 3)); };
          const gewonnen = (i, ruf, klein, rufV, kleinV) => {
            phase = 'schluss'; auftraege.clear(); siege[i]++;
            sag(i, ruf, klein, 'sieg'); sag(1 - i, rufV, kleinV, 'pech'); passen();
            nach(2.2, () => siege[i] === 2 ? ende(i) : durchgang());
          };
          const tippt = i => {
            if (steht) return;
            if (phase === 'bereit') {
              if (bereit[i]) return;
              bereit[i] = true; Ton.stimme(opt.spieler[wer[i]].f); sag(i, 'Bereit!', 'Finger weg vom Bildschirm', 'fertig');
              if (bereit[0] && bereit[1]) { phase = 'schluss'; nach(.8, durchgang); }
            } else if (phase === 'warten') {
              Ton.hupe(); ruettel(250); gewonnen(1 - i, 'Punkt!', 'Einfach durch Abwarten', 'Zu früh!', 'Das war noch nicht das Signal');
            } else if (phase === 'jetzt') {
              const ms = Math.max(1, Math.round(performance.now() - signal));
              Ton.richtig(); ruettel(60); gewonnen(i, 'Schneller!', `${(ms / 1000).toFixed(2).replace('.', ',')} Sekunden`, 'Zu langsam', 'Beim nächsten Mal');
            }
          };
          h.forEach((e, i) => { sag(i, 'Bereit?', `${nameVon(wer[i])}, tippe hier`, ''); e.onpointerdown = x => { x.preventDefault(); tippt(i); }; e.onkeydown = x => { if (x.key === ' ' || x.key === 'Enter') { x.preventDefault(); if (!x.repeat) tippt(i); } }; });
        },
      });
    },
  },
};
