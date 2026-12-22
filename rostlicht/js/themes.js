// Drei Gebiete: Dockring (Rost/Bernstein/Petrol), Biosektor (Grün/Magenta), Kernzone (Violett/Karmin/Zyan)
import { TAU } from './util.js';

function shaft(G, L, y, floor) { // Lichtkegel
  if (!L.shaft) return; const h = Math.max(1.5, (y - floor) * .92), r0 = .28, r1 = .5 + h * .34, n = 8; G.color(L.col).type(0); G.push().tr(L.x, y - .12, L.z);
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; G.quadA([Math.cos(b) * r1, -h, Math.sin(b) * r1], [Math.cos(a) * r1, -h, Math.sin(a) * r1], [Math.cos(a) * r0, 0, Math.sin(a) * r0], [Math.cos(b) * r0, 0, Math.sin(b) * r0], 0, .13 * Math.min(1.4, L.i / 1.5)); } G.pop();
}
function lampBase(K, G, L, y, floor, body) {
  K.push();
  if (L.kind === 'wall') { K.tr(L.x, L.y, L.z).ry(L.dir || 0); K.color(body).box(.5, .22, .18, .04); K.color(L.col, 1).box(.4, .1, .2); K.pop(); return; }
  if (L.kind === 'floor') { K.tr(L.x, floor + .12, L.z); K.color(body).cyl(.2, .28, .24, 8); K.color(L.col, 1).cyl(.13, .13, .06, 8, 1).tr(0, .13, 0).cyl(.13, .13, .06, 8, 1); K.pop(); return; }
  const Y = Math.min(y, L.y + .25);
  K.tr(L.x, Y, L.z);
  if (y - Y > .3) { K.color(body).tube([0, 0, 0], [0, y - Y, 0], .035, 4); }
  if (L.kind === 'ring') { K.color(body).torus(.62, .07, 10, 4); K.color(L.col, 1).push().tr(0, -.07, 0).torus(.62, .045, 10, 4).pop(); }
  else if (L.kind === 'hang') { K.color(body).push().tr(0, -.1, 0).cyl(.12, .48, .26, 8, 1).pop(); K.color(L.col, 1).push().tr(0, -.2, 0).disc(.4, 0, 8, -1).pop(); }
  else { K.color(body).push().tr(0, -.06, 0).box(1.15, .14, .42, .04).pop(); K.color(L.col, 1).push().tr(0, -.14, 0).box(.95, .05, .24).pop(); }
  K.pop(); shaft(G, L, Y, floor);
}
const stripes = (K, x0, y0, x1, y1, z, a, b, n = 6) => { const w = (x1 - x0) / n, s = (y1 - y0) * .7; for (let i = 0; i < n; i++) { K.color(i & 1 ? a : b); const l = x0 + i * w, r = l + w; const c = v => Math.min(x1, Math.max(x0, v)); K.quad([c(l), y0, z], [c(r), y0, z], [c(r + s), y1, z], [c(l + s), y1, z]); } };
function stairsGen(col, edge, glow) {
  return (K, h, r) => { // steigt Richtung -z
    const n = Math.max(2, Math.round(Math.abs(h) / .25)), dz = 2 / n, up = h / n; void r;
    for (let i = 0; i < n; i++) { const z = 1 - i * dz, y = up * (i + (h > 0 ? .5 : .5)); K.color(col).type(1).quad([-1, y, z], [1, y, z], [1, y, z - dz], [-1, y, z - dz]).type(0); const y0 = up * (i - .5), a = Math.min(y, y0), b = Math.max(y, y0); if (up > 0) { K.color(edge, glow).quad([-1, b - .05, z + .012], [1, b - .05, z + .012], [1, b, z + .012], [-1, b, z + .012]); K.color(col).quad([-1, a, z], [1, a, z], [1, b, z], [-1, b, z]); } }
  };
}

