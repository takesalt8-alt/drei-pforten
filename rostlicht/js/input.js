// Eingabe: Touch (Mehrfinger), Tastatur und Maus. Schreibt nur in "inp".
import { G } from './state.js';
import { clamp, hyp } from './util.js';
export const inp = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, aimTap: false, aimHold: null, reload: false, dash: false, nade: false, next: 0, sel: null, use: false, useHeld: false };
const keys = new Set(); let stick = null, root, el = {}, btns = [], touches = new Map(), locked = false; export const ctl = { onpause: null, active: false, wheel: null };
export function resetInput() { inp.mx = inp.my = inp.lookX = inp.lookY = 0; inp.fire = inp.aimTap = inp.reload = inp.dash = inp.nade = inp.use = inp.useHeld = false; inp.aimHold = null; inp.next = 0; inp.sel = null; keys.clear(); touches.clear(); stick = null; for (const b of btns) b.el.classList.remove('on'); if (el.stick) el.stick.classList.remove('on'); ctl.wheel?.(null); }
export function measure() { btns = []; if (!root) return; for (const e of root.querySelectorAll('[data-b]')) { const r = e.getBoundingClientRect(); if (!r.width) continue; btns.push({ el: e, id: e.dataset.b, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, hidden: e.classList.contains('off') }); } }
const SENS = .0046;
function down(b, t) {
  b.el.classList.add('on'); const i = b.id; if (i === 'fire') inp.fire = true; else if (i === 'aim') inp.aimTap = true; else if (i === 'reload') inp.reload = true; else if (i === 'dash') inp.dash = true; else if (i === 'nade') inp.nade = true; else if (i === 'use') { inp.use = true; inp.useHeld = true; } else if (i === 'swap') { t.hold = setTimeout(() => { if (touches.get(t.id) === t) { t.wheel = true; ctl.wheel?.(t); } }, 230); } if (G.set.vibrate && i !== 'fire' && navigator.vibrate) navigator.vibrate(8);
}
function up(b, t) { b.el.classList.remove('on'); if (b.id === 'fire') inp.fire = false; if (b.id === 'use') inp.useHeld = false; if (b.id === 'swap') { clearTimeout(t.hold); if (t.wheel) ctl.wheel?.(null, t); else inp.next = 1; } }
function start(e) {
  if (!ctl.active) return; if (e.target.closest?.('#pause')) { if (e.cancelable) e.preventDefault(); ctl.onpause?.(); return; } if (e.target.closest?.('[data-ui]')) return; if (e.cancelable) e.preventDefault(); G.touch = true; const W = innerWidth, left = G.set.lefty;
  for (const c of e.changedTouches) {
    const x = c.clientX, y = c.clientY; let b = null, bd = 1e9; for (const q of btns) { if (q.el.classList.contains('off')) continue; const d = hyp(x - q.x, y - q.y) / (q.r * 1.22 + 3); if (d < 1 && d < bd) { bd = d; b = q; } }
    const t = { id: c.identifier, x, y, b, kind: 'look', t0: performance.now() }; if (b) { t.kind = 'btn'; touches.set(t.id, t); down(b, t); continue; }
    const mside = left ? x > W * .56 : x < W * .44; if (mside && !stick) { t.kind = 'move'; stick = t; t.ox = x; t.oy = y; const r = stickR(); el.stick.style.transform = `translate(${x}px,${y}px)`; el.knob.style.transform = 'translate(0,0)'; el.stick.classList.add('on'); void r; } touches.set(t.id, t);
  }
}
const stickR = () => 58 * (G.set?.btn || 1);
function move(e) {
  if (!ctl.active) return; if (e.cancelable) e.preventDefault();
  for (const c of e.changedTouches) {
    const t = touches.get(c.identifier); if (!t) continue; const x = c.clientX, y = c.clientY;
    if (t.kind === 'move') { let dx = x - t.ox, dy = y - t.oy; const R = stickR(), d = hyp(dx, dy); if (d > R * 1.25) { const k = (d - R * 1.25) / d; t.ox += dx * k; t.oy += dy * k; dx = x - t.ox; dy = y - t.oy; el.stick.style.transform = `translate(${t.ox}px,${t.oy}px)`; } const l = Math.min(1, hyp(dx, dy) / R), dz = .14, a = l < dz ? 0 : (l - dz) / (1 - dz), n = hyp(dx, dy) || 1; inp.mx = dx / n * a; inp.my = -dy / n * a; const m = Math.min(1, R / n); el.knob.style.transform = `translate(${dx * m}px,${dy * m}px)`; }
    else if (t.wheel) ctl.wheel?.(t, null, x, y);
    else { const dx = x - t.x, dy = y - t.y, now = performance.now(), v = hyp(dx, dy) / Math.max(4, now - (t.lt || now - 16)); t.lt = now; const ac = 1 + clamp((v - .35) * .7, 0, .9), k = SENS * G.set.sens * ac; inp.lookX += dx * k; inp.lookY += dy * k * .82; }
    t.x = x; t.y = y;
  }
}
function end(e) { for (const c of e.changedTouches) { const t = touches.get(c.identifier); if (!t) continue; if (e.cancelable && ctl.active) e.preventDefault(); touches.delete(t.id); if (t.b) up(t.b, t); if (t === stick) { stick = null; inp.mx = inp.my = 0; el.stick.classList.remove('on'); } } }
function kb() { if (stick) return; inp.mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); inp.my = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); }
export function lockMouse() { if (G.touch || !ctl.active) return; try { const p = document.getElementById('game').requestPointerLock(); p?.catch?.(() => {}); } catch (e) { /* nicht verfügbar */ } }
export function freeMouse() { if (document.pointerLockElement) document.exitPointerLock(); }
export function initInput(r) {
  root = r; el.stick = r.querySelector('#stick'); el.knob = r.querySelector('#knob'); const o = { passive: false };
  document.addEventListener('touchstart', start, o); document.addEventListener('touchmove', move, o); document.addEventListener('touchend', end, o); document.addEventListener('touchcancel', end, o);
  // iPhone: Zoomgesten, Doppeltipp und Kontextmenü abstellen
  for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, e => e.preventDefault(), o); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('selectstart', e => { if (!e.target.closest?.('input')) e.preventDefault(); }); let lt = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lt < 320 && e.cancelable && !e.target.closest?.('input')) { if (!ctl.active) { const b = e.target.closest?.('button,[role=button],label'); if (b) { e.preventDefault(); b.click(); lt = 0; return; } } e.preventDefault(); } lt = n; }, o); document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, o); document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, o);
  addEventListener('keydown', e => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (ctl.active) { ctl.onpause?.(); e.preventDefault(); } return; } if (!ctl.active) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); G.touch = false; root.classList.add('pc'); kb();
    if (e.code === 'KeyR') inp.reload = true; if (e.code === 'Space' || e.code === 'ShiftLeft') inp.dash = true; if (e.code === 'KeyG') inp.nade = true; if (e.code === 'KeyQ') inp.next = 1; if (e.code === 'KeyE' || e.code === 'KeyF') { inp.use = true; inp.useHeld = true; } const n = /^Digit([1-5])$/.exec(e.code); if (n) inp.sel = ['pistole', 'schrot', 'gewehr', 'rail', 'werfer'][n[1] - 1];
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'KeyF') inp.useHeld = false; if (ctl.active) kb(); });
  addEventListener('mousemove', e => { if (!ctl.active || !locked) return; const k = .0021 * G.set.sens; inp.lookX += clamp(e.movementX, -200, 200) * k; inp.lookY += clamp(e.movementY, -200, 200) * k; });
  addEventListener('mousedown', e => { if (!ctl.active || G.touch && e.sourceCapabilities?.firesTouchEvents || e.target.closest?.('[data-ui]')) return; if (!locked) { G.touch = false; root.classList.add('pc'); lockMouse(); return; } if (e.button === 0) inp.fire = true; if (e.button === 2) inp.aimHold = true; });
  addEventListener('mouseup', e => { if (e.button === 0 && !G.touch) inp.fire = false; if (e.button === 2) { inp.aimHold = false; setTimeout(() => { inp.aimHold = null; }, 60); } });
  addEventListener('wheel', e => { if (ctl.active && Math.abs(e.deltaY) > 4) inp.next = e.deltaY > 0 ? 1 : -1; }, { passive: true });
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (was && !locked && ctl.active && !G.paused) ctl.onpause?.(); }); addEventListener('touchstart', () => { G.touch = true; root.classList.remove('pc'); }, { passive: true });
}
export const isLocked = () => locked;
