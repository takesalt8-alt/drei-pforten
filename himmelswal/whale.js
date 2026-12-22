'use strict';
/* Zeichnet den Wal (und seine Mutter) entlang einer beweglichen Wirbelsäule. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

class Spine {
  constructor(x, y, n = 14, seg = 9) { this.n = n; this.seg = seg; this.p = []; for (let i = 0; i < n; i++) this.p.push({ x: x - i * seg, y, a: 0 }); this.ph = 0; }
  step(x, y, ang, dt, beat, stiff = .3) {
    this.ph += dt * beat; const p = this.p; p[0].x = x; p[0].y = y; p[0].a = ang; let pa = ang;
    for (let i = 1; i < this.n; i++) {
      let a = Math.atan2(p[i - 1].y - p[i].y, p[i - 1].x - p[i].x);
      const lim = i < 4 ? stiff * .45 : stiff, d = clamp(angDiff(pa, a), -lim, lim);
      a = pa + d; p[i].a = a; p[i].x = p[i - 1].x - Math.cos(a) * this.seg; p[i].y = p[i - 1].y - Math.sin(a) * this.seg; pa = a;
    }
  }
  shift(dx) { for (const q of this.p) q.x += dx; }
}

const PROF = [.34, .74, .95, 1, .98, .9, .78, .64, .5, .38, .28, .2, .15, .12]; // halbe Körperhöhe
function drawWhale(c, sp, roll, sk, o = {}) {
  const n = sp.n, k = sp.seg / 9, H = 21.5 * k, amp = (o.amp ?? 1) * k, P = [];
  for (let i = 0; i < n; i++) {
    const q = sp.p[i], t = i / (n - 1), wv = Math.sin(sp.ph - i * .42) * amp * 9 * t * t, nx = -Math.sin(q.a), ny = Math.cos(q.a);
    P.push({ x: q.x + nx * wv, y: q.y + ny * wv, nx, ny, a: q.a, t });
  }
  for (let i = 1; i < n - 1; i++) P[i].a = Math.atan2(P[i - 1].y - P[i + 1].y, P[i - 1].x - P[i + 1].x), P[i].nx = -Math.sin(P[i].a), P[i].ny = Math.cos(P[i].a);
  P[n - 1].a = P[n - 2].a; P[n - 1].nx = P[n - 2].nx; P[n - 1].ny = P[n - 2].ny;
  // Normale zeigt nach unten, wenn der Wal nach rechts schwimmt. roll=1: Bauch auf der Normalenseite.
  const r = roll, ar = Math.abs(r), w = i => PROF[i] * H, A = [], B = [], M = [];
  for (let i = 0; i < n; i++) {
    const q = P[i], bel = w(i) * (1 + .16 * Math.sin(clamp(q.t * 2.1, 0, 1) * Math.PI)), bk = w(i) * .92;
    const da = lerp(bk, bel, (r + 1) / 2), db = lerp(bel, bk, (r + 1) / 2);
    A.push([q.x + q.nx * da, q.y + q.ny * da]); B.push([q.x - q.nx * db, q.y - q.ny * db]);
    const m = r > 0 ? lerp(da, bel * (.16 + q.t * .5), ar) : -lerp(db, bel * (.16 + q.t * .5), ar);
    M.push([q.x + q.nx * m, q.y + q.ny * m]);
  }
  const h = P[0], nose = [h.x + Math.cos(h.a) * 11 * k, h.y + Math.sin(h.a) * 11 * k];
  const curve = (pts, first) => { if (first) c.moveTo(pts[0][0], pts[0][1]); else c.lineTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const l = pts[pts.length - 1]; c.lineTo(l[0], l[1]); };
  const body = () => { c.beginPath(); c.moveTo(nose[0], nose[1]); c.quadraticCurveTo(h.x + Math.cos(h.a) * 10 * k + h.nx * w(1) * .62, h.y + Math.sin(h.a) * 10 * k + h.ny * w(1) * .62, A[1][0], A[1][1]); curve(A.slice(1)); curve(B.slice(1).reverse()); c.quadraticCurveTo(h.x + Math.cos(h.a) * 10 * k - h.nx * w(1) * .62, h.y + Math.sin(h.a) * 10 * k - h.ny * w(1) * .62, nose[0], nose[1]); c.closePath(); };
  c.save(); c.globalAlpha *= o.alpha ?? 1; c.lineJoin = 'round'; c.lineCap = 'round';
  // hintere Brustflosse
  const side = r >= 0 ? 1 : -1, F = P[4], flap = Math.sin(sp.ph * .5) * .22;
  const fin = (px, py, a, len, wd, col) => { c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(6 * k, 0); c.bezierCurveTo(4 * k, len * .5, -4 * k, len * .9, -13 * k, len); c.bezierCurveTo(-17 * k, len * .72, -wd, len * .3, -wd, 0); c.closePath(); c.fill(); c.restore(); };
  c.globalAlpha *= 1;
  fin(F.x + F.nx * side * H * .5 + 6 * k, F.y + F.ny * side * H * .5, F.a + (side < 0 ? Math.PI : 0) + side * (.25 + flap), 25 * k * (.5 + ar * .5), 11 * k, sk.dark);
  // Schwanzflosse
  const T = P[n - 1]; c.save(); c.translate(T.x, T.y); c.rotate(T.a + Math.sin(sp.ph - n * .42 - .9) * .5 * (o.amp ?? 1)); c.fillStyle = sk.fin;
  for (const s of [1, -1]) { c.beginPath(); c.moveTo(6 * k, 0); c.bezierCurveTo(0, s * 5 * k, -8 * k, s * 19 * k, -24 * k, s * 25 * k); c.bezierCurveTo(-21 * k, s * 14 * k, -17 * k, s * 6 * k, -11 * k, 0); c.closePath(); c.fill(); }
  c.restore();
  // Körper
  const up = -side, g = c.createLinearGradient(F.x + F.nx * up * H, F.y + F.ny * up * H, F.x - F.nx * up * H * .6, F.y - F.ny * up * H * .6);
  g.addColorStop(0, sk.back); g.addColorStop(1, sk.dark);
  body(); c.fillStyle = g; c.fill();
  c.save(); body(); c.clip();
  // Bauch
  const E = side > 0 ? A : B; c.beginPath(); c.moveTo(nose[0] + h.nx * side * 3 * k, nose[1] + h.ny * side * 3 * k); curve(M.slice(1)); curve(E.map((q, i) => [q[0] + P[i].nx * side * 6, q[1] + P[i].ny * side * 6]).slice(1).reverse()); c.closePath();
  c.fillStyle = sk.belly; c.globalAlpha *= o.star ? .55 : 1; c.fill(); if (o.star) c.globalAlpha /= .55;
  // Kehlfurchen
  c.strokeStyle = sk.dark; c.globalAlpha *= .22; c.lineWidth = 1.1 * k;
  for (let j = 1; j < 4; j++) { c.beginPath(); for (let i = 1; i < 7; i++) { const m = M[i], e = E[i], f = j / 4; c[i > 1 ? 'lineTo' : 'moveTo'](lerp(m[0], e[0], f), lerp(m[1], e[1], f)); } c.stroke(); }
  c.globalAlpha /= .22;
  if (sk.koi) { c.fillStyle = sk.spot; for (const [i, d, R] of [[2, .75, 11], [6, .5, 12], [9.4, .1, 7]]) { const q = P[Math.round(i)]; c.beginPath(); c.ellipse(q.x - q.nx * side * H * d, q.y - q.ny * side * H * d, R * k * 1.3, R * k, q.a + .4, 0, TAU); c.fill(); } }
  // Lichtkante am Rücken
  const R = side > 0 ? B : A; c.strokeStyle = '#fff'; c.globalAlpha *= .3; c.lineWidth = 3.2 * k; c.beginPath(); curve(R.slice(1), true); c.stroke(); c.globalAlpha /= .3;
  c.restore();
  // Sternsprossen
  if (!sk.koi) { c.fillStyle = sk.spot; for (let i = 0; i < 9; i++) { const q = P[3 + i], d = [.55, .28, .66, .4, .62, .3, .5, .2, .4][i], rr = [1.7, 1.1, 1.3, 1.8, 1, 1.4, 1, 1.2, .8][i]; const s = PROF[3 + i] * H; c.globalAlpha *= .8; c.beginPath(); c.arc(q.x - q.nx * side * s * d, q.y - q.ny * side * s * d, rr * k * (sk.patch ? .8 : 1.1), 0, TAU); c.fill(); c.globalAlpha /= .8; } }
  // Auge und Mund
  const e = P[1], ex = e.x + Math.cos(e.a) * 1.5 * k - e.nx * r * H * .06, ey = e.y + Math.sin(e.a) * 1.5 * k - e.ny * r * H * .06;
  c.save(); c.translate(ex, ey); c.rotate(e.a); c.scale(1, side);
  if (sk.patch) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-9 * k, -7 * k, 8 * k, 4 * k, -.15, 0, TAU); c.fill(); }
  if (o.star && !o.eye) { c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 2.4 * k, 0, TAU); c.fill(); }
  else {
    const bl = o.blink ? .15 : 1; c.fillStyle = '#0a1020'; c.beginPath(); c.ellipse(0, 0, 4.1 * k, 4.6 * k * bl, 0, 0, TAU); c.fill();
    if (!o.blink) { c.fillStyle = '#fff'; c.beginPath(); c.arc(1.3 * k, -1.6 * k, 1.5 * k, 0, TAU); c.arc(-1.3 * k, 1.5 * k, .7 * k, 0, TAU); c.fill(); }
  }
  c.strokeStyle = sk.dark; c.globalAlpha *= .75; c.lineWidth = 1.5 * k; c.beginPath(); c.moveTo(15 * k, 5 * k); c.quadraticCurveTo(8 * k, 9.5 * k, -3 * k, 8 * k); c.stroke(); c.globalAlpha /= .75;
  if (!sk.patch && !o.star) { c.fillStyle = '#ff9d9d'; c.globalAlpha *= .4; c.beginPath(); c.ellipse(-4.5 * k, 6 * k, 3.4 * k, 2 * k, 0, 0, TAU); c.fill(); c.globalAlpha /= .4; }
  if (sk.horn) { c.strokeStyle = '#fff3d6'; c.lineWidth = 2.6 * k; c.beginPath(); c.moveTo(18 * k, 0); c.lineTo(52 * k, -5 * k); c.stroke(); c.strokeStyle = '#b99c6b'; c.lineWidth = .9 * k; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo((22 + i * 5) * k, (-2 - i * .5) * k); c.lineTo((24 + i * 5) * k, (1 - i * .5) * k); c.stroke(); } }
  c.restore();
  // vordere Brustflosse
  fin(F.x + F.nx * side * H * .42, F.y + F.ny * side * H * .42, F.a + (side < 0 ? Math.PI : 0) + side * (.55 - flap), 31 * k * (.4 + ar * .6), 13 * k, sk.fin);
  c.restore();
  return P;
}
