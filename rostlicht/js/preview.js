// Drehende Waffe in der Werkstatt: kleiner zweiter Durchgang des Hauptrenderers, in ein 2D-Bild kopiert.
import * as THREE from '../vendor/three.module.min.js';
import { gfx, U, dynMat } from './gfx.js';
import { buildViewmodels } from './viewmodels.js';
let S = null;
export function preview(cv, id) {
  const w = 360, h = 148; cv.width = w; cv.height = h; const g = cv.getContext('2d'); if (!g) return null;
  if (!S) { S = { sc: new THREE.Scene(), cam: new THREE.PerspectiveCamera(24, w / h, .05, 10), rt: new THREE.WebGLRenderTarget(w, h, { samples: 4 }), buf: new Uint8Array(w * h * 4) }; S.mat = dynMat(true); S.v = buildViewmodels(S.mat, false); for (const k in S.v) S.sc.add(S.v[k].g); S.cam.position.set(0, .02, 2.1); }
  const old = U.uVP.value.clone(); let run = true, t0 = performance.now(), img = g.createImageData(w, h); const m = S.v[id]; if (!m) return null; for (const k in S.v) S.v[k].g.visible = k === id; const big = ['rail', 'gewehr', 'schrot', 'werfer'].includes(id); m.g.scale.setScalar(big ? .92 : 1.75);
  const b = new THREE.Box3(); m.g.rotation.set(0, 0, 0); m.g.position.set(0, 0, 0); m.g.updateMatrixWorld(true); b.setFromObject(m.g); const c = b.getCenter(new THREE.Vector3());
  const f = t => { if (!run) return; requestAnimationFrame(f); if (t - (f.l || 0) < 32) return; f.l = t; const a = Math.PI / 2 + Math.sin((t - t0) * .0006) * .6; m.g.rotation.y = a; m.g.position.set(-(c.x * Math.cos(a) + c.z * Math.sin(a)), -c.y, -(-c.x * Math.sin(a) + c.z * Math.cos(a))); S.cam.updateMatrixWorld(true); const v = U.uVL.value.clone(), d = U.uVD.value.clone(), o = U.uVP.value.clone(); U.uVP.value.copy(S.cam.projectionMatrix); U.uVL.value.set(1.5, 1.35, 1.2); U.uVD.value.set(.4, .7, .6); const r = gfx.r; r.setRenderTarget(S.rt); r.setClearColor(0, 0); r.clear(true, true, false); r.render(S.sc, S.cam); r.readRenderTargetPixels(S.rt, 0, 0, w, h, S.buf); r.setRenderTarget(null); r.setClearColor(0, 1); U.uVP.value.copy(o); U.uVL.value.copy(v); U.uVD.value.copy(d); const D = img.data, B = S.buf; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 4; D[i] = B[j]; D[i + 1] = B[j + 1]; D[i + 2] = B[j + 2]; D[i + 3] = B[j] + B[j + 1] + B[j + 2] > 6 ? 255 : 0; } g.putImageData(img, 0, 0); }; requestAnimationFrame(f); void old; return () => { run = false; };
}
