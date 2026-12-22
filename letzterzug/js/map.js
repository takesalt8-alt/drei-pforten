// Grundriss des Bahnhofs Hallgrund: Raster mit 1 m pro Zelle, Höhen, Kollision, Sichtlinien, Wegfindung.
export const W = 128, H = 58, N = W * H;
export const solid = new Uint8Array(N).fill(1), zone = new Uint8Array(N), opaque = new Uint8Array(N);
export const fy = new Float32Array(N), cy = new Float32Array(N), gx = new Float32Array(N), gz = new Float32Array(N);
export const edgeE = new Uint8Array(N), edgeS = new Uint8Array(N);   // dünne Sperren nach Osten / Süden
export const navOff = new Uint8Array(N);                             // von Möbeln belegte Zellen
export const Z = {};
export const ZONES = [null];
const zn = (key, name, wall, floor, ceil, step, wet = 0) => { Z[key] = ZONES.length; ZONES.push({ key, name, wall, floor, ceil, step, wet }); };
zn('hall', 'Bahnsteig', 'green', 'granite', 'plaster', 'stone', .55);
zn('track', 'Gleise', 'green', 'ballast', 'plaster', 'gravel', .1);
zn('tunnel', 'Tunnel', 'tunnel', 'ballast', 'tunnel', 'gravel', .1);
zn('cross', 'Querschlag', 'tunnel', 'concrete', 'tunnel', 'wet', 1);
zn('corr', 'Betriebsgang', 'paint', 'lino', 'plaster', 'lino', .35);
zn('stairs', 'Treppe zum Bahnsteig', 'cream', 'granite', 'plaster', 'stone', .3);
zn('mezz', 'Verteilerebene', 'cream', 'granite', 'plaster', 'stone', .5);
zn('office', 'Aufsicht', 'paint', 'lino', 'plaster', 'lino', 0);
zn('wc', 'Toiletten', 'white', 'whitef', 'plaster', 'wet', .9);
zn('clean', 'Putzraum', 'white', 'whitef', 'plaster', 'stone', .5);
zn('kiosk', 'Kiosk', 'paint', 'lino', 'plaster', 'lino', 0);
zn('exit', 'Ausgang', 'cream', 'granite', 'plaster', 'stone', .4);
zn('staff', 'Umkleide', 'paint', 'lino', 'plaster', 'lino', .2);
zn('signal', 'Stellwerk', 'paint', 'lino', 'plaster', 'lino', 0);
zn('trafo', 'Trafostation', 'concrete', 'concrete', 'concrete', 'stone', .3);
zn('store', 'Lager', 'concrete', 'concrete', 'concrete', 'stone', .2);
zn('fan', 'Lüftung', 'concrete', 'concrete', 'concrete', 'stone', .3);
zn('lost', 'Fundbüro', 'paint', 'lino', 'plaster', 'lino', .1);
zn('pump', 'Pumpenraum', 'concrete', 'concrete', 'concrete', 'wet', 1);
zn('beds', 'Ruheraum', 'paint', 'lino', 'plaster', 'lino', 0);
zn('train', 'Abgestellter Zug', 'paint', 'lino', 'plaster', 'metal', 0);

export const I = (x, z) => z * W + x;
export const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < H;
function rect(x0, z0, x1, z1, y, h, k) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = I(x, z); solid[c] = 0; fy[c] = y; cy[c] = y + h; zone[c] = Z[k]; gx[c] = gz[c] = 0; } }
function ramp(x0, z0, x1, z1, ax, a, b, h, k) {
  const n = ax === 'x' ? x1 - x0 + 1 : z1 - z0 + 1, g = (b - a) / n;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = I(x, z), t = (ax === 'x' ? x - x0 : z - z0) + .5; solid[c] = 0; fy[c] = a + g * t; cy[c] = fy[c] + h; zone[c] = Z[k]; gx[c] = ax === 'x' ? g : 0; gz[c] = ax === 'z' ? g : 0; }
}
const block = (x, z) => { solid[I(x, z)] = 1; };

