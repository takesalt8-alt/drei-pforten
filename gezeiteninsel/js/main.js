// Start, Hauptschleife und Übergänge zwischen Menü und Spiel.
import { G, update, setRun, neuerLauf, startTag, naechsterTag, dauer, pegel, punkte, TX, TY, ladung } from './spiel.js';
import { N, stepWater, floodAll } from './wasser.js';
import { W, TAGE, TURMBAU, peakOf, FOGDAYS } from './daten.js';
import { makeSprites } from './figuren.js';
import * as B from './bild.js';
import * as M from './menue.js';
import * as E from './eingabe.js';
import { save, sichern } from './speicher.js';
import { ton, klang, still, wecken } from './ton.js';
import { $, smooth, clamp } from './util.js';

let mode = 'menu', halt = false, vorher = 0, ma = 0; const spielt = () => mode === 'spiel' && !halt;
const kopie = o => JSON.parse(JSON.stringify(o));

// ---------- Hintergrund im Hauptmenü ----------
function kulisse() {
  mode = 'menu'; halt = false; document.body.classList.remove('spiel'); const r = neuerLauf(1); r.seed = 20; r.turm = 5; r.leute = ['fischerin', 'zimmermann', 'funkerin']; const a = (t, x, y, s) => r.bauten.push({ t, x, y, hp: 100, k: {}, s });
  for (let x = 32; x <= 36; x++) a('damm', x, 34); a('damm', 32, 33); a('damm', 32, 32); a('damm', 36, 35); a('laterne', 34, 32); a('laterne', 44, 32); a('laterne', 45, 27); a('lager', 43, 29); a('garten', 34, 31); a('garten', 35, 31); a('garten', 35, 32); a('werk', 36, 29); for (let x = 46; x < 58; x++) a('steg', x, 31);
  setRun(r); G.pl = null; G.items = []; G.krabben = []; G.phase = 'flut'; G.t = 30; G.nebel = 0; G.sturm = 0; G.night = .85; G.fade = 0; G.speed = 1; G.act = null; G.L = 9; floodAll(G, G.L); G.leise = true;
}
function kulisseSchritt(dt) { G.time += dt; G.L = 8.5 + Math.sin(G.time * .25) * 4; ma += dt; while (ma > .1) { ma -= .1; stepWater(G, G.L); } for (let i = 0; i < N; i++) G.wa[i] += (G.wet[i] - G.wa[i]) * Math.min(1, dt * 5); G.t = 30; for (const n of G.npc) { n.f = 0; n.arb = n.id === 'fischerin'; } }

// ---------- Übergänge ----------
function spielStart(run, abend) { setRun(run); mode = 'spiel'; G.leise = false; document.body.classList.add('spiel'); M.zu(); M.neuZeichnen(); $('#toasts').innerHTML = ''; schliesseBau(); if (abend) { G.phase = 'abend'; G.t = 0; G.L = 5; G.pl = null; G.fade = 0; G.items = []; G.krabben = []; floodAll(G, 5); G.night = .4; B.cam.x = TX; B.cam.y = TY; halt = true; M.abend(abend); return; } startTag(); B.cam.x = G.pl.x; B.cam.y = G.pl.y; halt = false; }
function halte(an) { halt = an; if (an) E.loslassen(); }
function schliesseBau() { G.bau = null; G.ziel = null; document.body.classList.remove('baut'); }
Object.assign(M.tun, {
  weiter: () => { if (!save.lauf) return; const l = kopie(save.lauf), b = l.abend; delete l.abend; spielStart(l, b); }, neu: (s, endlos) => { save.stufe = s; spielStart(neuerLauf(s, endlos)); }, los: () => { M.zu(); halte(false); }, menue: () => { kulisse(); M.haupt(); },
  naechster: id => { M.zu(); schliesseBau(); naechsterTag(id); halte(false); }, endlosWeiter: () => { G.run.endlos = true; G.on.abend({ essen: [], verlust: G.heute.verlust, funde: G.heute.funde, hunger: G.run.hunger }); }
});
const bestwert = () => { const id = ['ruhig', 'normal', 'rau'][G.run.stufe], p = punkte(G.run); if (G.run.endlos || G.run.tag > TAGE) { const t = G.run.tag - 1; if (t > save.endlos) { save.endlos = t; return true; } return false; } if (p > (save.best[id] || 0)) { save.best[id] = p; return true; } return false; };
Object.assign(G.on, {
  toast: M.toast, save: () => { save.lauf = kopie(G.run); sichern(); }, donner: () => ton('donner'), krabbe: () => { if (!G.run.kr) { G.run.kr = true; M.toast(E.touch() ? 'Krabbe! Der Lampenknopf verjagt sie.' : 'Krabbe! Mit F verjagst du sie.', true); } },
  tag: () => { const t = G.run.tag, s = t === TAGE && !G.run.endlos; M.banner(s ? 'Tag 10: Sturmflut' : `Tag ${t}`, s ? (G.run.turm >= 5 ? 'Halte den Ring um den Turm dicht.' : 'Die Lampe muss heute noch brennen.') : FOGDAYS(t) && G.run.turm < 5 ? 'Nebel. Die Pfeile am Rand zeigen den Weg.' : t === 1 ? 'Das Meer zieht sich zurück.' : 'Ebbe. Das Meer geht noch ein Stück weiter raus.'); },
  warn: () => { M.banner('Das Wasser kommt', 'Zurück auf die Insel.'); if (navigator.vibrate) try { navigator.vibrate([80, 60, 80]); } catch (e) { /* egal */ } }, flut: () => { if (G.run.tag === TAGE) M.banner('Sturmflut', 'Lecks stopfen, Turm trocken halten.'); },
  leck: () => { M.toast(G.run.leute.includes('zimmermann') ? 'Ein Damm leckt.' : 'Ein Damm leckt. Hin und Knopf halten.', true); M.neuZeichnen(); },
  turm: n => { const s = TURMBAU[n - 1]; M.banner(n === 5 ? 'Das Leuchtfeuer brennt' : s.name + ' fertig', s.vorteil); }, fund: id => { setTimeout(() => { if (mode === 'spiel' && !M.offen) { halte(true); M.fund(id); } }, 450); },
  abend: b => { halte(true); schliesseBau(); save.lauf = { ...kopie(G.run), abend: b }; sichern(); M.abend(b); }, sieg: () => { halte(true); schliesseBau(); save.frei = true; save.siege++; const n = bestwert(); save.lauf = null; sichern(); ton('fanfare'); M.sieg(n); }, ende: art => { halte(true); schliesseBau(); const n = bestwert(); sichern(); ton('weg'); M.ende(art, n); }
});

