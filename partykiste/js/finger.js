// Fingersalat: Finger auf bunte Felder legen, liegen lassen und sich verknoten.
{
// Fünf gleichzeitige Berührungen sind auf iPhones die Grenze, darum höchstens vier Finger
const FELDER = [['Rot', '#f5323c', 'M12 3l2.8 6 6.6.7-5 4.4 1.5 6.5L12 17.2 6.1 20.6l1.5-6.5-5-4.4 6.6-.7z'], ['Blau', '#2fa4ff', 'M4 4h16v16H4z'], ['Gelb', '#ffcf1f', 'M12 3l10 18H2z'], ['Grün', '#24ab5e', 'M12 2.5a9.5 9.5 0 100 19 9.5 9.5 0 100-19z'], ['Weiß', '#ffffff', 'M12 21C-4 10 5 1 12 7c7-6 16 3 0 14z']];
const SPALTEN = 4, ZEILEN = 5, ANZAHL = SPALTEN * ZEILEN;

SPIELE.finger = {
  n: 'Fingersalat', f: '#a86bf7', t: K,
  regel: 'Legt je einen Finger auf eure Figur und lasst ihn liegen. Wer aufgerufen wird, rutscht schnell auf die genannte Farbe. Wer loslässt oder trödelt, fliegt raus, und der Letzte gewinnt.',
  regel2: 'Legt je zwei Finger auf eure Figuren und lasst sie liegen. Wer aufgerufen wird, setzt den wackelnden Finger schnell auf die genannte Farbe. Wer loslässt oder trödelt, verliert.',
  punkte: ['3 Punkte für den Sieg', '1 für Platz zwei'],
  punkte2: ['3 Punkte für den Sieg'],
  async los() {
    const wer = waehle(Math.min(4, opt.spieler.length)), plus = punkteliste();
    await schirm(`<div class="mitte strahlen"><p class="ansage">${wer.length < opt.spieler.length ? 'Heute verknoten sich' : 'Finger frei machen!'}</p><div class="spielerwahl">${wer.map(i => `<div class="spieler">${kopf(i, 'jubel')}<span data-passt>${esc(nameVon(i))}</span></div>`).join('')}</div></div><div class="unten"><p class="tipp">Legt das Handy flach auf den Tisch und stellt euch drum herum.</p>${knopf('ok', 'Handy liegt')}</div>`);
    const platz = await this.salat(wer); // Sieger zuerst
    Ton.tusch();
    plus[platz[0]] = 3;
    if (platz.length > 2) plus[platz[1]] = 1;
    await schirm(`<div class="mitte strahlen"><p class="ansage">Entknotet und gewonnen</p><h1 class="wortmarke" data-passt>${esc(nameVon(platz[0]))}</h1>${kopf(platz[0], 'jubel')}</div><div class="unten">${knopf('ok', 'Weiter')}</div>`);
    return plus;
  },
  // solo = {finger, zuege}: Online spielt jeder auf dem eigenen Handy, gezählt werden geschaffte Züge
  salat(wer, solo) {
    const farben = mische([...Array(ANZAHL).keys()].map(i => i % FELDER.length));
    const start = mische([...Array(ANZAHL).keys()]);
    const finger = wer.flatMap(i => Array.from({ length: solo ? solo.finger : wer.length === 2 ? 2 : 1 }, () => ({ i, feld: start.pop(), id: null, fehlt: null })));
    const raus = [];
    let phase = 'legen', befehl = null, zaehler = 0;
    return schirm(`<div class="befehl" role="status"><p></p><div class="frist"><i></i></div></div><div class="matte">${farben.map((f, i) => `<div class="feld-f" data-feld="${i}" style="--c:${FELDER[f][1]}"><svg class="form" viewBox="0 0 24 24" aria-hidden="true"><path d="${FELDER[f][2]}"/></svg></div>`).join('')}</div>`, {
      bereit(ende) {
        const matte = $('brett').querySelector('.matte'), text = $('brett').querySelector('.befehl p'), frist = $('brett').querySelector('.frist');
        const felder = [...matte.children];
        const sag = t => { text.innerHTML = t; };
        const leben = () => [...new Set(finger.map(f => f.i))];
        const zeichne = () => felder.forEach((e, n) => {
          const f = finger.find(x => x.feld === n), ziel = befehl && !f && farben[n] === befehl.farbe;
          e.className = 'feld-f' + (f ? (f.id === null ? ' wartet' : ' liegt') : '') + (befehl?.f === f && f ? ' muss' : '') + (ziel ? ' ziel' : '');
          if (e.dataset.wer !== String(f?.i)) { e.dataset.wer = f?.i; e.querySelector('.figur')?.remove(); if (f) e.insertAdjacentHTML('beforeend', kopf(f.i)); }
        });
        // Alle Finger müssen liegen, dann geht es (weiter)
        const legen = grund => {
          phase = 'legen'; befehl = null; auftraege.clear(); frist.style.setProperty('--rest', 0);
          finger.forEach(f => { f.fehlt = null; });
          sag(grund || (solo ? (solo.finger > 1 ? `Leg ${solo.finger} Finger auf deine Figuren!` : 'Leg einen Finger auf deine Figur!') : wer.length === 2 ? 'Legt je zwei Finger auf eure Figuren!' : 'Legt einen Finger auf eure Figur!')); zeichne(); pruefe();
        };
        const pruefe = () => {
          if (phase !== 'legen' || finger.some(f => f.id === null)) return;
          phase = 'gleich'; sag('Liegen lassen …'); Ton.zaehl();
          nach(1.2, () => { phase = 'spiel'; naechster(); });
        };
        const naechster = () => {
          const kandidaten = finger.filter(f => f !== befehl?.alt || finger.length < 2), f = zufall(kandidaten);
          const frei = FELDER.map((_, k) => k).filter(k => k !== farben[f.feld] && farben.some((x, n) => x === k && !finger.some(g => g.feld === n)));
          const farbe = zufall(frei), sek = Math.max(1.6, 5 - zaehler++ * .14);
          befehl = { f, farbe };
          if (f.fehlt) { auftraege.delete(f.fehlt); f.fehlt = null; }
          sag(`${solo ? 'Wackelfinger' : nb(f.i)} auf <b style="--c:${FELDER[farbe][1]}">${FELDER[farbe][0]}!</b>`); Ton.los(); zeichne();
          befehl.frist = nach(sek, () => fliegt(f, 'zu langsam'), rest => frist.style.setProperty('--rest', rest / sek));
        };
        const geschafft = (f, n, id) => {
          auftraege.delete(befehl.frist); f.feld = n; f.id = id; f.fehlt = null; befehl = { alt: f }; if (solo) solo.zuege++;
          frist.style.setProperty('--rest', 0); Ton.richtig(); sag('Liegen lassen …'); zeichne();
          nach(.7, naechster);
        };
        const fliegt = (f, warum) => {
          const i = f.i;
          auftraege.clear(); raus.unshift(i); befehl = null; frist.style.setProperty('--rest', 0);
          for (let k = finger.length - 1; k >= 0; k--) if (finger[k].i === i) finger.splice(k, 1);
          finger.forEach(g => { g.fehlt = null; });
          Ton.hupe(); ruettel(250); sag(solo ? `Raus: ${warum}!` : `${nb(i)} ist raus: ${warum}!`);
          if (solo) { phase = 'schluss'; zeichne(); nach(1.3, () => ende(solo.zuege)); return; }
          if (leben().length === 1) { phase = 'schluss'; zeichne(); nach(1.8, () => ende([leben()[0], ...raus])); return; }
          zeichne(); phase = 'legen'; nach(1.8, () => legen('Alle anderen: Finger wieder auf eure Figuren!'));
          phase = 'umbau';
        };
        const feldBei = e => {
          const r = matte.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * SPALTEN), y = Math.floor((e.clientY - r.top) / r.height * ZEILEN);
          return x < 0 || y < 0 || x >= SPALTEN || y >= ZEILEN ? -1 : y * SPALTEN + x;
        };
        const ziel = n => n >= 0 && befehl?.f && farben[n] === befehl.farbe && !finger.some(g => g.feld === n);
        matte.onpointerdown = e => {
          e.preventDefault(); if (steht) return;
          try { e.target.releasePointerCapture(e.pointerId); } catch (x) {}
          const n = feldBei(e);
          if (phase === 'spiel' && ziel(n)) return geschafft(befehl.f, n, e.pointerId);
          const f = finger.find(g => g.feld === n && g.id === null);
          if (!f) return;
          f.id = e.pointerId;
          if (f.fehlt) { auftraege.delete(f.fehlt); f.fehlt = null; }
          if (phase === 'legen') Ton.stimme(opt.spieler[f.i].f);
          zeichne(); pruefe();
        };
        const bewegt = e => { // Hinüberrutschen gilt auch
          if (phase === 'spiel' && !steht && befehl?.f?.id === e.pointerId) { const n = feldBei(e); if (ziel(n)) geschafft(befehl.f, n, e.pointerId); }
        };
        const weg = e => {
          const f = finger.find(g => g.id === e.pointerId); if (!f) return;
          f.id = null;
          if (steht || phase === 'gleich' || (e.type === 'pointercancel' && phase === 'spiel')) legen(e.type === 'pointercancel' ? 'Das Handy hat gezwinkert. Finger wieder drauf!' : 'Zu früh los! Finger wieder drauf!');
          else if (phase === 'spiel' && befehl?.f !== f) f.fehlt = nach(.35, () => fliegt(f, 'losgelassen')); // kurzes Zucken verzeihen
          zeichne();
        };
        // Auf window, damit auch Finger zählen, die neben der Matte landen
        const stopp = new AbortController();
        addEventListener('pointermove', e => { if (!matte.isConnected) return stopp.abort(); bewegt(e); }, { signal: stopp.signal });
        for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!matte.isConnected) return stopp.abort(); weg(e); }, { signal: stopp.signal });
        matte.oncontextmenu = e => e.preventDefault();
        matte.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // keine Lupe, kein Zoom
        legen();
      },
    });
  },
};
}