// Tunnel und Bahnsteighalle
rect(0, 30, 21, 33, -1, 3.9, 'tunnel'); rect(0, 44, 21, 47, -1, 3.9, 'tunnel');
rect(86, 30, 95, 33, -1, 3.9, 'tunnel'); rect(86, 44, 95, 47, -1, 3.9, 'tunnel');
rect(6, 34, 8, 43, -1, 2.4, 'cross');
rect(11, 28, 13, 29, -1, 2.3, 'cross'); rect(14, 48, 16, 49, -1, 2.3, 'cross');
rect(22, 30, 85, 33, -1, 6.2, 'track'); rect(22, 44, 85, 47, -1, 6.2, 'track');
rect(22, 34, 25, 43, -1, 6.2, 'track'); rect(26, 34, 85, 43, 0, 5.2, 'hall');
ramp(23, 38, 25, 39, 'x', -1, 0, 5.2, 'hall');
export const COLS = []; for (let x = 30; x <= 79; x += 7) for (const z of [36, 41]) { block(x, z); COLS.push([x, z]); }
// Treppen nach oben, Verteilerebene
ramp(86, 36, 97, 41, 'x', 0, 5, 4.2, 'stairs'); ramp(86, 25, 97, 26, 'x', 0, 5, 2.6, 'corr');
rect(98, 30, 116, 48, 5, 3.2, 'mezz'); rect(98, 25, 101, 29, 5, 2.8, 'corr');
for (const [x, z] of [[104, 35], [104, 43], [110, 43]]) block(x, z);
rect(104, 23, 110, 28, 5, 2.7, 'office'); rect(104, 50, 112, 55, 5, 2.7, 'wc'); rect(100, 50, 102, 53, 5, 2.7, 'clean');
for (let z = 30; z <= 34; z++) for (let x = 111; x <= 116; x++) block(x, z);
rect(112, 30, 115, 33, 5, 2.6, 'kiosk');
rect(117, 37, 119, 41, 5, 3.2, 'exit'); ramp(120, 37, 126, 41, 'x', 5, 8.6, 3.2, 'exit');
// Betriebsräume
rect(18, 25, 85, 26, 0, 2.5, 'corr'); ramp(18, 27, 19, 29, 'z', 0, -1, 2.5, 'corr'); ramp(82, 27, 83, 29, 'z', 0, -1, 2.5, 'corr');
rect(24, 13, 81, 14, 0, 2.5, 'corr'); rect(24, 15, 25, 24, 0, 2.5, 'corr'); rect(52, 15, 53, 24, 0, 2.5, 'corr'); rect(80, 15, 81, 24, 0, 2.5, 'corr');
rect(27, 16, 36, 23, 0, 2.7, 'staff'); rect(39, 16, 50, 23, 0, 2.9, 'signal'); rect(55, 16, 65, 23, 0, 3.6, 'trafo'); rect(68, 16, 78, 23, 0, 3, 'store');
rect(27, 4, 38, 11, 0, 3.6, 'fan'); rect(41, 4, 50, 11, 0, 2.7, 'lost'); rect(55, 4, 66, 11, 0, 3.4, 'pump'); rect(69, 4, 80, 11, 0, 2.6, 'beds');
// Türen: [x, z, 'x' = Wand läuft in x-Richtung, Raum]
export const DOORS = [
  [31, 24, 'x', 'staff'], [44, 24, 'x', 'signal'], [60, 24, 'x', 'trafo'], [34, 15, 'x', 'staff'], [58, 15, 'x', 'trafo'], [73, 15, 'x', 'store'],
  [51, 19, 'z', 'signal'], [79, 20, 'z', 'store'], [32, 12, 'x', 'fan'], [45, 12, 'x', 'lost'], [60, 12, 'x', 'pump'], [74, 12, 'x', 'beds'],
  [107, 29, 'x', 'office'], [108, 49, 'x', 'wc'], [101, 49, 'x', 'clean'], [111, 32, 'z', 'kiosk']];