// ---------- Fünf Hinweise am ersten Tag ----------
const TIPPS = [
  [() => E.touch() ? `Leg den ${save.set.links ? 'rechten' : 'linken'} Daumen auf und zieh. So läufst du.` : 'Mit WASD läufst du.', 'held', () => (G.weg || 0) > 70],
  [() => 'Das Meer ist weg, seine Sachen sind noch da. Lauf hinaus und sammle, einfach drüberlaufen.', 'holz', () => ladung() >= 6],
  [() => 'Bring alles zum Leuchtturm. Dort wird es von allein abgelegt.', 'sack', () => G.abgelegt],
  [() => E.touch() ? 'Am Turm hältst du den großen Knopf, um ihn auszubessern. Fehlt etwas, sammle weiter.' : 'Am Turm hältst du E, um ihn auszubessern. Fehlt etwas, sammle weiter.', 'turm', () => G.run.turm > 0],
  [() => `Mit ${E.touch() ? 'dem Hammer' : 'B'} baust du. Bau einen Damm oder Garten. Die rote Linie zeigt, wie weit die Flut kommt.`, 'damm', () => G.gebaut > 0]
]; let tz = -1, tt = 0;
function tipps(dt) { const r = G.run; if (r.tag > 1 || r.tipps >= TIPPS.length) { if (tz !== -1) { tz = -1; M.tipp(null); } return; } const t = TIPPS[r.tipps]; if (tz !== r.tipps) { tz = r.tipps; tt = 0; M.tipp(t[0](), t[1]); } tt += dt; if (tt > 1.2 && t[2]()) { r.tipps++; ton('knopf'); } }

E.setup($('#spiel'), {
  aktiv: spielt, pause: () => { if (mode !== 'spiel') return; if (M.offen === 'pause') { M.zu(); halte(false); } else if (!M.offen) { halte(true); M.pause(); } }, weg: () => { if (spielt() && !G.testlauf) { halte(true); M.pause(); } still(true); },
  bauen: an => { if (!spielt()) return; ton('knopf'); if (an === false || G.bau) schliesseBau(); else { G.bau = { t: null }; G.speed = 1; document.body.classList.add('baut'); M.bauUI(); } }, vor: () => { if (!spielt()) return; ton('knopf'); G.speed = G.speed > 1 ? 1 : 3; }, bauUI: M.bauUI, karte: i => { if (!G.bau) { G.bau = { t: null }; document.body.classList.add('baut'); } M.waehle(M.KARTEN[i]); }
});
for (const n of ['pointerdown', 'focus', 'visibilitychange']) addEventListener(n, () => { if (!document.hidden) { still(false); if (n === 'pointerdown') wecken(); } });

function bild(t) {
  requestAnimationFrame(bild); const dt = Math.min(.05, (t - vorher) / 1000 || 0); vorher = t; if (!G.land) return; G.D = G.run ? dauer() : { ebbe: 1, warn: 1, flut: 1 };
  if (mode === 'menu') { kulisseSchritt(dt); const hoch = innerHeight > innerWidth; B.render(dt, { fest: true, x: TX + (hoch ? 0 : -B.view().vw * .2) + Math.sin(G.time * .1) * 8, y: TY - (hoch ? -22 : 34) }); }
  else { if (!halt) { E.tasten(); for (let i = 0; i < G.speed && !halt; i++) { update(dt); } if (!halt) { tipps(dt); M.hud(); } } B.render(halt ? 0 : dt); }
  klang(mode === 'menu' ? 'ebbe' : G.phase === 'abend' ? 'ebbe' : G.phase, G.L, G.sturm);
}

document.body.classList.toggle('links', save.set.links);
(async () => {
  try { await Promise.race([document.fonts.load('20px "Jersey 15"'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* Ersatzschrift */ }
  makeSprites(); M.bilder(); B.setup($('#spiel')); await new Promise(r => setTimeout(r, 30)); kulisse(); $('#lade').remove(); M.haupt(); requestAnimationFrame(bild);
  try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { /* in abgeschotteten Rahmen nicht erlaubt */ }
})();