/* ---------- Dockring ---------- */
const dock = {
  name: 'Dockring', floorStyle: 0, lamp: 0xffbe7a, lamp2: 0x35d6d0, accent: 0x35d6d0, warn: 0xffb02e, red: 0xff4a2a, plant: 0x6a8a4a,
  floors: [0x6d6660, 0x5a5552, 0x8a5a38, 0x4a4d50, 0x6a4a32, 0x203c40],
  ambS: [.085, .105, .125], ambG: [.07, .05, .04], fog: [.018, .034, .042], fogP: [.021, -.6, .5, .5], liqA: [.02, .06, .07], liqB: [.9, .45, .1],
  sky: [[.006, .012, .025], [.02, .028, .05], [.18, .07, .03]], planet: [.55, .3, -1, .33], planetCol: [.95, .5, .24], exp: 1.12, sat: 1.12,
  metal: 0x6b6a6c, dark: 0x3a3d42, trim: 0xc26a2c, rust: 0x8c4a26, body: 0x35383d,
  wall(K, G, len, h, r, o) {
    const w = len / 2, base = o.wt === 1 ? 0x5e7276 : 0x7d5a45, base2 = o.wt === 1 ? 0x6f868a : 0x94694c;
    K.color(base).type(2).quad([-w, 0, 0], [w, 0, 0], [w, h, 0], [-w, h, 0]);
    // Sockel
    K.type(2).color(0x3c3b3d); K.quad([-w, 0, .14], [w, 0, .14], [w, .34, .14], [-w, .34, .14]); K.color(0x56514e).quad([-w, .34, .14], [w, .34, .14], [w, .42, 0], [-w, .42, 0]); K.type(0);
    if (r.chance(.18)) stripes(K, -w, .06, w, .28, .15, 0x1d1d1f, 0xe0a030, 7);
    const v = r(), top = Math.min(h - .5, 2.95); K.type(2);
    if (v < .4) { K.color(base2).plate(-w + .14, .52, w - .06, 1.42, .06); K.color(base2).plate(-w + .14, 1.5, w - .06, top, .06); }
    else if (v < .56) { K.color(base2).plate(-w + .14, .52, 0, top, .06); K.color(base).plate(.04, .52, w - .06, top, .09); K.type(0).color(0x2a2c30); for (let i = 0; i < 4; i++) K.push().tr(w * .5, top - .4 - i * .16, .1).box(w * .6, .07, .05).pop(); }
    else if (v < .7) { // Lüftung
      K.color(base2).plate(-w + .14, .52, w - .06, top, .06); K.type(0).color(0x24262a).quad([-w * .55, 1.1, .065], [w * .55, 1.1, .065], [w * .55, 2, .065], [-w * .55, 2, .065]); K.color(0x55585c); for (let i = 0; i < 5; i++) { const y = 1.16 + i * .17; K.quad([-w * .55, y, .13], [w * .55, y, .13], [w * .55, y + .11, .07], [-w * .55, y + .11, .07]); }
    } else if (v < .84) { // Rohre
      K.color(base2).plate(-w + .14, .52, w - .06, top, .05); K.type(0); const c = r.pick([0xc26a2c, 0x3f8a88, 0x9a9488]); for (let i = 0; i < 3; i++) { const x = -w * .45 + i * w * .4; K.color(i === 1 ? c : 0x5c5a5a).tube([x, .3, .16], [x, h > 3.6 ? 3.4 : h, .16], .07, 6); K.color(0x35383d).push().tr(x, 1.2 + i * .35, .16).cyl(.1, .1, .1, 6).pop(); }
    } else { // Schaltkasten mit Anzeige
      K.color(base2).plate(-w + .14, .52, w - .06, top, .06); K.type(0).color(0x44484c).push().tr(.1, 1.55, .13).box(.8, .95, .2, .04).pop(); K.color(r.chance(.5) ? 0x35d6d0 : 0xffa64a, .8).push().tr(0, 1.75, .24).box(.42, .24, .02).pop(); K.color(0xff5a30, 1).push().tr(.36, 1.8, .24).box(.07, .07, .02).pop(); K.color(0x7a7470); for (let i = 0; i < 3; i++) K.push().tr(-.15 + i * .2, 1.35, .24).box(.1, .16, .04).pop();
    }
    K.type(2);
    if (h > 3.6) for (let y = 3; y < h - .3; y += 2) { const y1 = Math.min(y + 1.92, h - .06); K.color(y % 4 < 2 ? base2 : base).plate(-w + .14, y, w - .06, y1, .06); }
    // Spant
    K.type(0).color(0x4c4a4b); K.push().tr(-w + .04, h / 2, .1).box(.2, h, .24).pop(); K.color(0xb5622a).push().tr(-w + .04, 2.2, .225).box(.12, .5, .02).pop();
    // Kabeltrasse
    if (h < 6) { K.color(0x3a3a3c).push().tr(0, h - .22, .16).box(len, .1, .3).pop(); K.color(r.chance(.5) ? 0x8c4a26 : 0x2f6f70).tube([-w, h - .12, .2], [w, h - .12, .2], .05, 5); }
  },
  window(K, G, len, h, r) {
    const w = len / 2, y0 = .75, y1 = Math.min(h - .35, 3.3); K.type(2).color(0x7d5a45); K.quad([-w, 0, 0], [w, 0, 0], [w, y0, 0], [-w, y0, 0]).quad([-w, y1, 0], [w, y1, 0], [w, h, 0], [-w, h, 0]); K.color(0x94694c).plate(-w + .06, .1, w - .06, y0 - .1, .06); K.type(0);
    K.color(0x4c4a4b); K.push().tr(0, y0, -.1).box(len, .14, .5).pop(); K.push().tr(0, y1, -.1).box(len, .14, .5).pop(); K.push().tr(-w, (y0 + y1) / 2, -.1).box(.2, y1 - y0, .4).pop(); K.color(0x35d6d0, .7).push().tr(0, y0 + .08, .16).box(len, .025, .02).pop();
    G.color(0x7fd8e8, .05).type(1).quad([-w, y0, -.2], [w, y0, -.2], [w, y1, -.2], [-w, y1, -.2]).type(0); void r;
  },
  riser(K, y0, a, b, r, pit) { if (pit) { K.type(2).color(0x4a3c36).quad([-1, y0, 0], [1, y0, 0], [1, b, 0], [-1, a, 0]).type(0); stripes(K, -1, Math.min(a, b) - .2, 1, Math.min(a, b) - .02, .02, 0x1d1d1f, 0xe0a030, 6); return; } K.type(2).color(0x5a4a42).quad([-1, y0, 0], [1, y0, 0], [1, b, 0], [-1, a, 0]).type(0); if (Math.abs(a - b) < .01 && a - y0 > .3) { K.color(0x7a5a46).plate(-.92, y0 + .1, .92, a - .14, .05, .04); K.color(0xffa64a, .55).quad([-1, a - .07, .02], [1, a - .07, .02], [1, a - .02, .02], [-1, a - .02, .02]); } },
  lintel(K, len, h, r) { K.type(2).color(0x6a4d3c).quad([-1, 0, 0], [1, 0, 0], [1, h, 0], [-1, h, 0]); if (h > .5) K.color(0x94694c).plate(-.92, .08, .92, h - .08, .06); K.type(0).color(0x4c4a4b).push().tr(0, .04, .08).box(len, .12, .2).pop(); void r; },
  rail(K, len) { K.color(0xd08a2c); K.tube([-1, 1.05, 0], [1, 1.05, 0], .035, 5); K.color(0x5a5856).tube([-1, .55, 0], [1, .55, 0], .025, 4); K.push().tr(-1, .52, 0).box(.07, 1.05, .07).pop(); K.push().tr(0, .52, 0).box(.05, 1.05, .05).pop(); void len; },
  ceil(K, x, z, r, t, h) {
    K.color(0x3f3a39).type(2).quad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]).type(0);
    if (z % 2 === 0) { K.color(0x565254).push().tr(0, -.11, -1).box(2, .22, .22, 0, 'u').pop(); if (h > 5) K.color(0x6a4a38).push().tr(0, -.35, -1).box(2, .3, .1, 0, 'u').pop(); }
    if (x % 5 === 1) { K.color(0x8c4a26).tube([-.5, -.2, -1], [-.5, -.2, 1], .1, 6); K.color(0x2f6f70).tube([-.2, -.16, -1], [-.2, -.16, 1], .06, 5); }
    else if (r.chance(.25)) K.color(0x4d4746).push().tr(0, -.05, 0).box(1.2, .1, 1.2, .04, 'u').pop();
  },
  glass(K, x, z) { K.color(0x4c4a4b); K.push().tr(-1, 0, 0).box(.16, .3, 2).pop(); K.push().tr(0, 0, -1).box(2, .3, .16).pop(); if ((x + z) % 2) K.tube([-1, -.1, -1], [1, -.1, 1], .05, 4); else K.tube([1, -.1, -1], [-1, -.1, 1], .05, 4); },
  stairs: stairsGen(0x6d6660, 0xffa64a, .7),
  lampGeo(K, G, L, y, fl) { lampBase(K, G, L, y, fl, 0x3a3d42); }
};
/* ---------- Biosektor ---------- */
const bio = {
  name: 'Biosektor', floorStyle: 1, lamp: 0xdff6c8, lamp2: 0xff5ec8, accent: 0x7dffb0, warn: 0xffd24a, red: 0xff4a5a, plant: 0x4fbf5a,
  floors: [0x7c8a80, 0x5f7468, 0x9aa694, 0x475850, 0x4a3b28, 0x0a4a40],
  ambS: [.07, .125, .105], ambG: [.045, .06, .045], fog: [.014, .058, .047], fogP: [.024, -.5, .5, .55], liqA: [.01, .16, .13], liqB: [.25, .95, .6],
  sky: [[.004, .014, .02], [.012, .045, .045], [.05, .14, .1]], planet: [-.5, .6, -.8, .3], planetCol: [.45, .8, .72], exp: 1.12, sat: 1.15,
  body: 0x5a665e,
  wall(K, G, len, h, r, o) {
    const w = len / 2, A = 0xa9b5a4, B = 0x8c9c8c, top = Math.min(h - .3, 3); K.type(2).color(0x5c6e64).quad([-w, 0, 0], [w, 0, 0], [w, h, 0], [-w, h, 0]);
    K.color(0x38473f).quad([-w, 0, .2], [w, 0, .2], [w, .3, .12], [-w, .3, .12]);
    const v = r();
    if (v < .42) { // gewölbtes Paneel
      const n = 4; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, zf = t => .04 + Math.sin(t * Math.PI) * .13; K.color(i & 1 ? A : B).quad([-w + .1, .34 + a * (top - .34), zf(a)], [w - .06, .34 + a * (top - .34), zf(a)], [w - .06, .34 + b * (top - .34), zf(b)], [-w + .1, .34 + b * (top - .34), zf(b)]); }
    } else if (v < .72) { // Pflanzkasten
      K.color(A).plate(-w + .1, .34, w - .06, top, .05); K.type(0).color(0x4a564e).push().tr(0, 1.2, .2).box(len * .8, .3, .34, .04).pop(); K.color(0x3a2a1c).push().tr(0, 1.36, .2).box(len * .74, .03, .28).pop(); K.type(7); for (let i = 0; i < 7; i++) { const x = (r() - .5) * len * .7, c = r.pick([0x3f9a4a, 0x62c45a, 0x2f7a4a, 0x8ad66a]); leaf(K, x, 1.36, .2, r, c, .35 + r() * .35); } K.type(0); K.color(0xff5ec8, 1).push().tr(0, 2.15, .12).box(len * .7, .06, .06).pop();
    } else if (v < .86) { K.color(B).plate(-w + .1, .34, w - .06, top, .06); K.type(0).color(0x7dffb0, .75).push().tr(0, 1.7, .08).box(.08, 1.4, .03).pop(); K.color(0x55675c).push().tr(-.35, 1.7, .1).box(.3, 1.5, .08, .03).pop().push().tr(.35, 1.7, .1).box(.3, 1.5, .08, .03).pop(); }
    else { K.color(A).plate(-w + .1, .34, w - .06, top, .05); K.type(0); for (let i = 0; i < 2; i++) { const x = -w * .3 + i * w * .7; K.color(0x3c8a7c).tube([x, 0, .15], [x, h, .15], .1, 7); K.color(0xcfd8c8).push().tr(x, 1 + i * .5, .15).cyl(.14, .14, .14, 7).pop(); } }
    K.type(2); if (h > 3.4) for (let y = 3.05; y < h - .3; y += 2.2) K.color((y | 0) % 2 ? A : B).plate(-w + .1, y, w - .06, Math.min(h - .05, y + 2.1), .06);
    // Ranken
    if (r.chance(.34)) { K.type(7); const x0 = (r() - .5) * len * .7; let y = Math.min(h, 4.2), x = x0; const n = 5 + r.int(0, 4); for (let i = 0; i < n; i++) { const y2 = y - .32, x2 = x + (r() - .5) * .22; K.color(0x2f6a3a).tube([x, y, .16], [x2, y2, .18], .022, 3); leaf(K, x2, y2, .2, r, r.pick([0x3f9a4a, 0x57b552]), .2); x = x2; y = y2; } K.type(0); }
    K.type(0).color(0x44564c).push().tr(-w + .03, h / 2, .1).box(.14, h, .22, .03).pop(); void o; void G;
  },
  window(K, G, len, h) {
    const w = len / 2, y0 = .5, y1 = Math.min(h - .3, 3.6); K.type(2).color(0x8c9c8c).quad([-w, 0, 0], [w, 0, 0], [w, y0, 0], [-w, y0, 0]).quad([-w, y1, 0], [w, y1, 0], [w, h, 0], [-w, h, 0]).type(0); K.color(0x55675c); K.push().tr(0, y0, -.1).box(len, .16, .5, .03).pop().push().tr(0, y1, -.1).box(len, .16, .5, .03).pop(); K.tube([-w, y0, -.1], [0, y1, -.1], .06, 5).tube([0, y1, -.1], [w, y0, -.1], .06, 5); K.color(0x7dffb0, .7).push().tr(0, y0 + .09, .16).box(len, .025, .02).pop(); G.color(0x9affd0, .05).type(1).quad([-w, y0, -.2], [w, y0, -.2], [w, y1, -.2], [-w, y1, -.2]).type(0);
  },
  riser(K, y0, a, b, r, pit) { K.type(2).color(pit ? 0x3a5248 : 0x5a6c62).quad([-1, y0, 0], [1, y0, 0], [1, b, 0], [-1, a, 0]).type(0); if (pit) { K.color(0xcfd8c8).push().tr(0, Math.min(a, b) - .06, .05).box(2, .12, .14).pop(); return; } if (Math.abs(a - b) < .01 && a - y0 > .3) { K.color(0xa9b5a4).plate(-.94, y0 + .08, .94, a - .14, .05, .04); K.color(0x7dffb0, .6).quad([-1, a - .07, .02], [1, a - .07, .02], [1, a - .02, .02], [-1, a - .02, .02]); } },
  lintel(K, len, h) { K.type(2).color(0x6c7e74).quad([-1, 0, 0], [1, 0, 0], [1, h, 0], [-1, h, 0]); if (h > .5) K.color(0xa9b5a4).plate(-.94, .08, .94, h - .06, .06); K.type(0).color(0x44564c).push().tr(0, .04, .08).box(len, .12, .2).pop(); },
  rail(K) { K.color(0xcfd8c8); K.tube([-1, 1.02, 0], [1, 1.02, 0], .04, 6); K.color(0x55675c).push().tr(-1, .5, 0).box(.06, 1, .06).pop(); K.color(0x7fb8a4).push().tr(0, .5, 0).box(1.8, .6, .02).pop(); },
  ceil(K, x, z, r) { K.color(0x42554b).type(2).quad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]).type(0); if ((x + z) % 2 === 0) K.color(0x5c6e64).push().tr(0, -.05, 0).box(1.7, .1, 1.7, .05, 'u').pop(); if (x % 4 === 2) { K.color(0x3c8a7c).tube([0, -.18, -1], [0, -.18, 1], .09, 6); } if (r.chance(.12)) { K.type(7); for (let i = 0; i < 3; i++) { const a = r() - .5, b = r() - .5; K.color(0x2f6a3a).tube([a, 0, b], [a, -.8 - r() * .6, b], .02, 3); leaf(K, a, -.7, b, r, 0x4aa552, .25); leaf(K, a, -.4, b, r, 0x3f9a4a, .22); } K.type(0); } },
  glass(K, x, z) { K.color(0x9fb0a4); K.push().tr(-1, 0, 0).box(.12, .3, 2).pop(); K.push().tr(0, 0, -1).box(2, .3, .12).pop(); if ((x + z) % 2) K.tube([-1, -.05, -1], [1, -.05, 1], .05, 4); else K.tube([1, -.05, -1], [-1, -.05, 1], .05, 4); },
  stairs: stairsGen(0x7c8a80, 0x7dffb0, .6),
  lampGeo(K, G, L, y, fl) { if (L.kind === 'ceil' && L.col === 0xff5ec8) L.kind = 'ring'; lampBase(K, G, L, y, fl, 0x55675c); }
};
export function leaf(K, x, y, z, r, col, s) { const a = r() * TAU, t = .35 + r() * .5, c = Math.cos(a), d = Math.sin(a), w = s * .22; K.color(col, 0); K.push().tr(x, y, z).ry(a).rx(-t); K.gl = 0; K.tri(-w, s * .5, 0, 0, 0, 0, 0, s, .04 * s); K.tri(0, 0, 0, w, s * .5, 0, 0, s, .04 * s); K.tri(0, 0, 0, -w, s * .5, 0, 0, s, .04 * s); K.tri(w, s * .5, 0, 0, 0, 0, 0, s, .04 * s); K.pop(); void c; void d; }

