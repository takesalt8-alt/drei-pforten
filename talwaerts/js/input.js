// Tastatur, Gamepad und Touch auf dieselben Eingaben abbilden: x, hoch, runter, Sprung
import { save } from './save.js';
import { clamp } from './util.js';
const keys = {}, on = {}; let st = null, jt = null, sx = 0, sy = 0; const $ = i => document.getElementById(i);
export const input = { x: 0, up: false, down: false, jump: false, touch: matchMedia('(pointer:coarse)').matches, on: (k, f) => (on[k] ||= []).push(f) };
const M = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j' }, fire = k => (on[k] || []).forEach(f => f());
addEventListener('keydown', e => { const k = M[e.code], form = /INPUT|SELECT/.test(e.target.tagName); if (k && !form) { if (document.body.dataset.st == 'run') e.preventDefault(); keys[k] = 1; mode(false); } if (e.repeat) return; if (e.code == 'Escape' || e.code == 'KeyP') fire('pause'); if (e.code == 'KeyR') fire('restart'); if (e.code == 'Enter' && e.target.tagName != 'BUTTON') fire('ok'); if (!form && k == 'l') fire('left'); if (!form && k == 'r') fire('right'); });
addEventListener('keyup', e => { const k = M[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
const mode = t => { if (input.touch != t) { input.touch = t; document.body.classList.toggle('touch', t); } };
const el = $('touch'), knob = () => $('knob'), R = 50;
el.addEventListener('pointerdown', e => { if (e.pointerType == 'mouse') return; e.preventDefault(); mode(true); const right = (e.clientX > innerWidth * .58) != save.set.links; if (right) { jt = e.pointerId; $('b-jump').classList.add('on'); } else if (st === null) { st = e.pointerId; sx = e.clientX; sy = e.clientY; const s = $('stick'); s.style.left = sx + 'px'; s.style.top = sy + 'px'; s.style.bottom = 'auto'; s.classList.add('on'); } try { el.setPointerCapture(e.pointerId); } catch (x) { } });
el.addEventListener('pointermove', e => { if (e.pointerId != st) return; let dx = e.clientX - sx, dy = e.clientY - sy; const l = Math.hypot(dx, dy); if (l > R * 1.5) { sx += dx * (1 - R * 1.5 / l); sy += dy * (1 - R * 1.5 / l); dx = e.clientX - sx; dy = e.clientY - sy; } input.tx = Math.abs(dx) < 6 ? 0 : clamp(dx / R, -1, 1); input.ty = dy / R; knob().style.transform = `translate(${clamp(dx, -R, R)}px,${clamp(dy, -R, R)}px)`; });
const end = e => { if (e.pointerId == st) { st = null; input.tx = input.ty = 0; const s = $('stick'); s.classList.remove('on'); s.removeAttribute('style'); knob().style.transform = ''; } if (e.pointerId == jt) { jt = null; $('b-jump').classList.remove('on'); } };
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end); document.addEventListener('contextmenu', e => { if (input.touch) e.preventDefault(); });
let gp = 0;
export function poll() {
  let x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (input.tx || 0), u = keys.u, d = keys.d, j = keys.j || jt !== null; if (input.ty < -.62) u = 1; if (input.ty > .62) d = 1;
  const g = navigator.getGamepads?.().find?.(p => p && p.connected); if (g) { const b = i => g.buttons[i]?.pressed, a = g.axes[0] || 0, c = g.axes[1] || 0; if (Math.abs(a) > .15) x += a; if (b(14)) x--; if (b(15)) x++; u ||= c < -.6 || b(12) || b(7); d ||= c > .6 || b(13) || b(6); j ||= b(0); const s = b(9) ? 1 : b(0) ? 2 : 0; if (s && s != gp) fire(s == 1 ? 'pause' : 'ok'); gp = s; }
  input.x = clamp(x, -1, 1); input.up = !!u; input.down = !!d; input.jump = !!j; return input;
}
document.body.classList.toggle('touch', input.touch);
