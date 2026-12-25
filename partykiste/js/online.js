// Online-Party: Jeder spielt am eigenen Handy. Das Handy des Gastgebers führt das Spiel und verschickt Szenen
// (nur Daten, nie HTML), jedes Handy malt seine Szene selbst und schickt höchstens eine Antwort je Szene zurück.
const Online = (() => {
const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LAENGE = 5, MAX = 12, PUFFER = 2.5; // Sekunden Nachsicht für lahme Leitungen
const kurz = (x, n) => String(x ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const ganz = (x, von, bis) => Math.min(bis, Math.max(von, Math.floor(+x) || 0));
let pid; try { pid = sessionStorage.getItem('partykiste.pid'); } catch (e) {}
if (!pid) { pid = Math.random().toString(36).slice(2, 8); try { sessionStorage.setItem('partykiste.pid', pid); } catch (e) {} }

let netz = null, rolle = '', code = '', ich = -1, z = null, gezeigt = 0, live = null, start = 0; // z: aktuelle Szene
let meins = {}, da = new Set(), ratNr = Date.now() % 1e8, hostWeg = 0, takt = 0;
let warte = null, antworten = new Map(), nr = 0; const ratStand = new Map(); // nur beim Gastgeber
const gastgeber = () => rolle === 'host';

/* ---------- Senden und Empfangen ---------- */
function senden() {
  if (!netz) return;
  const p = { v: 1, pid, n: opt.ich.n, f: opt.ich.f };
  if (z) p.nr = z.nr;
  for (const k of ['a', 'r', 's', 'l']) if (meins[k] !== undefined) p[k] = meins[k];
  if (gastgeber()) Object.assign(p, { h: 1, sp: opt.spieler.map((s, i) => [s.i, s.n, s.f, s.p, da.has(i) ? 1 : 0]), z, al: Math.round((performance.now() - start) / 100) / 10 });
  netz.setz(p);
}
// Was Spieler i gerade sendet, auch man selbst
const daten = i => i === ich ? { nr: z?.nr, ...meins } : netz?.alle().find(p => p.pid === opt.spieler[i]?.i);
function antworte(a) {
  if (!z || meins.a !== undefined) return;
  meins.a = a; senden(); if (gastgeber()) empfang();
}
function ratelos(text) { // Rateversuche: die letzten vier, damit keiner verloren geht
  meins.r = [...(meins.r || []).slice(-3), [++ratNr, z.nr, text]]; senden(); if (gastgeber()) empfang();
}
function empfang(ende) {
  if (!netz) return;
  if (ende === 'ende') return raus('Die Verbindung zur Party ist abgebrochen.');
  const alle = netz.alle().filter(p => p.v === 1 && typeof p.pid === 'string');
  if (gastgeber()) hostEmpfang(alle); else gastEmpfang(alle);
}

function gastEmpfang(alle) {
  const h = alle.find(p => p.h === 1 && Array.isArray(p.sp));
  if (!h) return;
  hostWeg = 0; $('funkloch').hidden = true;
  opt.spieler = h.sp.slice(0, MAX).map(s => ({ i: kurz(s[0], 12), n: kurz(s[1], 14), f: ganz(s[2], 0, FIGUREN.length - 1), p: ganz(s[3], 0, 9999), z: 0 }));
  da = new Set(h.sp.map((s, i) => s[4] ? i : -1).filter(i => i >= 0));
  ich = opt.spieler.findIndex(s => s.i === pid);
  if (ich < 0) { if (alle.length && !z && opt.spieler.length >= MAX) raus('Diese Party ist schon voll.'); return; }
  if (!h.z || typeof h.z !== 'object') return;
  if (h.z.nr !== z?.nr) { meins = { r: meins.r }; start = performance.now() - ganz(h.al, 0, 600) * 1000; z = h.z; senden(); }
  z = h.z;
  male();
}

function hostEmpfang(alle) {
  let neu = false;
  const vorher = [...da].join(), jetzt = new Set([ich]);
  for (const p of alle) {
    let i = opt.spieler.findIndex(s => s.i === p.pid);
    const n = kurz(p.n, 14), f = ganz(p.f, 0, FIGUREN.length - 1);
    if (i < 0) i = opt.spieler.findIndex((s, k) => n && s.n === n && k !== ich && !da.has(k) && !alle.some(q => q.pid === s.i)); // war kurz weg und kam neu
    if (i < 0) {
      if (opt.spieler.length >= MAX) continue;
      const frei = opt.spieler.some(s => s.f === f) ? FIGUREN.findIndex((_, k) => !opt.spieler.some(s => s.f === k)) : f;
      opt.spieler.push({ i: p.pid, n, f: Math.max(0, frei), p: 0, z: Math.min(...opt.spieler.map(s => s.z || 0)) });
      i = opt.spieler.length - 1; Ton.stimme(opt.spieler[i].f);
    }
    opt.spieler[i].i = p.pid;
    jetzt.add(i);
  }
  da = jetzt;
  if (z?.typ === 'lobby' && opt.spieler.some((s, i) => !da.has(i) && !s.p)) { // Wer ohne Punkte geht, verschwindet
    const bleibt = opt.spieler.filter((s, i) => da.has(i) || s.p), weg = new Set(bleibt.filter(s => da.has(opt.spieler.indexOf(s))));
    opt.spieler = bleibt; da = new Set([...bleibt.keys()].filter(i => weg.has(bleibt[i]))); ich = bleibt.findIndex(s => s.i === pid);
    neu = true;
  }
  if (vorher !== [...da].join()) neu = true;
  for (const i of da) {
    if (!warte) break; // die Szene kann mittendrin enden
    const p = daten(i); if (!p) continue;
    if (warte.rat) for (const e of Array.isArray(p.r) ? p.r.slice(-4) : []) {
      if (!Array.isArray(e) || e[1] !== z.nr || !(e[0] > (ratStand.get(opt.spieler[i].i) || 0))) continue;
      ratStand.set(opt.spieler[i].i, e[0]);
      if (z.mit.includes(i)) warte?.rat?.(i, kurz(e[2], 40));
      neu = true;
    }
    if (warte && p.nr === z.nr && p.a !== undefined && p.a !== null && warte.von.includes(i) && !antworten.has(i)) { antworten.set(i, p.a); z.fertig = [...antworten.keys()]; neu = true; }
  }
  if (neu) { senden(); optSichern(); male(); if (z?.typ === 'lobby') Haupt.lobby(); } else live?.();
  pruefe();
}
function pruefe() {
  if (!warte) return;
  const alleDa = warte.von.length && warte.von.every(i => antworten.has(i) || !da.has(i));
  const stockt = warte.rat && (!da.has(z.dran) || hier(z.mit).length < 2); // Zeigender oder alle Ratenden sind weg
  if (alleDa || stockt || (warte.frist && performance.now() > warte.frist)) weiter();
}
function weiter() { const w = warte; warte = null; w?.ok(antworten); }

// Gastgeber: Szene an alle schicken. Fertig, wenn alle aus "von" geantwortet haben oder die Zeit um ist.
function szene(typ, d = {}, { sek = 0, von = [], rat = null } = {}) {
  return new Promise((ok, nein) => {
    nr = Math.max(nr + 1, Date.now() % 1e9);
    antworten = new Map(); meins = { r: meins.r }; start = performance.now();
    z = { mit: [...da], ...d, typ, nr, sek, von, fertig: [] };
    warte = { ok, nein, von, rat, frist: sek ? start + (sek + (von.length || rat ? PUFFER : 0)) * 1000 : 0 };
    senden(); male();
  });
}
const aendere = d => { Object.assign(z, d); senden(); male(); };

function male() {
  if (!z || !netz) return;
  if (z.nr !== gezeigt) {
    gezeigt = z.nr; live = null;
    aktiv?.abbruch(ABBRUCH);
    const s = SPIELE[z.id];
    $('b-name').textContent = z.runde ? `Runde ${ganz(z.runde[0], 1, 99)} von ${ganz(z.runde[1], 1, 99)}` : s?.n || 'Online-Party';
    if (!Object.hasOwn(SZENEN, z.typ)) return;
    if (z.typ !== 'lobby' && z.typ !== 'ehrung') zeige('buehne', s?.f || '#ff4f8b', s?.t || K);
    live = z.typ !== 'lobby' && z.typ !== 'stand' && z.typ !== 'ehrung' && !z.mit?.includes(ich)
      ? zeigeText('Gleich bist du dabei', 'Die Runde läuft schon. Bei der nächsten spielst du mit.') : SZENEN[z.typ](z) || null;
  }
  live?.();
}
const rest = () => Math.max(1, Math.round(z.sek - (performance.now() - start) / 1000));
// Ein Schirm, der still verschwindet, sobald die nächste Szene kommt
const bild_ = (html, o) => schirm(html, o).catch(e => { if (e !== ABBRUCH) throw e; return ABBRUCH; });
const vorbei = () => zeigeText('Drin!', '', true);
function zeigeText(titel, text, fehlende, wer = ich) {
  bild_(`<div class="mitte strahlen"><h1 class="wortmarke" data-passt>${titel}</h1>${opt.spieler[wer] ? kopf(wer, 'jubel') : ''}<p class="tipp" id="wartet">${text}</p><div class="koepfe" id="koepfe"></div></div>`, { klick() {} });
  const neu = () => {
    const l = z.von?.filter(i => da.has(i) && !z.fertig?.includes(i) && i !== ich) || [];
    $('wartet').textContent = l.length ? 'Es fehlen noch:' : 'Gleich geht es weiter.';
    $('koepfe').innerHTML = koepfe(l);
  };
  return live = fehlende ? neu : () => {};
}
const koepfe = l => l.map(i => `<span>${kopf(i)}<small>${esc(nameVon(i))}</small></span>`).join('');
const zuschauen = (titel, text, wer) => zeigeText(titel, text, false, wer);
// Antwortet mit dem Rückgabewert und zeigt danach, wer noch fehlt
async function frage(html, o = {}) {
  const w = await bild_(html, { sek: z.sek ? rest() : 0, ...o });
  if (w === ABBRUCH) return;
  live = vorbei(); antworte(w === 'zeit' ? o.zeit?.() ?? '' : w); live?.();
}
// Eine Zeile Text eintippen; bei Zeitablauf gilt, was schon da steht
function tippe(oben, { max = 40, platz = 'Dein Wort', los = 'Abschicken', nix = '', pruef, gross } = {}) {
  let wert = '';
  const lies = () => { wert = kurz($('antwort')?.value ?? wert, max); return wert; };
  frage(`${uhr(rest())}<form class="mitte oben-an" id="tippen">${oben}<${gross ? 'textarea rows="4"' : 'input'} id="antwort" maxlength="${max}" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="done" aria-label="${platz}" placeholder="${platz}">${gross ? '</textarea>' : ''}<button type="button" class="gross gelb" data-w="ok">${los}</button><p class="tipp" id="mahnung" role="status"></p>${nix ? leise('nix', nix) : ''}</form>`, {
    zeit: () => wert,
    bereit(ende) {
      const ab = () => { if (!lies()) { $('mahnung').textContent = 'Schreib erst etwas ins Feld!'; return $('antwort').focus(); } const m = pruef?.(wert); if (m) { $('mahnung').textContent = m; Ton.hupe(); return $('antwort').focus(); } Ton.plop(); ende(wert); };
      $('antwort').focus({ preventScroll: true });
      $('antwort').oninput = () => { lies(); if (pruef?.(wert)) wert = ''; };
      $('tippen').onsubmit = e => { e.preventDefault(); ab(); };
      $('tippen').ab = ab;
    },
    klick(w, ende) { if (w === 'nix') ende(''); else $('tippen').ab(); },
  });
}

/* ---------- Zeichnung als Text: S Farbe Dicke, dann je Punkt vier Zeichen; U zurück, L leer ---------- */
const b36 = x => ganz(x * 1000, 0, 1295).toString(36).padStart(2, '0');
function zeichnung(log) {
  const l = [];
  for (let i = 0; i < log.length;) {
    const c = log[i];
    if (c === 'S') { if (i + 3 > log.length) break; l.push({ f: ganz(log[i + 1], 0, 8), d: ganz(log[i + 2], 0, 3), p: [] }); i += 3; }
    else if (c === 'U') { l.pop(); i++; } else if (c === 'L') { l.length = 0; i++; }
    else { if (i + 4 > log.length) break; const x = parseInt(log.slice(i, i + 2), 36) / 1000, y = parseInt(log.slice(i + 2, i + 4), 36) / 1000; if (l.length && x >= 0 && y >= 0) l.at(-1).p.push([x, y]); i += 4; }
  }
  return l.filter(s => s.p.length);
}

const EMOJIS = '😀 😂 😍 😎 😴 😭 😡 😱 🤔 🤢 🥶 🥵 🤯 😈 👻 💀 🤖 👽 👶 👦 👧 👨 👩 👴 👵 👮 👷 🧑‍🍳 🧑‍🚀 🧑‍🎨 🧑‍🌾 🧑‍⚕️ 🧙 🧛 🧜 🤴 👸 🎅 👀 👂 👃 👄 👅 🦷 🦴 💪 🦵 🦶 👋 👍 👎 👏 👉 👈 👆 👇 🙏 🏃 🚶 🧍 🧎 💃 🏊 🏄 🚴 🧗 🏋️ 🤸 ⛷️ 🏂 🛌 🛀 🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐵 🦁 🐮 🐷 🐸 🐔 🐧 🐦 🦆 🦉 🐴 🐝 🦋 🐌 🐞 🕷️ 🐢 🐍 🐙 🐠 🐬 🐳 🦈 🐘 🦒 🦘 🐑 🐓 🌲 🌴 🌵 🌷 🌻 🍄 🌍 🌙 ☀️ ⭐ ☁️ ⛈️ 🌈 ❄️ 💨 💧 🌊 🔥 🍎 🍌 🍓 🍋 🍉 🥕 🌽 🧅 🍞 🧀 🥚 🍳 🍔 🍟 🍕 🌭 🍝 🍣 🍦 🍰 🍫 🍿 ☕ 🥤 🍼 🥄 🔪 🍽️ ⚽ 🏀 🎾 🎳 ⛳ 🎣 🥊 🏹 🎿 🏆 🎮 🎲 🎨 🎤 🎸 🎹 🥁 🎻 🎺 🎬 🎈 🎁 🎉 🚗 🚌 🚓 🚑 🚒 🚜 🚲 🛴 🏍️ 🚂 ✈️ 🚀 🚁 ⛵ 🚢 🚦 ⛽ 🏠 🏰 🏥 🏫 ⛺ 🏖️ 🏝️ 🌋 🏔️ 🚪 🪟 🛏️ 🛋️ 🚽 🚿 🛁 🧹 🧺 🧻 🧼 🪥 ✂️ 📌 📎 ✏️ 📖 📱 💻 📷 📺 ⏰ 🔦 💡 🔨 🔧 🪚 🪜 🧲 🔑 🔒 💰 ✉️ 📦 🧳 👓 👕 👖 👗 🧦 🧤 🧣 👟 👠 🎩 👑 💍 ☂️ 💊 🩹 ❤️ 💔 💤 💥 💦 🎵 ❌ ✅ ❓ ❗ ➡️ ⬅️ ⬆️ ⬇️ 🔄 ➕ 1️⃣ 2️⃣ 3️⃣'.split(' ');

/* ---------- Szenen: jedes Handy malt sie selbst, alles aus dem Netz läuft durch esc() ---------- */
const darf = i => z.dran === ich ? i : -1;
const liste = (l, zeile) => `<ol class="tabelle">${l.map((i, k) => opt.spieler[i] ? `<li style="--i:${k};--c:${FIGUREN[opt.spieler[i].f].f}">${zeile(i, k)}</li>` : '').join('')}</ol>`;
const hinweise = (h = []) => `<ul class="hinweise">${h.map(([i, t, weg]) => `<li class="${weg ? 'weg' : ''}">${opt.spieler[i] ? kopf(i) : ''}<b>${esc(kurz(t, 50) || '…')}</b></li>`).join('')}</ul>`;

const SZENEN = {
  lobby() {
    if (gastgeber()) { Haupt.menue(); return; }
    zeige('buehne', '#ff4f8b', K);
    bild_(`<div class="mitte strahlen"><p class="ansage">Party ${esc(code)}</p><h1 class="wortmarke" data-passt>Du bist dabei!</h1><div class="koepfe gross-koepfe" id="koepfe"></div><p class="tipp" id="wartet"></p></div>`, { klick() {} });
    return () => { $('koepfe').innerHTML = koepfe([...opt.spieler.keys()].filter(i => da.has(i))); $('wartet').textContent = `${nameVon(0)} sucht gleich ein Spiel aus.`; };
  },
  kiste() {
    Ton.rumpel(); ruettel([60, 60, 60, 60, 60]);
    bild_(`<div class="mitte strahlen ruettel"><p class="ansage">Was steckt in der Kiste?</p>${kiste([...da].slice(0, 3).map(i => opt.spieler[i].f))}</div>`);
  },
  regel() {
    const s = SPIELE[z.id], o = SPIELE_ONLINE[z.id];
    frage(`<div class="mitte erklaerung strahlen">${bild(z.id)}<h1 class="wortmarke" data-passt>${o.n || s.n}</h1><p class="blase">${o.regel}</p><ul class="chips">${o.punkte.map(p => `<li>${p}</li>`).join('')}</ul></div><div class="unten">${knopf('ok', 'Bereit!')}</div>`);
  },
  wortwahl() {
    if (z.dran !== ich) return zuschauen(nb(z.dran), 'sucht sich gerade ein Wort aus.', z.dran);
    frage(`${uhr(rest())}<div class="mitte"><p class="ansage">Du bist dran! Welches Wort?</p></div><div class="unten hoch">${z.w.slice(0, 2).map((w, i) => `<button class="gross ${i ? 'weiss' : 'gelb'}" data-w="${i}">${esc(w)}</button>`).join('')}</div>`, { zeit: () => 0 });
  },
  // Kritzeln, Emojis, Verbotene Wörter und Stirnraten: einer zeigt etwas, die anderen raten im Chat
  zeig() {
    const { art, dran } = z, stirn = art === 'stirn', kennt = stirn ? dran !== ich : dran === ich, macht = dran === ich && !stirn, wort = esc(z.w), sz = z.nr;
    let log = '', gemalt = -1, bestaetigt = 0, text = '', emoji = [], fehlt = false;
    const mal = art === 'kritzeln', f = macht && mal ? MAL.flaeche((was, x) => {
      if (was === 'strich') { log += 'S' + x.f + x.d + b36(x.p[0][0]) + b36(x.p[0][1]); f.p = x.p[0]; }
      else if (was === 'punkt') { if (Math.hypot(x[0] - f.p[0], x[1] - f.p[1]) > .008) { log += b36(x[0]) + b36(x[1]); f.p = x; } }
      else log += was === 'leer' ? 'L' : 'U';
    }) : null;
    const eingabe = `<form id="raten"><input id="tipp" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Dein Tipp" placeholder="Was ist das?"><button class="leise">Raten</button></form>`;
    const oben = kennt ? `<p class="geheim"><small>${macht ? { kritzeln: 'Male', pantomime: 'Zeig mit Emojis', verboten: 'Erkläre' }[art] : 'Das Wort'}</small><b data-passt>${wort}</b></p>` : eingabe;
    const mitte = mal ? `<canvas id="blatt" aria-label="${macht ? 'Malfläche' : 'Zeichnung'}"></canvas>${macht ? MAL.werkzeug() : ''}`
      : art === 'verboten' ? (macht ? `<p class="verbot">Verboten: ${z.v.map(v => `<s>${esc(v)}</s>`).join(' ')}</p><textarea id="erklaer" rows="4" maxlength="180" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Deine Erklärung" placeholder="Tippe hier, die anderen lesen live mit"></textarea><p class="tipp" id="mahnung" role="status"></p>` : '<p class="blase rede" id="rede">…</p>')
      : art === 'pantomime' ? `<p class="emojis" id="rede">…</p>${macht ? `<div class="tasten"><button data-w="weg" class="breit">Letztes löschen</button>${EMOJIS.map((e, i) => `<button data-w="e${i}">${e}</button>`).join('')}</div>` : ''}`
      : hinweise(z.hin);
    bild_(`${uhr(rest())}<div class="spielfeld ${art}${macht ? ' macht' : ''}">${oben}${mitte}<ul class="chat" id="chat" aria-live="polite"></ul>${dran === ich && stirn ? leise('auf', 'Ich komm nicht drauf') : ''}</div>`, {
      sek: rest(),
      bereit() {
        if (f) f.bereit();
        else if (mal) MAL.spanne($('blatt'), () => { gemalt = -1; if (live) live(); });
        if ($('raten')) $('raten').onsubmit = e => { e.preventDefault(); const t = kurz($('tipp').value, 40); $('tipp').value = ''; if (t) { Ton.plop(); ratelos(t); } };
        if ($('erklaer')) $('erklaer').oninput = () => {
          const g = WORT.glatt($('erklaer').value), b = [z.w, ...z.v].find(v => g.includes(WORT.glatt(v)));
          if (b && !fehlt) { Ton.hupe(); ruettel(200); }
          fehlt = !!b; $('mahnung').textContent = b ? `Möp! „${b}“ ist verboten. Die anderen sehen das nicht.` : '';
          if (!b) { text = kurz($('erklaer').value, 180); meins.s = text; senden(); if (live) live(); }
        };
      },
      klick(w) {
        if (w === 'auf') { $('brett').querySelector('[data-w=auf]').remove(); return antworte('auf'); }
        if (w[0] === '+') return ratelos(w);
        if (f) return f.klick(w);
        if (w === 'weg') emoji.pop(); else if (w[0] === 'e' && emoji.length < 14) emoji.push(+w.slice(1));
        meins.s = [...emoji]; senden(); if (live) live();
      },
    }).then(w => { if (w === 'zeit') { zeigeText('Zeit um!', 'Gleich kommt die Auflösung.'); } });
    if ($('tipp') && matchMedia('(pointer:fine)').matches) $('tipp').focus();
    // Zeichnung in Stücken schicken: immer ab da, wo der langsamste Zuschauer ist
    if (mal) { const t = setInterval(() => {
      if (gezeigt !== sz || !netz) return clearInterval(t);
      if (macht) {
        const ab = Math.min(log.length, ...z.mit.filter(i => i !== ich && da.has(i)).map(i => { const l = daten(i)?.l; return l?.[0] === sz ? ganz(l[1], 0, 1e6) : 0; }));
        const s = [sz, ab, log.slice(ab, ab + 2000)];
        if (JSON.stringify(s) !== JSON.stringify(meins.s)) { meins.s = s; senden(); }
      } else if (bestaetigt !== log.length) { bestaetigt = log.length; meins.l = [sz, bestaetigt]; senden(); }
    }, macht ? 160 : 350); }
    let chatAlt = '', okAlt = false;
    return () => {
      const s = daten(dran)?.s;
      if (mal && !macht) {
        if (Array.isArray(s) && s[0] === sz && typeof s[2] === 'string' && s[1] <= log.length && log.length < 60000) log += s[2].slice(log.length - s[1]);
        if (gemalt !== log.length && $('blatt')) { gemalt = log.length; MAL.alles($('blatt').getContext('2d'), zeichnung(log)); }
      } else if ($('rede')) {
        const t = art === 'pantomime' ? (Array.isArray(s) ? s : []).slice(0, 14).map(i => EMOJIS[i] || '').join(' ') : typeof s === 'string' ? kurz(s, 180) : '';
        $('rede').textContent = t || '…';
      }
      const chat = $('chat'); if (!chat) return;
      const h = z.chat.slice(-6).reverse().map(([id, i, t, gut]) => { const n = opt.spieler[i] ? nb(i) : '';
        return gut === 2 ? `<li class="gut">${n} hat es!</li>` : `<li>${n} <span>${esc(kurz(t, 40))}</span>${gut === 1 && (kennt || i === ich) ? ' <i>nah dran!</i>' : ''}${kennt && !z.ok.includes(i) ? `<button data-w="+${ganz(id, 0, 1e9)}">Gilt!</button>` : ''}</li>`; }).join('');
      if (h !== chatAlt) { if (z.chat.at(-1)?.[3] === 2) Ton.richtig(); chat.innerHTML = chatAlt = h; }
      if (!okAlt && z.ok.includes(ich) && $('raten')) { okAlt = true; ruettel(120); $('raten').outerHTML = `<p class="geheim gut"><small>Richtig!</small><b data-passt>${wort}</b></p>`; passen(); }
    };
  },
  hinweis() { // Ein Wort als Hinweis schreiben: für Stirnraten und den Spion
    if (z.dran === ich) return zuschauen('Augen zu!', 'Die anderen schreiben dir gerade Hinweise.');
    const spion = z.spion === ich;
    tippe(`${z.spion === undefined ? `<p class="ansage">Hilf ${nb(z.dran)} mit einem Hinweis</p>` : `<p class="ansage">Hinweis ${ganz(z.k, 1, 2)} von 2</p>`}${spion ? karte('Du kennst das Wort nicht', 'Du bist der Spion!', 'klein') : karte('Das Geheimwort', z.w, 'klein')}${z.hin?.length ? hinweise(z.hin) : ''}`, {
      max: 24, platz: 'Dein Hinweis', pruef: t => !spion && WORT.glatt(t).includes(WORT.glatt(z.w)) ? 'Das Wort selbst ist verboten!' : t.split(' ').length > 2 ? 'Höchstens zwei Wörter!' : '',
    });
    if (z.spion !== undefined) $('tippen').insertAdjacentHTML('beforeend', `<p class="tipp">${spion ? 'Tu so, als wüsstest du Bescheid.' : 'Verrate nicht zu viel, sonst errät der Spion das Wort.'}</p>`);
  },
  wahl() { // Auf jemanden tippen
    frage(`${uhr(rest())}<div class="mitte oben-an">${z.art === 'spion' ? `<h1 data-passt>Wer ist der Spion?</h1>` : `<p class="ansage">Frage ${ganz(z.k, 1, 3)} von 3</p><h1 class="blase frage">${esc(z.frage)}</h1>`}<div class="spielerwahl">${z.leute.filter(i => opt.spieler[i] && (z.art !== 'spion' || i !== ich)).map(i => z.art !== 'spion' ? spielerknopf(i) : `<button class="spieler mit-hinweis" data-w="${i}">${kopf(i)}<span><i>${esc(nameVon(i))}</i><b>${esc(kurz(z.hin.find(h => h[0] === i)?.[1], 50))}</b></span></button>`).join('')}</div></div>`, { zeit: () => -1 });
  },
  stimmen() { // Wer hat für wen gestimmt
    Ton.tusch();
    bild_(`<div class="mitte oben-an strahlen"><p class="ansage">${esc(z.titel)}</p>${liste(z.l.map(x => x[0]), (i, k) => `${kopf(i, k ? 'froh' : 'jubel')}<span data-passt>${esc(nameVon(i))}<small>${z.l[k][1].map(j => opt.spieler[j] ? esc(nameVon(j)) : '').join(', ')}</small></span><b class="stand">${z.l[k][1].length}</b>`)}</div>`, { klick() {} });
  },
  artwahl() {
    if (z.dran !== ich) return zuschauen(nb(z.dran), 'entscheidet: Wahrheit oder Pflicht?', z.dran);
    frage(`${uhr(rest())}<div class="mitte strahlen"><p class="ansage">Du bist dran!</p>${kopf(ich, 'froh')}</div><div class="unten hoch">${knopf('wahrheit', 'Wahrheit', 'gelb')}${knopf('pflicht', 'Pflicht', 'rot')}</div>`, { zeit: () => 'wahrheit' });
  },
  aufgabe() {
    const pflicht = z.art === 'pflicht';
    if (z.dran !== ich) { bild_(`<div class="mitte"><p class="ansage">${pflicht ? 'Pflicht' : 'Wahrheit'} für ${nb(z.dran)}</p><h1 class="blase frage" data-passt="hoch">${esc(z.frage)}</h1>${kopf(z.dran, 'froh')}<p class="tipp">${pflicht ? 'Gleich lest ihr, wie es lief.' : 'Gleich lest ihr die Antwort.'}</p></div>`, { klick() {} }); return; }
    tippe(`<p class="ansage">${pflicht ? 'Deine Aufgabe' : 'Deine Frage'}</p><h1 class="blase frage kleiner">${esc(z.frage)}</h1>`, { max: 140, gross: true, platz: pflicht ? 'Mach es und schreib, wie es lief' : 'Deine ehrliche Antwort', nix: 'Ich kneife' });
  },
  daumen() {
    const html = `<p class="tipp">${esc(z.frage)}</p>${karte(`${nb(z.dran)} schreibt`, z.text, z.text.length > 45 ? 'klein lang' : 'klein')}`;
    if (z.dran === ich) { bild_(`<div class="mitte">${html}<p class="tipp">Die anderen stimmen ab. Daumen drücken!</p></div>`, { klick() {} }); return; }
    frage(`${uhr(rest())}<div class="mitte">${html}</div><div class="unten zwei">${knopf('ja', 'Zählt!', 'gruen')}${knopf('nein', 'Zählt nicht', 'rot')}</div>`, { zeit: () => 'ja' });
  },
  loesung() {
    if (z.gut) { Ton.tusch(); ruettel(120); } else Ton.weiter();
    const plus = z.plus?.length ? `<div class="koepfe">${z.plus.filter(([i]) => opt.spieler[i]).map(([i, p]) => `<span>${kopf(i, 'jubel')}<small>${esc(nameVon(i))}</small><em>+${ganz(p, 0, 99)}</em></span>`).join('')}</div>` : '';
    bild_(`<div class="mitte strahlen"><p class="ansage">${esc(z.ueber)}</p>${z.wer !== undefined && opt.spieler[z.wer] ? `<h1 class="wortmarke" data-passt>${esc(nameVon(z.wer))}</h1>${kopf(z.wer, z.gut ? 'jubel' : 'doof')}` : ''}${z.w ? karte(esc(z.wo || 'Das Wort war'), z.w, z.wer !== undefined ? 'klein' : '') : ''}${plus || (z.unter ? '' : '<p class="tipp">Keine Punkte in dieser Runde.</p>')}${z.unter ? `<p class="tipp">${esc(z.unter)}</p>` : ''}</div>`, { klick() {} });
  },
  geheim() {
    const s = z.spion === ich;
    frage(`${uhr(rest())}<div class="mitte">${s ? karte('Pssst, Geheimsache', 'Du bist der Spion!') : karte('Das Geheimwort', z.w)}<p class="tipp">${s ? 'Tu so, als wüsstest du das Wort, und finde es heraus.' : 'Einer kennt dieses Wort nicht. Finde ihn!'}</p></div><div class="unten">${knopf('ok', 'Gemerkt!')}</div>`);
  },
  spionrat() {
    if (z.dran !== ich) return zuschauen('Erwischt!', `${esc(nameVon(z.dran))} hat noch eine Chance und rät das Wort.`, z.dran);
    tippe(`<p class="ansage">Erwischt! Letzte Chance: Wie heißt das Wort?</p>${hinweise(z.hin)}`, { platz: 'Dein Tipp' });
  },
  blitz() { // Gemessen wird auf dem eigenen Handy, die Leitung spielt keine Rolle
    let phase = 'warten', signal = 0;
    const fertig = ms => { phase = 'aus'; antworte(ms); };
    bild_(`<div class="duell allein"><div class="haelfte wartet" role="button" tabindex="0" aria-label="Tippfläche"><p class="klein">Durchgang ${ganz(z.k, 1, 3)} von 3</p>${kopf(ich)}<p class="ruf" data-passt>Warte …</p><p class="klein" id="unterruf">Erst bei „Jetzt!“ tippen</p></div></div>`, {
      klick() {},
      bereit() {
        const h = $('brett').querySelector('.haelfte'), sag = (r, k, c) => { h.className = 'haelfte ' + c; h.querySelector('.ruf').textContent = r; $('unterruf').textContent = k; passen(); };
        for (const [t, w] of z.fallen) { nach(t, () => { if (phase === 'warten') { Ton.plop(); sag(kurz(w, 20), 'Erst bei „Jetzt!“ tippen', 'wartet falle'); } }); nach(t + .8, () => { if (phase === 'warten') sag('Warte …', 'Erst bei „Jetzt!“ tippen', 'wartet'); }); }
        nach(z.t, () => { if (phase !== 'warten') return; phase = 'jetzt'; sag('Jetzt!', 'Tipp, tipp, tipp!', 'jetzt'); Ton.los(); requestAnimationFrame(() => { signal = performance.now(); }); signal = performance.now(); });
        const tipp = () => {
          if (phase === 'warten') { Ton.hupe(); ruettel(250); sag('Zu früh!', 'Das war noch nicht das Signal', 'pech'); fertig(-1); }
          else if (phase === 'jetzt') { const ms = Math.max(1, Math.round(performance.now() - signal)); Ton.richtig(); ruettel(60); sag(sekunden(ms), 'Mal sehen, wie schnell die anderen waren', 'sieg'); fertig(ms); }
        };
        h.onpointerdown = e => { e.preventDefault(); tipp(); };
        h.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tipp(); } };
      },
    });
  },
  rangliste() {
    Ton.richtig();
    bild_(`<div class="mitte oben-an"><h1 class="wortmarke" data-passt>${esc(z.titel)}</h1>${liste(z.l.map(x => x[0]), (i, k) => `${kopf(i, z.l[k][2] ? 'jubel' : 'froh')}<span data-passt>${esc(nameVon(i))}<small>${esc(z.l[k][1])}</small></span>${z.l[k][2] ? `<em>+${ganz(z.l[k][2], 0, 99)}</em>` : ''}`)}</div>`, { klick() {} });
  },
  kategorie() { tippe(`<p class="ansage">Kategorie ${ganz(z.k, 1, 9)} von ${WORT.RUNDEN}</p><h1 class="wortmarke" data-passt>${esc(z.w)}</h1>`, { los: 'Abtauchen!', nix: 'Mir fällt nichts ein' }); },
  gilt() {
    if (z.wer.includes(ich)) { bild_(`<div class="mitte"><p class="ansage">${esc(z.kat)}</p>${karte('Dein Wort', z.w)}<p class="tipp">Das steht nicht in der Kiste. Die anderen stimmen gerade ab.</p></div>`, { klick() {} }); return; }
    frage(`${uhr(rest())}<div class="mitte"><p class="ansage">${esc(z.kat)}</p>${karte(`${z.wer.filter(i => opt.spieler[i]).map(nb).join(' und ')} schreibt`, z.w, 'klein')}</div><div class="unten urteil">${knopf(900, 'Stimmt, sehr selten!', 'gruen')}${knopf(500, 'Stimmt, kennt man', 'gelb')}${knopf(150, 'Stimmt, sagt jeder')}${knopf(0, 'Falsch', 'rot')}</div>`, { zeit: () => 500 });
  },
  abtauchen() {
    const e = z.e[ich]; if (!e) return zuschauen('Abgetaucht!', 'Gleich kommt der Stand.');
    SPIELE.tauchen.tauchgang(ich, { m: ganz(e[0], 0, 1000), name: kurz(e[1], 40), grund: kurz(e[2], 40) }, ganz(e[3], 0, 9999), kurz(e[4], 40)).catch(() => {});
  },
  tiefen() {
    const runde = opt.spieler.map((_, i) => z.e[i] ? { m: ganz(z.e[i][0], 0, 1000), name: kurz(z.e[i][4], 40) } : null), tiefe = opt.spieler.map((_, i) => z.e[i] ? ganz(z.e[i][0], 0, 1000) + ganz(z.e[i][3], 0, 9999) : 0);
    frage(`${SPIELE.tauchen.tabelle(ganz(z.k, 1, 9), runde, tiefe, z.tief.map(t => kurz(t, 40)))}<div class="unten">${knopf('ok', 'Weiter')}</div>`);
  },
  salat() {
    const solo = { finger: Math.min(3, Math.max(1, navigator.maxTouchPoints || 1)), zuege: 0 }, sz = z.nr;
    SPIELE.finger.salat([ich], solo).then(n => { live = vorbei(); $('wartet').previousElementSibling.previousElementSibling.textContent = `${n} geschafft!`; antworte(n); live?.(); }, () => {});
    setTimeout(() => { if (gezeigt === sz) { antworte(solo.zuege); zeigeText('Zeit um!', `${solo.zuege} geschafft, stark!`); } }, (rest() - 1) * 1000);
  },
  stand() {
    const l = [...opt.spieler.keys()].sort((a, b) => opt.spieler[b].p - opt.spieler[a].p), plus = z.plus;
    bild_(`<div class="mitte oben-an"><p class="ansage">${esc(SPIELE[z.id]?.n || '')}</p><h1 class="wortmarke" data-passt>${plus.some(Boolean) ? 'Punktestand' : 'Keine neuen Punkte'}</h1>${liste(l, i => `<b class="rang">${1 + opt.spieler.filter(s => s.p > opt.spieler[i].p).length}</b>${kopf(i, plus[i] ? 'jubel' : 'froh')}<span data-passt>${esc(nameVon(i))}</span>${plus[i] ? `<em>+${ganz(plus[i], 0, 99)}</em>` : ''}<b class="stand">${opt.spieler[i].p}</b>`)}</div>
      <div class="unten">${gastgeber() ? knopf('weiter', !z.runde ? 'Nochmal' : z.ende ? 'Zur Siegerehrung' : 'Nächste Runde') + leise('menue', z.runde ? 'Zum Menü' : 'Anderes Spiel') : `<p class="tipp">${esc(nameVon(0))} startet gleich weiter.</p>`}</div>`, { klick(w) { if (gastgeber()) antworte(w); } });
  },
  ehrung() { Haupt.ehrung(); },
};
const sekunden = ms => (ms / 1000).toFixed(2).replace('.', ',') + ' s';

/* ---------- Die zehn Spiele, geführt vom Gastgeber ---------- */
const hier = mit => mit.filter(i => da.has(i));
function waehle(mit, n) { // wer am seltensten dran war
  const l = mische(hier(mit)).sort((a, b) => (opt.spieler[a].z || 0) - (opt.spieler[b].z || 0)).slice(0, n);
  for (const i of l) opt.spieler[i].z = (opt.spieler[i].z || 0) + 1;
  return l;
}
const paare = p => p.map((x, i) => [i, x]).filter(x => x[1]);
// Einer zeigt, die anderen raten. Wer schneller rät, bekommt mehr.
async function zeigrunde(art, mit, plus) {
  for (const dran of waehle(mit, 3)) {
    if (!da.has(dran) || hier(mit).length < 2) continue;
    const w = [zieh(art), zieh(art)], a = await szene('wortwahl', { id: art, mit, dran, w: w.map(x => x.w ?? x) }, { sek: 12, von: [dran] });
    const k = +a.get(dran) === 1 ? 1 : 0, wort = w[k].w ?? w[k], ok = [], chat = [], p = opt.spieler.map(() => 0);
    zurueck(art, w[1 - k]);
    await szene('zeig', { id: art, mit, dran, art, w: wort, v: w[k].v, chat, ok }, { sek: opt.zeit, rat(i, t) { raten(i, t, i === dran, j => { ok.push(j); p[j] = Math.max(1, 4 - ok.length); }, mit.filter(x => x !== dran), wort); } });
    if (ok.length) p[dran] = 2 + (hier(mit).every(i => i === dran || ok.includes(i)) ? 1 : 0);
    p.forEach((x, i) => { plus[i] += x; });
    await szene('loesung', { id: art, mit, ueber: ok.length ? 'Erraten!' : 'Das war knifflig', w: wort, plus: paare(p), gut: ok.length > 0 }, { sek: 5 });
  }
}
// Ein Rateversuch, oder "+12": wer das Wort kennt, lässt Versuch 12 gelten
function raten(i, t, kennt, treffer, ratende, wort, nachname) {
  const { chat, ok } = z;
  const richtig = (j, eintrag) => { treffer(j); if (eintrag) eintrag[3] = 2, eintrag[2] = ''; else chat.push([chat.length + 1, j, '', 2]); };
  if (kennt) {
    const e = t[0] === '+' && chat.find(c => c[0] === +t.slice(1));
    if (!e || ok.includes(e[1])) return;
    chat.splice(chat.indexOf(e), 1); richtig(e[1]);
  } else {
    if (!ratende.includes(i) || ok.includes(i)) return;
    const g = WORT.rate(t, wort, nachname);
    if (g === 2) richtig(i); else chat.push([(chat.at(-1)?.[0] || 0) + 1, i, t, g]);
  }
  if (chat.length > 8) chat.splice(0, chat.length - 8);
  aendere({ chat, ok });
  if (hier(ratende).every(j => ok.includes(j))) weiter();
}

const SPIELE_ONLINE = {
  kritzeln: {
    regel: 'Reihum malt einer sein geheimes Wort, alle anderen sehen live zu. Tippt eure Tipps ein, wer schneller ist, bekommt mehr Punkte. Buchstaben und Zahlen malen ist verboten!',
    punkte: ['Raten: 3, 2, dann 1 Punkt', 'Malen: bis zu 3'], los: (mit, plus) => zeigrunde('kritzeln', mit, plus),
  },
  pantomime: {
    n: 'Emoji-Pantomime', regel: 'Reihum zeigt einer einen Begriff, aber nur mit Emojis. Alle anderen tippen, was gemeint ist. Wer schneller ist, bekommt mehr Punkte.',
    punkte: ['Raten: 3, 2, dann 1 Punkt', 'Zeigen: bis zu 3'], los: (mit, plus) => zeigrunde('pantomime', mit, plus),
  },
  verboten: {
    regel: 'Reihum erklärt einer schriftlich einen Begriff, alle lesen live mit. Fünf Wörter sind verboten, die Kiste hupt dazwischen. Wer schneller rät, bekommt mehr Punkte.',
    punkte: ['Raten: 3, 2, dann 1 Punkt', 'Erklären: bis zu 3'], los: (mit, plus) => zeigrunde('verboten', mit, plus),
  },
  stirn: {
    regel: 'Alle außer einem sehen das Wort und schreiben je einen kurzen Hinweis. Doppelte Hinweise verschwinden, also denkt um die Ecke. Dann muss der Eine das Wort erraten.',
    punkte: ['3 Punkte fürs Erraten', '1 je gültigem Hinweis'],
    async los(mit, plus) {
      for (const dran of waehle(mit, 3)) {
        const andere = hier(mit).filter(i => i !== dran); if (!da.has(dran) || !andere.length) continue;
        const w = zieh('stirn'), a = await szene('hinweis', { id: 'stirn', mit, dran, w }, { sek: 35, von: andere });
        const h = [...a].map(([i, t]) => [i, kurz(t, 24)]).filter(x => x[1] && !WORT.glatt(x[1]).includes(WORT.glatt(w)));
        const hin = h.map(([i, t]) => [i, t, h.some(([j, u]) => j !== i && WORT.rate(u, t) === 2) ? 1 : 0]);
        const p = opt.spieler.map(() => 0), ok = [];
        await szene('zeig', { id: 'stirn', mit, dran, art: 'stirn', w, hin: hin.map(x => x[2] ? [x[0], 'doppelt', 1] : x), chat: [], ok }, { sek: 45, von: [dran], rat(i, t) { raten(i, t, i !== dran, j => { ok.push(j); }, [dran], w, true); } });
        if (ok.length) { p[dran] = 3; for (const [i, , weg] of hin) if (!weg) p[i] = 1; }
        p.forEach((x, i) => { plus[i] += x; });
        await szene('loesung', { id: 'stirn', mit, ueber: ok.length ? 'Erraten!' : 'Leider nicht erraten', w, plus: paare(p), gut: ok.length > 0 }, { sek: 5 });
      }
    },
  },
  spion: {
    regel: 'Alle sehen dasselbe Wort, nur der Spion nicht. Jeder schreibt zweimal einen kurzen Hinweis dazu, ohne zu viel zu verraten. Danach stimmt ihr ab, wer der Spion ist.',
    punkte: ['Spion erwischt: 2 Punkte für alle', 'Spion entwischt: 3 für ihn'],
    async los(mit, plus) {
      const spion = zufall(hier(mit)), w = zieh('spion'), basis = { id: 'spion', mit }; let hin = [];
      await szene('geheim', { ...basis, w, spion }, { sek: 20, von: mit });
      for (const k of [1, 2]) {
        const a = await szene('hinweis', { ...basis, w, spion, k, hin }, { sek: 40, von: mit });
        hin = mit.map(i => [i, [hin.find(x => x[0] === i)?.[1], kurz(a.get(i), 24) || '…'].filter(Boolean).join(', ').slice(0, 50)]);
      }
      const a = await szene('wahl', { ...basis, art: 'spion', hin, leute: mit }, { sek: 45, von: mit });
      const { l, oben } = auszaehlen(a, mit);
      await szene('stimmen', { ...basis, titel: 'So habt ihr abgestimmt', l }, { sek: 6 });
      if (oben.length !== 1 || oben[0] !== spion) {
        plus[spion] = 3;
        return szene('loesung', { ...basis, ueber: 'Entwischt! Der Spion war', wer: spion, w, gut: true, plus: [[spion, 3]] }, { sek: 7 });
      }
      for (const i of mit) plus[i] = i === spion ? 0 : 2;
      const r = await szene('spionrat', { ...basis, dran: spion, hin }, { sek: 25, von: [spion] }), t = kurz(r.get(spion), 40), gut = WORT.rate(t, w) === 2;
      if (gut) plus[spion] = 2;
      await szene('loesung', { ...basis, ueber: 'Erwischt! Der Spion war', wer: spion, w, unter: gut ? 'Er hat das Wort trotzdem erraten und bekommt auch 2 Punkte.' : t ? `Sein Tipp war „${t}“. Daneben!` : 'Er hatte keine Ahnung.', plus: paare(plus) }, { sek: 7 });
    },
  },
  eher: {
    regel: 'Eine Frage erscheint, und jeder tippt heimlich auf die Person, die am besten passt. Auch du selbst stehst zur Wahl. Wer die meisten Stimmen bekommt, kriegt einen Punkt.',
    punkte: ['3 Fragen, je 1 Punkt'],
    async los(mit, plus) {
      for (let k = 1; k <= 3; k++) {
        let f = zieh('eher'); f = /\?$/.test(f) ? f : `Wer würde eher ${f.replace(/^wer würde eher\s+/i, '')}?`;
        const a = await szene('wahl', { id: 'eher', mit, art: 'eher', k, frage: f, leute: hier(mit) }, { sek: 30, von: mit }), { l, oben } = auszaehlen(a, mit);
        const einig = mit.length > 2 || (l.length === 1 && l[0][1].length === 2);
        if (einig) for (const i of oben) plus[i]++;
        await szene('stimmen', { id: 'eher', mit, titel: einig ? f : 'Ihr seid euch nicht einig!', l }, { sek: 6 });
      }
    },
  },
  wahrheit: {
    regel: 'Bis zu drei von euch sind nacheinander dran. Wähle: eine Frage ehrlich beantworten oder eine Quatschaufgabe machen und erzählen, wie es lief. Die anderen stimmen ab, ob es zählt.',
    punkte: ['2 Punkte, wenn es zählt'],
    async los(mit, plus) {
      for (const dran of waehle(mit, 3)) {
        if (!da.has(dran)) continue;
        const basis = { id: 'wahrheit', mit, dran }, art = (await szene('artwahl', basis, { sek: 15, von: [dran] })).get(dran) === 'pflicht' ? 'pflicht' : 'wahrheit', f = zieh(art);
        const text = kurz((await szene('aufgabe', { ...basis, art, frage: f }, { sek: 90, von: [dran] })).get(dran), 140);
        if (!text) { await szene('loesung', { ...basis, ueber: 'Gekniffen!', wer: dran, unter: 'Keine Punkte.' }, { sek: 4 }); continue; }
        const a = await szene('daumen', { ...basis, frage: f, text }, { sek: 25, von: mit.filter(i => i !== dran) }), ja = [...a.values()].filter(x => x === 'ja').length, gut = ja * 2 >= a.size;
        if (gut) plus[dran] += 2;
        await szene('loesung', { ...basis, ueber: gut ? 'Zählt!' : 'Zählt nicht!', wer: dran, gut, unter: `${ja} von ${a.size} sagen ja.${gut ? ' 2 Punkte!' : ''}` }, { sek: 4.5 });
      }
    },
  },
  duell: {
    regel: 'Alle spielen gleichzeitig, jeder auf seinem Handy. Tippe sofort, wenn „Jetzt!“ kommt, aber fall nicht auf Quatsch wie „Jacke!“ herein. Gemessen wird bei dir, langsames Internet zählt also nicht.',
    punkte: ['3 Durchgänge', '2 Punkte für den Schnellsten'],
    async los(mit, plus) {
      for (let k = 1; k <= 3; k++) {
        const fallen = []; let t = 1.8 + Math.random() * 2;
        for (let i = Math.floor(Math.random() * 3); i > 0; i--) { fallen.push([+t.toFixed(2), zufall(FALLEN)]); t += 1.8 + Math.random() * 1.8; }
        const a = await szene('blitz', { id: 'duell', mit, k, t: +t.toFixed(2), fallen }, { sek: Math.ceil(t) + 3, von: mit });
        const zeit = i => { const x = +a.get(i); return x > 0 ? x : x === -1 ? 1e6 : 1e7; }, l = hier(mit).sort((x, y) => zeit(x) - zeit(y)), best = zeit(l[0]);
        for (const i of l) if (best < 1e6 && zeit(i) === best) plus[i] += 2;
        await szene('rangliste', { id: 'duell', mit, titel: best < 1e6 ? 'Blitzschnell!' : 'Alle reingefallen!', l: l.map(i => [i, zeit(i) < 1e6 ? sekunden(zeit(i)) : zeit(i) === 1e6 ? 'zu früh getippt' : 'eingeschlafen', zeit(i) === best && best < 1e6 ? 2 : 0]) }, { sek: 5 });
      }
    },
  },
  tauchen: {
    regel: `Zu jeder der ${WORT.RUNDEN} Kategorien tippen alle gleichzeitig ein Wort, zum Beispiel einen Fußballspieler. Je seltener dein Wort, desto tiefer taucht deine Figur. Falsche Antworten bleiben an der Oberfläche.`,
    punkte: ['1 Punkt je 1.000 Meter'],
    async los(mit, plus) {
      const tiefe = opt.spieler.map(() => 0), dran = new Set();
      for (let k = 1; k <= WORT.RUNDEN; k++) {
        let kat = zieh('tauchen', x => dran.has(x.basis)); if (typeof kat === 'string') kat = { w: kat, basis: kat };
        dran.add(kat.basis);
        const a = await szene('kategorie', { id: 'tauchen', mit, k, w: kat.w }, { sek: WORT.SEKUNDEN, von: mit });
        const e = mit.map(i => { const text = kurz(a.get(i), 40); return { i, text, ...WORT.werte(kat, text) }; });
        for (const x of e) {
          if (x.m !== null) continue;
          const g = WORT.glatt(x.text), gleich = e.filter(y => y.m === null && WORT.glatt(y.text) === g), von = hier(mit).filter(i => !gleich.some(y => y.i === i));
          const u = von.length ? [...(await szene('gilt', { id: 'tauchen', mit, kat: kat.w, w: x.text, wer: gleich.map(y => y.i) }, { sek: 15, von })).values()].map(v => [0, 150, 500, 900].includes(+v) ? +v : 500).sort((p, q) => p - q) : [];
          const m = u.length ? u[Math.floor(u.length / 2)] : 500;
          for (const y of gleich) y.m = m;
        }
        const daten = {}; for (const x of e) daten[x.i] = [x.m, x.name, x.grund || '', tiefe[x.i], x.text];
        await szene('abtauchen', { id: 'tauchen', mit, e: daten }, { sek: 3.4 + Math.max(...e.map(x => x.m)) / 900 });
        for (const x of e) tiefe[x.i] += x.m;
        await szene('tiefen', { id: 'tauchen', mit, k, e: daten, tief: SPIELE.tauchen.tipps(kat, e) }, { sek: 12, von: mit });
      }
      for (const i of mit) plus[i] = Math.floor(tiefe[i] / WORT.GRUND);
    },
  },
  finger: {
    regel: 'Leg drei Finger auf die Figuren auf deinem Handy und lass sie liegen. Der wackelnde Finger muss immer schnell auf die genannte Farbe. Wer loslässt oder trödelt, ist raus, und wer am längsten durchhält, gewinnt.',
    punkte: ['3 Punkte für den Sieg', '1 für Platz zwei'],
    async los(mit, plus) {
      const a = await szene('salat', { id: 'finger', mit }, { sek: 60, von: mit }), zahl = i => ganz(a.get(i), 0, 200), l = hier(mit).sort((x, y) => zahl(y) - zahl(x));
      const werte = [...new Set(l.map(zahl))], p = i => zahl(i) && zahl(i) === werte[0] ? 3 : zahl(i) && zahl(i) === werte[1] && mit.length > 2 ? 1 : 0;
      for (const i of l) plus[i] = p(i);
      await szene('rangliste', { id: 'finger', mit, titel: 'Entknotet!', l: l.map(i => [i, zahl(i) === 1 ? '1 Zug geschafft' : zahl(i) + ' Züge geschafft', p(i)]) }, { sek: 6 });
    },
  },
};
function auszaehlen(a, mit) {
  const fuer = new Map();
  for (const [i, w] of a) if (mit.includes(+w)) fuer.set(+w, [...(fuer.get(+w) || []), i]);
  const l = [...fuer].sort((x, y) => y[1].length - x[1].length);
  return { l, oben: l.filter(x => x[1].length === l[0][1].length).map(x => x[0]) };
}

async function runde(id, mix) {
  if (!gastgeber() || hier([...da]).length < (SPIELE[id].ab || 2)) return;
  const kennung = () => mix && opt.mix ? { runde: [opt.mix.nr, opt.mix.von] } : {}, mit = [...da].sort((a, b) => a - b), plus = opt.spieler.map(() => 0);
  try {
    if (mix) await szene('kiste', { mit, ...kennung() }, { sek: 1.8 });
    await szene('regel', { id, mit, ...kennung() }, { sek: 40, von: mit });
    await SPIELE_ONLINE[id].los(mit, plus);
    plus.forEach((p, i) => { opt.spieler[i].p += p; });
    if (mix) { opt.mix.nr++; opt.mix.id = null; }
    optSichern();
    const ende = mix && opt.mix.nr > opt.mix.von;
    const w = (await szene('stand', { id, plus: opt.spieler.map((_, i) => plus[i] || 0), ...(mix ? { runde: [opt.mix.nr - 1, opt.mix.von], ende } : {}) }, { von: [ich] })).get(ich);
    if (w === 'menue') lobby(); else if (!mix) runde(id); else if (ende) ehrung(); else Haupt.mixrunde();
  } catch (e) {
    if (e !== ABBRUCH) console.error(e);
    if (netz) lobby();
  }
}
function lobby() { if (gastgeber() && z?.typ !== 'lobby') szene('lobby').catch(() => {}); }
function ehrung() { szene('ehrung').catch(() => {}); }

/* ---------- Party eröffnen, beitreten, verlassen ---------- */
async function oeffne(alsHost, wunsch) {
  const alt = laden('party', null);
  code = wunsch || Array.from(crypto.getRandomValues(new Uint32Array(LAENGE)), x => ZEICHEN[x % ZEICHEN.length]).join('');
  rolle = alsHost ? 'host' : 'gast';
  const n = await Netz.oeffne(code, rolle, empfang);
  daheim = { spieler: opt.spieler, mix: opt.mix };
  netz = n; z = null; gezeigt = 0; meins = {}; hostWeg = 0; ratStand.clear();
  if (alsHost) {
    const weiter = alt?.code === code && Array.isArray(alt.spieler);
    opt.spieler = weiter ? alt.spieler : [{ i: pid, n: opt.ich.n, f: opt.ich.f, p: 0, z: 0 }];
    opt.mix = weiter ? alt.mix : null;
    ich = 0; opt.spieler[0].i = pid; da = new Set([0]);
    lobby(); optSichern();
  } else { opt.spieler = []; opt.mix = null; ich = -1; da = new Set(); senden(); }
  takt = setInterval(() => {
    if (gastgeber()) return empfang();
    if (netz.alle().some(p => p.h === 1)) return;
    hostWeg++;
    if (!z) { if (hostWeg > 13) raus('Unter diesem Code läuft gerade keine Party. Stimmt der Code?'); return; }
    if (hostWeg > 2) $('funkloch').hidden = false;
    if (hostWeg > 90) raus('Der Gastgeber ist nicht mehr da.');
  }, 1000);
}
function raus(grund = '') {
  if (!netz) return;
  const n = netz; netz = null; clearInterval(takt); n.zu();
  optSichern();
  warte?.nein(ABBRUCH); warte = null; aktiv?.abbruch(ABBRUCH);
  Object.assign(opt, daheim); daheim = null; z = null; live = null; rolle = ''; $('funkloch').hidden = true;
  optSichern(); Haupt.onlineSeite(grund);
}

return {
  get an() { return !!netz; }, get host() { return !!netz && gastgeber(); }, get code() { return code; },
  LAENGE, sauber: t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LAENGE), koepfe,
  anwesend: () => [...da], runde, lobby, ehrung, raus,
  eroeffne: wunsch => oeffne(true, wunsch), beitreten: c => oeffne(false, c),
  abbrechen() { const w = warte; warte = null; w?.nein(ABBRUCH); },
  merken() { if (netz && gastgeber()) sichern('party', { code, spieler: opt.spieler, mix: opt.mix, t: Date.now() }); },
};
})();
