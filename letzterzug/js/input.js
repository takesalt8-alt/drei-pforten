// Tastatur, Maus und Touch laufen in einem Zustand zusammen.
import { save } from './save.js';
export const inp = { mx: 0, my: 0, run: false, crouch: false, dx: 0, dy: 0, use: false, lamp: false, pause: false, touch: matchMedia('(pointer: coarse)').matches, active: false, lock: false };
const keys = {}, $ = i => document.getElementById(i); let cv, stick = null, look = null, noLock = false, hadLock = false; const refused = () => { if (!hadLock) noLock = true; }; // kurz nach Esc lehnt der Browser ab, das ist kein Dauerzustand
const KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
export function lock() { if (inp.touch || document.pointerLockElement) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(refused); } catch (e) { refused(); } }
export const unlock = () => { if (document.pointerLockElement) { inp.letgo = true; document.exitPointerLock(); } };
export function release() { for (const k in keys) keys[k] = false; inp.mx = inp.my = 0; inp.run = false; stick = look = null; $('stick').classList.remove('on'); }
export function setupInput(canvas) {
  cv = canvas; const touchMode = on => { if (inp.touch !== on) { inp.touch = on; document.body.classList.toggle('touch', on); } }; document.body.classList.toggle('touch', inp.touch);
  addEventListener('keydown', e => { if (e.repeat) return; if (KEY[e.code]) { keys[KEY[e.code]] = true; if (inp.active) e.preventDefault(); } if (inp.active) { if (e.code === 'KeyE') inp.use = true; if (e.code === 'KeyF') inp.lamp = true; if (e.code === 'KeyC' || e.code === 'ControlLeft') inp.crouch = !inp.crouch; if (e.code === 'Escape' || e.code === 'KeyP') inp.pause = true; if (e.code === 'Tab' || e.code === 'KeyM') { inp.pause = true; e.preventDefault(); } touchMode(false); } });
  addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = false; }); addEventListener('blur', () => { release(); if (inp.active) inp.pause = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && inp.active) inp.pause = true; });
  document.addEventListener('pointerlockchange', () => { inp.lock = !!document.pointerLockElement; if (inp.lock) { hadLock = true; noLock = false; } if (!inp.lock && !inp.letgo && inp.active) inp.pause = true; inp.letgo = false; });
  addEventListener('mousemove', e => { if (inp.active && (inp.lock || noLock && e.buttons)) { inp.dx += Math.max(-150, Math.min(150, e.movementX)) * .0021; inp.dy += Math.max(-150, Math.min(150, e.movementY)) * .0021; } });
  const zone = $('touch'); zone.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { if (inp.active) { const had = inp.lock; if (!had) lock(); if (had || noLock) { if (e.button === 0) inp.use = true; if (e.button === 2) inp.lamp = true; } } return; }
    touchMode(true); const left = save.set.left ? e.clientX > innerWidth * .55 : e.clientX < innerWidth * .45; try { zone.setPointerCapture(e.pointerId); } catch (x) { }
    if (left && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); $('knob').style.transform = ''; } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  zone.addEventListener('pointermove', e => {
    if (stick && e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { dx *= R / d; dy *= R / d; } $('knob').style.transform = `translate(${dx}px,${dy}px)`; const k = d < 7 ? 0 : 1; inp.mx = dx / R * k; inp.my = -dy / R * k; inp.run = d > R * 1.35 && dy < 0; $('stick').classList.toggle('run', inp.run); }
    else if (look && e.pointerId === look.id) { const s = 2.7 / Math.min(innerWidth, 900); inp.dx += (e.clientX - look.x) * s * 1.5; inp.dy += (e.clientY - look.y) * s * 1.2; look.x = e.clientX; look.y = e.clientY; }
  });
  const end = e => { if (stick && e.pointerId === stick.id) { stick = null; inp.mx = inp.my = 0; inp.run = false; $('stick').classList.remove('on', 'run'); } if (look && e.pointerId === look.id) look = null; }; for (const n of ['pointerup', 'pointercancel']) zone.addEventListener(n, end);
  const btn = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); touchMode(e.pointerType !== 'mouse'); f(); }); btn('b-use', () => inp.use = true); btn('b-lamp', () => inp.lamp = true); btn('b-crouch', () => inp.crouch = !inp.crouch); btn('b-pause', () => inp.pause = true);
  addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
}
export function poll() { if (!stick) { inp.mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); inp.my = (keys.u ? 1 : 0) - (keys.d ? 1 : 0); const l = Math.hypot(inp.mx, inp.my); if (l > 1) { inp.mx /= l; inp.my /= l; } inp.run = !!keys.run; } }
