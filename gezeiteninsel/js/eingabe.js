// Finger, Maus und Tastatur steuern denselben Zustand.
import { G, lampe, baue, grund } from './spiel.js';
import { zuWelt } from './bild.js';
import { W, H } from './daten.js';
import { $, clamp } from './util.js';
import { save } from './speicher.js';
import { wecken } from './ton.js';

const keys = {}, KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }; let stick = null, mal = null, cv, tun; const R = 50;
export const touch = () => document.body.classList.contains('touch');
const touchAn = an => document.body.classList.toggle('touch', an);
const heim = () => { const b = $('#stick').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
export function loslassen() { for (const k in keys) keys[k] = false; stick = mal = null; G.inp.mx = G.inp.my = 0; G.inp.use = false; const s = $('#stick'); s.classList.remove('an'); s.style.left = s.style.top = ''; $('#knauf').style.transform = ''; $('#tun').classList.remove('an'); }
const feld = e => { const p = zuWelt(e.clientX, e.clientY); return { x: clamp(p.x >> 4, 0, W - 1), y: clamp(p.y >> 4, 0, H - 1) }; };
function setze(z, erst) { if (!G.bau || !G.bau.t) return; G.ziel = z; if (mal && mal.x === z.x && mal.y === z.y && !erst) return; if (mal) { mal.x = z.x; mal.y = z.y; } if (erst) { baue(G.bau.t, z.x, z.y); } else if ((G.bau.t === 'damm' || G.bau.t === 'steg') && !G.at[z.y * W + z.x]) baue(G.bau.t, z.x, z.y, true); tun.bauUI(); }
export function setup(canvas, aktionen) {
  cv = canvas; tun = aktionen; touchAn(matchMedia('(pointer: coarse)').matches);
  cv.addEventListener('pointerdown', e => {
    wecken(); touchAn(e.pointerType !== 'mouse'); if (!tun.aktiv()) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    if (e.pointerType !== 'mouse' && !stick) {
      const s = $('#stick'); if (G.bau) { const h = heim(); if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 72) { stick = { id: e.pointerId, x: h.x, y: h.y }; s.classList.add('an'); zieh(e); return; } }
      else if (save.set.links ? e.clientX > innerWidth * .45 : e.clientX < innerWidth * .55) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('an'); return; }
    }
    if (G.bau && e.button !== 2) { mal = { id: e.pointerId }; setze(feld(e), true); } else if (G.bau) tun.bauen(false);
  });
  const zieh = e => { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } $('#knauf').style.transform = `translate(${dx}px,${dy}px)`; const k = d < 9 ? 0 : Math.max(.45, Math.min(1, d / (R * .72))) / (d || 1); G.inp.mx = (e.clientX - stick.x) * k; G.inp.my = (e.clientY - stick.y) * k; };
  cv.addEventListener('pointermove', e => { if (stick && e.pointerId === stick.id) zieh(e); else if (mal && e.pointerId === mal.id) setze(feld(e)); else if (G.bau && e.pointerType === 'mouse') G.ziel = feld(e); });
  const ende = e => { if (stick && e.pointerId === stick.id) { stick = null; G.inp.mx = G.inp.my = 0; const s = $('#stick'); s.classList.remove('an'); s.style.left = s.style.top = ''; $('#knauf').style.transform = ''; } if (mal && e.pointerId === mal.id) { mal = null; if (touch()) G.ziel = null; } };
  cv.addEventListener('pointerup', ende); cv.addEventListener('pointercancel', ende);
  const b = $('#tun'), los = () => { G.inp.use = false; b.classList.remove('an'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); wecken(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } G.inp.use = true; b.classList.add('an'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, los);
  $('#licht').addEventListener('pointerdown', e => { e.preventDefault(); lampe(); }); $('#bauen').addEventListener('click', () => tun.bauen()); $('#pause').addEventListener('click', () => tun.pause()); $('#vor').addEventListener('click', () => tun.vor());
  addEventListener('keydown', e => {
    if (KEY[e.code]) { keys[KEY[e.code]] = true; if (tun.aktiv()) e.preventDefault(); } if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (G.bau) tun.bauen(false); else tun.pause(); return; } if (!tun.aktiv()) return; wecken(); touchAn(false);
    if (e.code === 'KeyE') { if (G.bau && G.ziel) { setze(G.ziel, true); } else G.inp.use = true; } if (e.code === 'KeyF' || e.code === 'Space') { lampe(); e.preventDefault(); } if (e.code === 'KeyB') tun.bauen(); if (e.code === 'KeyT') tun.vor(); if (/^Digit[1-9]$/.test(e.code)) tun.karte(+e.code[5] - 1);
  });
  addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = false; if (e.code === 'KeyE') G.inp.use = false; }); addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
  const weg = () => { loslassen(); tun.weg(); }; addEventListener('blur', weg); document.addEventListener('visibilitychange', () => { if (document.hidden) weg(); });
}
export function tasten() { if (stick) return; let x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), y = (keys.d ? 1 : 0) - (keys.u ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } G.inp.mx = x; G.inp.my = y; }