/* ---------- Kernzone ---------- */
const core = {
  name: 'Kernzone', floorStyle: 2, lamp: 0xff4a4a, lamp2: 0x7fe0ff, accent: 0x7fe0ff, warn: 0xff9a3a, red: 0xff2a3a, plant: 0x7a4a9a,
  floors: [0x4b4356, 0x3c3548, 0x5c4a5e, 0x33303e, 0x4a3040, 0x401020],
  ambS: [.075, .06, .125], ambG: [.06, .025, .045], fog: [.036, .012, .044], fogP: [.021, -.7, .5, .55], liqA: [.35, .02, .03], liqB: [1.4, .55, .2],
  sky: [[.014, .004, .02], [.05, .01, .045], [.25, .03, .07]], planet: [.1, .9, -.4, .42], planetCol: [.9, .2, .22], exp: 1.18, sat: 1.12,
  body: 0x2a2632,
  wall(K, G, len, h, r, o) {
    const w = len / 2, A = 0x554a63, B = 0x42394f, top = Math.min(h - .4, 3.1); K.type(2).color(0x2d2738).quad([-w, 0, 0], [w, 0, 0], [w, h, 0], [-w, h, 0]);
    K.color(B).quad([-w, 0, .34], [w, 0, .34], [w, .7, .1], [-w, .7, .1]);
    const v = r();
    if (v < .45) { K.color(A).plate(-w + .2, .78, w - .1, top, .08, .02); K.type(0).color(0xff3040, .9).quad([-w * .5, 1.9, .09], [w * .6, 1.9, .09], [w * .6, 1.96, .09], [-w * .5, 1.96, .09]); }
    else if (v < .7) { K.color(A).quad([-w + .2, .75, .1], [w - .1, .75, .1], [w - .1, 1.8, .3], [-w + .2, 1.8, .3]); K.color(B).quad([-w + .2, 1.8, .3], [w - .1, 1.8, .3], [w - .1, top, .05], [-w + .2, top, .05]); K.type(0).color(0x7fe0ff, .8).push().tr(.1, 1.8, .3).box(len * .5, .05, .03).pop(); }
    else if (v < .88) { K.type(0); for (let i = 0; i < 4; i++) { const x = -w * .55 + i * w * .38; K.color(i % 2 ? 0x5a4a6a : 0x3a3248).tube([x, .4, .16], [x, h, .16], .1, 6); } K.color(0x7fe0ff, .9).tube([-w * .17, .5, .24], [-w * .17, Math.min(h, 3.4), .24], .035, 5); K.color(0x6a5c7a).push().tr(0, 1.5, .18).box(len * .8, .16, .3, .04).pop(); }
    else { K.color(A).plate(-w + .2, .78, w - .1, top, .08, .02); K.type(0); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { K.color(r.chance(.35) ? 0xff3040 : 0x2a2433, r.chance(.4) ? .8 : 0).push().tr(-.45 + i * .4, 1.2 + j * .36, .1).box(.28, .22, .05).pop(); } }
    K.type(2); if (h > 3.6) for (let y = 3.2; y < h - .3; y += 2.4) { const y1 = Math.min(h - .05, y + 2.3); K.color(B).plate(-w + .2, y, w - .1, y1, .1); }
    // geneigte Rippe
    K.type(0).color(0x3a3148).ext([[-w - .13, 0], [-w + .13, 0], [-w + .1, h], [-w - .1, h]], .1).push().tr(-w, 0, 0); K.color(0x483c5a).quad([-.12, 0, .5], [.12, 0, .5], [.1, h, .16], [-.1, h, .16]); K.color(0x30283e).quad([.12, 0, .5], [.12, 0, 0], [.1, h, 0], [.1, h, .16]).quad([-.12, 0, 0], [-.12, 0, .5], [-.1, h, .16], [-.1, h, 0]); K.pop(); void o; void G;
  },
  window(K, G, len, h) { const w = len / 2, y0 = .6, y1 = Math.min(h - .3, 3.8); K.type(2).color(0x42394f).quad([-w, 0, 0], [w, 0, 0], [w, y0, 0], [-w, y0, 0]).quad([-w, y1, 0], [w, y1, 0], [w, h, 0], [-w, h, 0]).type(0); K.color(0x3a3148); K.push().tr(0, y0, -.1).box(len, .16, .5, .03).pop().push().tr(0, y1, -.1).box(len, .16, .5, .03).pop().push().tr(-w, (y0 + y1) / 2, -.1).box(.22, y1 - y0, .5).pop(); K.color(0xff3040, .8).push().tr(0, y0 + .09, .16).box(len, .025, .02).pop(); G.color(0xff8aa0, .04).type(1).quad([-w, y0, -.2], [w, y0, -.2], [w, y1, -.2], [-w, y1, -.2]).type(0); },
  riser(K, y0, a, b, r, pit) { K.type(2).color(0x342c40).quad([-1, y0, 0], [1, y0, 0], [1, b, 0], [-1, a, 0]).type(0); if (Math.abs(a - b) < .01) { const t = Math.min(a, b); K.color(0xff3040, pit ? 1 : .6).quad([-1, t - .1, .02], [1, t - .1, .02], [1, t - .04, .02], [-1, t - .04, .02]); if (!pit && a - y0 > .4) K.color(0x554a63).plate(-.92, y0 + .08, .92, a - .16, .06, .04); } },
  lintel(K, len, h) { K.type(2).color(0x3a3148).quad([-1, 0, 0], [1, 0, 0], [1, h, 0], [-1, h, 0]); if (h > .5) K.color(0x554a63).plate(-.92, .08, .92, h - .06, .08); K.type(0).color(0x7fe0ff, .7).push().tr(0, .05, .1).box(len, .04, .06).pop(); },
  rail(K) { K.color(0x6a5c7a); K.push().tr(0, 1, 0).box(2, .08, .1, .02).pop(); K.color(0x3a3148).push().tr(-1, .5, 0).box(.12, 1, .12).pop(); K.color(0x7fe0ff, .8).push().tr(0, .92, 0).box(2, .03, .04).pop(); },
  ceil(K, x, z, r, t, h) { K.color(0x26202f).type(2).quad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]).type(0); if (z % 2 === 0) { K.color(0x3a3148).push().tr(0, -.15, -1).box(2, .3, .3, 0, 'u').pop(); } if (x % 3 === 0) { K.color(0x483c5a).push().tr(0, -.1, 0).box(.4, .2, 2, 0, 'u').pop(); if (r.chance(.3)) K.color(0xff3040, .8).push().tr(0, -.21, 0).box(.06, .02, 1.6).pop(); } void h; },
  glass(K, x, z) { K.color(0x3a3148); K.push().tr(-1, 0, 0).box(.2, .4, 2).pop(); K.push().tr(0, 0, -1).box(2, .4, .2).pop(); void x; void z; },
  stairs: stairsGen(0x4b4356, 0x7fe0ff, .8),
  lampGeo(K, G, L, y, fl) { if (L.kind === 'ceil' && L.col === 0x7fe0ff) L.kind = 'ring'; lampBase(K, G, L, y, fl, 0x3a3148); }
};
export const THEMES = { dock, bio, core };