for (const [x, z, , k] of DOORS) rect(x, z, x, z, k === 'office' || k === 'wc' || k === 'clean' || k === 'kiosk' ? 5 : 0, 2.12, k);
for (let c = 0; c < N; c++) opaque[c] = solid[c];

// Zug auf Gleis 1 – wird erst nach dem Bau der Halle eingetragen, damit Gleis und Decke darunter bestehen bleiben
export const TRAIN = { x0: 40, x1: 75, z0: 31, z1: 33, open: [[48, 49], [66, 67]] };
export function placeTrain() {
  const T = TRAIN;
  for (let z = T.z0; z <= T.z1; z++) for (let x = T.x0; x <= T.x1; x++) { const c = I(x, z); fy[c] = 0; cy[c] = 2.35; zone[c] = Z.train; }
  for (let x = T.x0; x <= T.x1; x++) { edgeS[I(x, T.z0 - 1)] = 1; edgeS[I(x, T.z1)] = T.open.some(o => o.includes(x)) ? 0 : 1; }
  for (let z = T.z0; z <= T.z1; z++) { edgeE[I(T.x0 - 1, z)] = 1; edgeE[I(T.x1, z)] = 1; }
  for (const z of [31, 33]) edgeE[I(57, z)] = 1;
}
export const GATE_X = 118;
export function setGate(shut) { for (let z = 37; z <= 41; z++) edgeE[I(GATE_X, z)] = shut ? 1 : 0; }
setGate(true);
for (let x = 86; x <= 97; x++) { edgeS[I(x, 37)] = 1; edgeS[I(x, 39)] = 1; }

export const cellAt = (x, z) => { const a = Math.floor(x), b = Math.floor(z); return inside(a, b) ? I(a, b) : -1; };
export function floorAt(x, z) { const c = cellAt(x, z); if (c < 0 || solid[c]) return 0; return fy[c] + gx[c] * (x - Math.floor(x) - .5) + gz[c] * (z - Math.floor(z) - .5); }
export const zoneAt = (x, z) => { const c = cellAt(x, z); return c < 0 ? 0 : zone[c]; };

// --- Kollision: Kreis gegen Zellen, dünne Kanten und Möbelkästen
const buckets = new Map(), bk = (x, z) => (x >> 2) * 1000 + (z >> 2);
export function addBox(b) { // {x0,z0,x1,z1,y0,y1}
  b.on = b.on !== false;
  for (let i = Math.floor(b.x0 - .5) >> 2; i <= Math.floor(b.x1 + .5) >> 2; i++) for (let j = Math.floor(b.z0 - .5) >> 2; j <= Math.floor(b.z1 + .5) >> 2; j++) { const k = i * 1000 + j; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(b); }
  if (b.nav !== false) for (let z = Math.floor(b.z0); z <= Math.floor(b.z1 - .01); z++) for (let x = Math.floor(b.x0); x <= Math.floor(b.x1 - .01); x++) if (inside(x, z)) {
    const ox = Math.min(b.x1, x + 1) - Math.max(b.x0, x), oz = Math.min(b.z1, z + 1) - Math.max(b.z0, z); if (ox * oz > .22) navOff[I(x, z)] = 1; if (b.tall && ox * oz > .7) opaque[I(x, z)] = 1;
  }
  return b;
}
const out = { x: 0, z: 0, hit: false, ledge: null };
function push(x0, z0, x1, z1, r) {
  const px = Math.max(x0, Math.min(out.x, x1)), pz = Math.max(z0, Math.min(out.z, z1)); let dx = out.x - px, dz = out.z - pz; const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; out.x += dx * k; out.z += dz * k; }
  else { const a = out.x - x0, b = x1 - out.x, c = out.z - z0, d = z1 - out.z, m = Math.min(a, b, c, d); if (m === a) out.x = x0 - r; else if (m === b) out.x = x1 + r; else if (m === c) out.z = z0 - r; else out.z = z1 + r; }
  return out.hit = true;
}
export function collide(x, z, y, r) {
  out.x = x; out.z = z; out.hit = false; out.ledge = null;
  for (let it = 0; it < 3; it++) {
    const cx = Math.floor(out.x), cz = Math.floor(out.z);
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      if (!inside(i, j)) { push(i, j, i + 1, j + 1, r); continue; }
      const c = I(i, j);
      if (solid[c]) push(i, j, i + 1, j + 1, r);
      else { const nx = Math.max(i + .02, Math.min(out.x, i + .98)), nz = Math.max(j + .02, Math.min(out.z, j + .98)), f = fy[c] + gx[c] * (nx - i - .5) + gz[c] * (nz - j - .5); if (f - y > .5 && push(i, j, i + 1, j + 1, r * .8) && f - y < 1.2) out.ledge = f; }
      if (edgeE[c]) push(i + .94, j, i + 1.06, j + 1, r);
      if (edgeS[c]) push(i, j + .94, i + 1, j + 1.06, r);
    }
    const l = buckets.get(bk(Math.floor(out.x), Math.floor(out.z)));
    if (l) for (const b of l) if (b.on && b.y0 < y + 1.5 && b.y1 > y + .3) push(b.x0, b.z0, b.x1, b.z1, r);
  }
  return out;
}
export const doorAt = new Map();   // Zelle -> Türobjekt

