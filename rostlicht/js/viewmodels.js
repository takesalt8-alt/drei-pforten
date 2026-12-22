// Waffen in der Hand: Low-Poly-Modelle mit beweglichen Teilen. Lauf zeigt nach -z.
import * as THREE from '../vendor/three.module.min.js';
import { Kit } from './kit.js';
import { TAU } from './util.js';
const H = Math.PI / 2;
const ST = 0x4a4f57, DK = 0x24272c, LT = 0x8b9099, OR = 0xd8702a, CR = 0xe6dcc6, GL = 0x43e0d6, GV = 0x3b3530, GV2 = 0x5a4636, SL = 0xb5622a;
// Seitenprofil: Punkte (vorwärts, hoch), Breite in x
const side = (k, pts, w, b = .006) => { k.push().ry(H).ext(pts, w, b).pop(); return k; };
const cz = (k, x, y, z, r, l, seg = 8, r2 = r) => { k.push().tr(x, y, z).cylZ(r, l, seg, r2).pop(); return k; };
const bx = (k, x, y, z, w, h, d, b = 0) => { k.push().tr(x, y, z).box(w, h, d, b).pop(); return k; };
let HANDS = true;
function hand(k, x, y, z, o = {}) { // Handschuh um einen Griff
  if (!HANDS) return;
  k.push().tr(x, y, z); if (o.rz) k.rz(o.rz); if (o.rx) k.rx(o.rx); if (o.ry) k.ry(o.ry); const m = o.left ? -1 : 1;
  k.color(GV); bx(k, .012 * m, -.005, .02, .062, .088, .075, .016); k.color(GV2); for (let i = 0; i < 4; i++) bx(k, -.014 * m, .03 - i * .022, -.026, .066, .019, .03, .007); k.color(GV2); k.push().tr(-.024 * m, .045, .006).rx(-.5).box(.022, .022, .06, .007).pop(); k.color(OR); bx(k, .045 * m, .008, .02, .008, .045, .045, .003);
  k.color(0x4c4640); k.push().tr(.02 * m, -.05, .07).rx(.75).rz(.16 * m); k.tr(0, -.12, 0).cyl(.042, .06, .24, 7).pop(); k.color(SL); k.push().tr(.03 * m, -.085, .1).rx(.75).rz(.16 * m).cyl(.052, .054, .035, 7).pop(); k.pop();
}
const M = {
  pistole() {
    const P = { body(k) { k.color(DK); side(k, [[-.05, -.13], [.012, -.13], [.035, -.02], [.17, -.02], [.17, .012], [-.05, .012]], .034); k.color(ST); side(k, [[-.055, -.142], [.012, -.142], [.012, -.128], [-.055, -.128]], .038, .004); k.color(OR); bx(k, 0, .001, -.115, .037, .014, .07, .003); k.color(DK); k.tube([0, -.022, -.07], [0, -.052, -.055], .005, 4).tube([0, -.052, -.055], [0, -.056, -.02], .005, 4); hand(k, .004, -.075, .012); hand(k, -.03, -.085, .0, { left: 1, rz: .35, ry: .2 }); },
      slide(k) { k.color(ST); side(k, [[-.062, .012], [.178, .012], [.178, .044], [.16, .056], [-.055, .056], [-.062, .046]], .036); k.color(LT); for (let i = 0; i < 4; i++) bx(k, 0, .032, .02 + i * .011, .039, .026, .004); k.color(DK); bx(k, .012, .045, -.045, .018, .014, .05); cz(k, 0, .032, -.18, .009, .014, 6); k.color(GL, .9); bx(k, 0, .06, -.165, .005, .008, .008); bx(k, -.01, .06, .045, .005, .008, .008); bx(k, .01, .06, .045, .005, .008, .008); },
      mag(k) { k.color(LT); bx(k, 0, -.1, .02, .022, .08, .034, .003); } };
    return { P, muzzle: [0, .034, -.2], pos: [.17, -.155, -.42], ads: [0, -.066, -.36], s: 1 };
  },
  schrot() {
    const P = { body(k) { k.color(ST); side(k, [[-.1, -.04], [.16, -.04], [.18, -.015], [.18, .045], [-.06, .045], [-.1, .02]], .05, .008); k.color(0x7a4a28); side(k, [[-.1, .022], [-.1, -.04], [-.2, -.1], [-.36, -.12], [-.36, -.01], [-.2, .0]], .042, .009); k.color(DK); side(k, [[-.365, -.125], [-.35, -.125], [-.35, 0], [-.365, 0]], .046, .004); k.color(DK); cz(k, 0, .028, -.42, .019, .5, 8); cz(k, 0, -.014, -.36, .016, .38, 8); k.color(LT); cz(k, 0, .028, -.67, .024, .03, 8); bx(k, 0, .008, -.54, .02, .05, .02, .004); k.color(OR); bx(k, .027, .015, -.05, .004, .022, .1); k.color(GL, 1); bx(k, 0, .055, -.66, .006, .01, .008); k.color(OR); for (let i = 0; i < 4; i++) cz(k, -.034, .028, .03 - i * .03, .0, .0, 3) && k.push().tr(-.034, .01, .03 - i * .03).cyl(.01, .01, .045, 6).pop(); k.color(DK); k.tube([0, -.045, .02], [0, -.07, .035], .005, 4).tube([0, -.07, .035], [0, -.045, .08], .005, 4); hand(k, .004, -.06, .12, { rx: -.5 }); },
      pump(k) { k.color(0x7a4a28); k.push().tr(0, -.012, -.33).box(.052, .046, .16, .012).pop(); k.color(DK); for (let i = 0; i < 5; i++) bx(k, 0, -.012, -.27 - i * .03, .055, .049, .008); hand(k, -.012, -.035, -.32, { left: 1, rz: .9 }); } };
    return { P, muzzle: [0, .03, -.7], pos: [.17, -.155, -.34], ads: [0, -.078, -.28], s: 1 };
  },
  gewehr() {
    const P = { body(k) { k.color(ST); side(k, [[-.14, -.035], [.12, -.035], [.16, -.02], [.3, -.02], [.3, .045], [-.14, .045]], .05, .007); k.color(CR); side(k, [[.0, .046], [.27, .046], [.25, .062], [.02, .062]], .036, .004); k.color(OR); side(k, [[.15, -.026], [.33, -.026], [.33, .03], [.29, .05], [.15, .05]], .058, .01); k.color(DK); for (let i = 0; i < 4; i++) bx(k, 0, .012, -.19 - i * .034, .062, .026, .014); side(k, [[-.14, .04], [-.14, -.02], [-.3, -.075], [-.36, -.075], [-.36, .035], [-.3, .04]], .04, .008); cz(k, 0, .014, -.42, .012, .2, 7); k.color(LT); cz(k, 0, .014, -.54, .018, .06, 7); side(k, [[-.13, -.035], [-.07, -.035], [-.1, -.13], [-.15, -.13]], .034, .006); k.color(DK); bx(k, 0, .082, -.02, .03, .034, .07, .006); bx(k, 0, .1, -.02, .034, .005, .06); k.color(GL, .8); bx(k, 0, .086, -.056, .02, .02, .002); k.color(GL, 1); bx(k, -.027, .005, -.02, .003, .012, .07); hand(k, .004, -.075, .115, { rx: -.2 }); hand(k, -.012, -.035, -.25, { left: 1, rz: .8 }); },
      mag(k) { k.color(DK); side(k, [[.0, -.03], [.06, -.03], [.085, -.15], [.03, -.16]], .028, .005); k.color(OR); side(k, [[.033, -.15], [.087, -.14], [.085, -.16], [.03, -.17]], .032, .004); },
      bolt(k) { k.color(LT); bx(k, .03, .028, .02, .014, .014, .03, .003); } };
    return { P, muzzle: [0, .014, -.58], pos: [.165, -.15, -.33], ads: [0, -.105, -.25], s: 1 };
  },
  rail() {
    const P = { body(k) { k.color(CR); side(k, [[-.2, -.05], [.1, -.05], [.16, -.03], [.16, .05], [-.16, .055], [-.2, .03]], .06, .01); k.color(DK); side(k, [[-.2, .03], [-.2, -.05], [-.3, -.085], [-.38, -.085], [-.38, .03]], .046, .01); side(k, [[-.1, -.05], [-.04, -.05], [-.07, -.15], [-.12, -.15]], .034, .006); k.color(ST); for (const s of [-1, 1]) { k.push().tr(0, .008 + s * .032, -.43).box(.034, .02, .56, .006).pop(); } k.color(OR); for (let i = 0; i < 4; i++) bx(k, 0, .008, -.24 - i * .13, .05, .1, .022, .006); k.color(DK); cz(k, 0, .098, -.03, .028, .2, 8); cz(k, 0, .098, -.14, .036, .04, 8); cz(k, 0, .098, .075, .032, .03, 8); bx(k, 0, .066, -.03, .02, .03, .1); k.color(GL, 1); cz(k, 0, .098, -.161, .03, .003, 8); hand(k, .004, -.09, .085, { rx: -.2 }); hand(k, -.012, -.055, -.12, { left: 1, rz: .8 }); },
      coil(k) { k.color(0x7fe8ff, 1); k.push().tr(0, .008, -.43).box(.012, .03, .54).pop(); for (let i = 0; i < 3; i++) bx(k, 0, .008, -.305 - i * .13, .042, .012, .07); bx(k, .032, .0, -.02, .003, .03, .12); },
      mag(k) { k.color(ST); bx(k, 0, -.075, -.08, .04, .06, .08, .008); k.color(0x7fe8ff, 1); bx(k, 0, -.075, -.08, .043, .02, .05); } };
    return { P, muzzle: [0, .01, -.73], pos: [.175, -.155, -.32], ads: [0, -.12, -.22], s: 1, scope: true };
  },
  werfer() {
    const P = { body(k) { k.color(0x59634a); side(k, [[-.14, -.04], [.08, -.04], [.08, .05], [-.12, .05], [-.14, .02]], .066, .01); k.color(DK); side(k, [[-.13, .03], [-.13, -.03], [-.27, -.08], [-.34, -.08], [-.34, .02], [-.27, .03]], .042, .009); side(k, [[-.11, -.04], [-.05, -.04], [-.075, -.14], [-.125, -.14]], .034, .006); k.color(ST); cz(k, 0, .012, -.38, .046, .28, 10); k.color(OR); cz(k, 0, .012, -.5, .052, .035, 10); cz(k, 0, .012, -.27, .052, .025, 10); k.color(0x101214); cz(k, 0, .012, -.524, .038, .004, 10); k.color(DK); bx(k, 0, .075, -.05, .02, .04, .1, .004); k.color(0xffb02e, 1); bx(k, 0, .098, -.09, .014, .014, .004); k.color(0x59634a); bx(k, 0, -.052, -.34, .044, .04, .12, .01); hand(k, .004, -.08, .1, { rx: -.2 }); hand(k, -.012, -.062, -.34, { left: 1, rz: .75 }); },
      drum(k) { k.color(ST); k.push().tr(0, 0, 0); cz(k, 0, 0, 0, .068, .1, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.color(DK); cz(k, Math.cos(a) * .045, Math.sin(a) * .045, -.052, .016, .004, 7); k.color(0xffb02e, .8); cz(k, Math.cos(a) * .045, Math.sin(a) * .045, .052, .012, .004, 6); } k.color(OR); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; bx(k, Math.cos(a) * .068, Math.sin(a) * .068, 0, .012, .012, .085); } k.pop(); } };
    return { P, muzzle: [0, .012, -.54], pos: [.18, -.165, -.34], ads: [0, -.13, -.28], s: 1, at: { drum: [0, .0, -.15] } };
  }
};
let bare = null;
export const bareModels = mat => bare ||= buildViewmodels(mat, false);
export function buildViewmodels(mat, hands = true) {
  const out = {}; HANDS = hands;
  for (const id in M) {
    const d = M[id](), g = new THREE.Group(); d.g = g; d.m = {};
    for (const p in d.P) { const k = new Kit(.06); d.P[p](k); const m = new THREE.Mesh(k.geometry(), mat); m.frustumCulled = false; m.renderOrder = 0; if (d.at?.[p]) { m.position.set(...d.at[p]); } d.m[p] = m; g.add(m); }
    g.visible = false; out[id] = d;
  } HANDS = true; return out;
}