// --- Sichtlinie über das Raster
export function sight(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d * 5); let last = -1;
  for (let i = 1; i < n; i++) { const t = i / n, c = cellAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (c === last) continue; last = c; if (c < 0 || opaque[c]) return false; const dr = doorAt.get(c); if (dr && dr.open < .4) return false; }
  return true;
}

// --- Wegfindung: Entfernungsfeld vom Ziel aus, der Weg folgt dem Gefälle
const walk = c => !solid[c] && !navOff[c];
function pass(a, b, dx, dz) { if (dx === 1 && edgeE[a] || dx === -1 && edgeE[b] || dz === 1 && edgeS[a] || dz === -1 && edgeS[b]) return 0; if (jam[a] & (dx === 1 ? 1 : dx === -1 ? 2 : dz === 1 ? 4 : 8)) return 0; const d = Math.abs(fy[a] - fy[b]); return d < .6 ? 1 : d < 1.3 ? 4 : 0; }
const heapC = new Int32Array(N * 6), heapD = new Float32Array(N * 6);
const wallCost = new Float32Array(N), jam = new Uint8Array(N);
// Läuft jeden Übergang einmal mit echter Kollision ab: Möbel, die nur einen Teil der Zelle füllen, sperren sonst den Weg, ohne dass die Wegsuche es weiß
function findJams() {
  const r = .3, D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let c = 0; c < N; c++) { if (!walk(c)) continue; const cx = c % W, cz = (c / W) | 0;
    D.forEach(([dx, dz], k) => { if (!inside(cx + dx, cz + dz)) return; const e = c + dx + dz * W; if (!walk(e) || pass(c, e, dx, dz) !== 1) return; const x1 = cx + dx + .5, z1 = cz + dz + .5; let x = cx + .5, z = cz + .5; for (let i = 0; i < 30; i++) { const q = collide(x + dx * .06, z + dz * .06, floorAt(x, z), r); x = q.x; z = q.z; if ((x - x1) * dx + (z - z1) * dz > -.05) return; } if ((x - x1) * dx + (z - z1) * dz < -.3) jam[c] |= 1 << k; });
  }
}
export function finishNav(start, doorBoxes) {
  setGate(false); const was = doorBoxes.map(b => b.on); for (const b of doorBoxes) b.on = false; findJams(); doorBoxes.forEach((b, i) => { b.on = was[i]; });
  const f = field(...start); for (let c = 0; c < N; c++) if (walk(c) && f[c] > 1e8) navOff[c] = 1; // Zellen, in die niemand mehr kommt
  for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const c = I(x, z); let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!walk(c + i + j * W)) s++; wallCost[c] = s * .06; }
  setGate(true);
}
export function field(x, z, arr = new Float32Array(N)) {
  arr.fill(1e9); let s = cellAt(x, z); if (s < 0) return arr; if (!walk(s)) s = nearestWalk(x, z); if (s < 0) return arr;
  let n = 0; const up = (c, d) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (heapD[p] <= d) break; heapC[i] = heapC[p]; heapD[i] = heapD[p]; i = p; } heapC[i] = c; heapD[i] = d; };
  arr[s] = 0; up(s, 0);
  while (n) {
    const c = heapC[0], d = heapD[0]; n--; if (n) { const lc = heapC[n], ld = heapD[n]; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && heapD[k + 1] < heapD[k]) k++; if (heapD[k] >= ld) break; heapC[i] = heapC[k]; heapD[i] = heapD[k]; i = k; } heapC[i] = lc; heapD[i] = ld; }
    if (d > arr[c]) continue;
    const cx = c % W, cz = (c / W) | 0;
    for (let q = 0; q < 4; q++) { const dx = q === 0 ? 1 : q === 1 ? -1 : 0, dz = q === 2 ? 1 : q === 3 ? -1 : 0; if (!inside(cx + dx, cz + dz)) continue; const e = c + dx + dz * W; if (!walk(e)) continue; const k = pass(c, e, dx, dz); if (!k) continue; const nd = d + k + wallCost[e]; if (nd < arr[e] - 1e-4) { arr[e] = nd; up(e, nd); } }
  }
  return arr;
}
export function nearestWalk(x, z) { let best = -1, bd = 1e9; const a = Math.floor(x), b = Math.floor(z); for (let j = b - 3; j <= b + 3; j++) for (let i = a - 3; i <= a + 3; i++) if (inside(i, j) && walk(I(i, j))) { const d = (i + .5 - x) ** 2 + (j + .5 - z) ** 2; if (d < bd) { bd = d; best = I(i, j); } } return best; }
export function pathFrom(x, z, f, max = 400) {
  let c = cellAt(x, z); if (c < 0 || !walk(c)) c = nearestWalk(x, z); const p = []; if (c < 0 || f[c] > 1e8) return p;
  while (f[c] > 0 && p.length < max) { const cx = c % W, cz = (c / W) | 0; let b = -1, bd = f[c]; for (let q = 0; q < 4; q++) { const dx = q === 0 ? 1 : q === 1 ? -1 : 0, dz = q === 2 ? 1 : q === 3 ? -1 : 0; if (!inside(cx + dx, cz + dz)) continue; const e = c + dx + dz * W; if (f[e] < bd && pass(c, e, dx, dz)) { bd = f[e]; b = e; } } if (b < 0) break; c = b; p.push(c); }
  return p;
}
export function walkLine(x0, z0, x1, z1) { // freie gerade Strecke für breite Figuren
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d * 4), nx = -(z1 - z0) / (d || 1) * .32, nz = (x1 - x0) / (d || 1) * .32; let y = floorAt(x0, z0);
  for (const s of [-1, 1]) { let last = cellAt(x0 + nx * s, z0 + nz * s); for (let i = 1; i <= n; i++) { const t = i / n, c = cellAt(x0 + (x1 - x0) * t + nx * s, z0 + (z1 - z0) * t + nz * s); if (c < 0 || !walk(c)) return false; if (c !== last) { const dx = c % W - last % W, dz = ((c / W) | 0) - ((last / W) | 0); if (Math.abs(dx) + Math.abs(dz) !== 1 || pass(last, c, dx, dz) !== 1) return false; last = c; } } }
  return true;
}
