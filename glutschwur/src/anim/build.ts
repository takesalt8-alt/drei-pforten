import { flip, I, make, type Clip, type Ease, type Key, type Pose, type PoseSpec } from './pose';

/** [Zeit, Änderung gegenüber der vorigen Haltung | 'S' für Grundhaltung, Kurve] */
export type Row = [number, PoseSpec | 'S', Ease?];
export type ClipSet = Record<string, Clip>;

export function clip(base: Pose, rows: Row[], opt: Partial<Clip> = {}): Clip {
  let prev = base;
  const keys: Key[] = rows.map(([t, spec, e]) => { prev = spec === 'S' ? base : make(prev, spec); return { t, p: prev, e: e ?? 'io' }; });
  if (keys[0].t > 0) keys.unshift({ t: 0, p: base, e: 'lin' });
  return { keys, ...opt };
}
/** Angriff: Zeit als Phase. 1 = Einschlag, 2 = Ende der aktiven Frames, 3 = wieder bereit */
export const move = (base: Pose, rows: Row[], blend = 2): Clip => clip(base, rows, { phased: true, blend });

/** Zerlegt eine Haltung wieder in eine Beschreibung, um in ihr zu enden */
export function sp(p: Pose): PoseSpec {
  const g = (o: number, n: number) => Array.from(p.slice(o, o + n));
  return { h: g(I.h, 3), H: g(I.H, 3), C: g(I.C, 3), N: g(I.N, 3), L: g(I.L, 5), R: g(I.R, 5), l: g(I.l, 6), r: g(I.r, 6), T: p[I.T], oL: p[I.oL], oR: p[I.oR], pt: p[I.pt] };
}
/** Haltung zur anderen Seite gewandt */
export const turned = (base: Pose, spec: PoseSpec = {}): PoseSpec => sp(flip(make(base, spec)));
/** Rückenlage am Ende eines Sturzes, Ausgangspunkt für eigene K.o.-Bewegungen */
export const LYING: PoseSpec = { h: [0, 0.15, 0], H: [50, 0, 0], C: [55, 4, 0], N: [58, 8, 0], L: [-0.12, 0.66, -0.42, 0, 0], R: [-0.1, 0.6, 0.5, 0, 0], l: [0.06, -0.62, -0.14, 0, 0, 0], r: [0.08, -0.55, 0.16, 0, 0, 0], T: 88, oL: 1, oR: 1, pt: 0 };

export interface Style {
  S: PoseSpec; CR: PoseSpec; A: PoseSpec;
  /** Laufen: Ticks je Zyklus vor/zurück, Schritthöhe, Wippen */
  walk: { f: number; b: number; lift: number; bob: number; sway: number };
  speedF: number; speedB: number;
  /** Stärke der Trefferreaktion */
  hurt: number;
}

/** Schrittfolge passend zur Geschwindigkeit, damit die Füße nicht rutschen */
function walk(S: Pose, ticks: number, speed: number, dir: number, st: Style): Clip {
  const amp = (speed * ticks) / 60 / 4, n = 8, keys: Key[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = S.slice();
    const foot = (o: number, ph: number) => {
      const q = (u + ph) % 1;
      if (q < 0.5) p[o] += dir * amp * (1 - 4 * q); // steht und wandert unter dem Körper zurück
      else { const w = (q - 0.5) * 2; p[o] += dir * amp * (-1 + 2 * (w * w * (3 - 2 * w))); p[o + 1] = Math.sin(w * Math.PI) * st.walk.lift; p[o + 3] += Math.sin(w * Math.PI) * 22; }
    };
    foot(22, 0); foot(28, 0.5);
    p[1] += Math.cos(u * Math.PI * 4) * -st.walk.bob;
    p[3] += Math.sin(u * Math.PI * 2) * st.walk.sway; p[6] -= Math.sin(u * Math.PI * 2) * st.walk.sway * 0.7;
    p[12] += Math.sin(u * Math.PI * 2) * 0.03; p[17] -= Math.sin(u * Math.PI * 2) * 0.03;
    p[4] += dir * 3; p[7] += dir * 2;
    keys.push({ t: u * ticks, p, e: 'lin' });
  }
  return { keys, loop: ticks, blend: 5 };
}

/** Gemeinsames Gerüst: Fortbewegung, Block, Treffer, Sturz. Jede Figur überschreibt daraus, was sie anders macht. */
export function basics(st: Style): { S: Pose; CR: Pose; A: Pose; set: ClipSet } {
  const S = make(null, st.S), CR = make(null, st.CR), A = make(null, st.A), k = st.hurt;
  const c = (rows: Row[], o: Partial<Clip> = {}) => clip(S, rows, o);
  const add = (p: Pose, spec: PoseSpec): PoseSpec => {
    // Relative Änderung: Werte in spec werden auf die Haltung addiert
    const q = make(null, spec), out: PoseSpec = {};
    const map: [keyof PoseSpec, number][] = [['h', 0], ['H', 3], ['C', 6], ['N', 9], ['L', 12], ['R', 17], ['l', 22], ['r', 28]];
    for (const [n, o] of map) if (spec[n]) (out as Record<string, number[]>)[n] = (spec[n] as number[]).map((_, i) => p[o + i] + q[o + i]);
    for (const n of ['T', 'oL', 'oR', 'pt'] as const) if (spec[n] !== undefined) out[n] = spec[n];
    return out;
  };
  const set: ClipSet = {
    walkF: walk(S, st.walk.f, st.speedF, 1, st),
    walkB: walk(S, st.walk.b, st.speedB, -1, st),
    crouch: clip(CR, [[0, {}]], { blend: 5 }),
    prejump: c([[0, 'S'], [4, add(S, { h: [0, -0.2, 0], H: [0, 14], C: [0, 18], L: [-0.2, -0.35, 0], R: [-0.25, -0.3, 0.05] }), 'out']], { blend: 1 }),
    rise: clip(A, [[0, { h: [0, 1.02, 0], l: [0.2, 0.2, -0.1, 45, 10], r: [-0.22, 0.02, 0.1, 50, 40], L: [0.35, 1.6, -0.15], R: [0.05, 1.55, 0.3] }]], { blend: 4 }),
    air: clip(A, [[0, {}]], { blend: 9 }),
    fall: clip(A, [[0, { l: [0.24, 0.16, -0.1, 25, 10], r: [-0.18, 0.1, 0.12, 30, 45], L: [0.42, 1.5, -0.25], R: [0.0, 1.45, 0.4] }]], { blend: 9 }),
    land: c([[0, add(S, { h: [0, -0.3, 0], H: [0, 16], C: [0, 22], L: [0.02, -0.3, 0], R: [0.02, -0.28, 0] })], [9, 'S', 'out']], { blend: 2 }),
    dashF: c([[0, add(S, { h: [0.08, -0.1, 0], H: [-10, 16], C: [-8, 22] })], [5, add(S, { h: [0.14, -0.08, 0], H: [-12, 18], C: [-10, 26], l: [0.24, 0.1, 0, 20], r: [-0.1, 0.06, 0, 40] }), 'out'], [11, add(S, { h: [0.06, -0.12, 0], H: [-4, 12], C: [-4, 14], l: [0.12, 0, 0], r: [0.16, 0.05, 0, 20] })], [17, 'S']], { blend: 2 }),
    dashB: c([[0, add(S, { h: [-0.06, -0.12, 0], H: [6, 4], C: [4, -2] })], [6, add(S, { h: [-0.1, 0.02, 0], H: [8, -8], C: [6, -10], l: [0.12, 0.12, 0, 20], r: [-0.14, 0.12, 0, 30] }), 'out'], [13, add(S, { h: [-0.04, -0.14, 0], H: [0, 10], C: [0, 12], l: [-0.02, 0, 0], r: [-0.12, 0, 0] })], [20, 'S']], { blend: 2 }),
    blockHigh: c([[0, add(S, { h: [-0.05, -0.05, 0], C: [-14, 6], H: [-6, 4], N: [4, 14] })]], { blend: 2 }),
    blockLow: clip(CR, [[0, {}]], { blend: 2 }),
    hitHigh: c([[0, 'S'], [3, add(S, { h: [-0.1 * k, -0.03, 0], C: [26 * k, -24 * k, 6], H: [8, -8], N: [30 * k, -34 * k, 12], L: [-0.12, 0.05, -0.12], R: [-0.16, -0.05, 0.16] }), 'snap'], [10, add(S, { h: [-0.12 * k, -0.06, 0], C: [18, -10, 2], N: [16, -10, 4], L: [-0.1, -0.08, -0.05], R: [-0.1, -0.1, 0.08] })], [22, 'S']], { blend: 1 }),
    hitBody: c([[0, 'S'], [3, add(S, { h: [-0.16 * k, -0.1, 0], H: [4, 12], C: [-6, 38 * k, 0], N: [0, 30 * k, 0], L: [-0.12, -0.3, 0.06], R: [0.04, -0.28, -0.08] }), 'snap'], [11, add(S, { h: [-0.12 * k, -0.12, 0], H: [2, 12], C: [-4, 28, 0], N: [0, 14, 0], L: [-0.1, -0.24, 0.05], R: [0.02, -0.24, -0.05] })], [23, 'S']], { blend: 1 }),
    hitLegs: c([[0, 'S'], [3, add(S, { h: [-0.04, -0.16, 0], H: [-10, 16, -8], C: [-6, 26, 10], N: [0, 10, 6], l: [-0.14, 0.1, 0, 20], L: [0.02, -0.12, -0.1], R: [0, -0.1, 0.1] }), 'snap'], [11, add(S, { h: [-0.04, -0.12, 0], C: [0, 18, 4], l: [-0.06, 0, 0] })], [22, 'S']], { blend: 1 }),
    hitCrouch: clip(CR, [[0, 'S'], [3, add(CR, { h: [-0.1, 0.02, 0], C: [16, -20, 4], N: [16, -26, 8], L: [-0.14, 0, -0.1], R: [-0.12, 0, 0.12] }), 'snap'], [20, 'S']], { blend: 1 }),
    guardHigh: c([[0, add(S, { h: [-0.08, -0.07, 0], C: [-12, 4], H: [-4, 2], N: [6, 18], L: [-0.06, 0.12, 0], R: [0.1, 0.16, -0.06] })], [12, add(S, { h: [-0.05, -0.05, 0], C: [-14, 6], H: [-6, 4], N: [4, 14], L: [0, 0.14, 0], R: [0.14, 0.18, -0.06] })]], { blend: 1 }),
    launchUp: c([[0, { h: [0, 0.95, 0], H: [40, -10], C: [45, -28], N: [40, -40], L: [0.2, 1.75, -0.3], R: [-0.05, 1.8, 0.4], l: [0.45, 0.45, -0.1], r: [0.35, 0.3, 0.15], T: 34, oL: 1, oR: 1 }]], { blend: 4 }),
    launchFall: c([[0, { h: [0, 0.75, 0], H: [40, 10], C: [45, 6], N: [40, 14], L: [0.25, 1.5, -0.45], R: [-0.1, 1.5, 0.55], l: [0.3, 0.12, -0.12], r: [0.2, 0.1, 0.16], T: 74, oL: 1, oR: 1 }]], { blend: 12 }),
    down: c([[0, { h: [0, 0.2, 0], H: [50, 0], C: [55, 4], N: [50, 14], L: [-0.12, 0.66, -0.42], R: [-0.1, 0.6, 0.5], l: [0.12, -0.58, -0.14], r: [0.08, -0.55, 0.16], T: 88, oL: 1, oR: 1 }], [5, { h: [0, 0.27, 0], l: [0.2, -0.5, -0.14] }, 'out'], [11, { h: [0, 0.15, 0], l: [0.06, -0.62, -0.14] }, 'in'], [40, { N: [60, 6] }]], { blend: 3 }),
    getup: c([[0, { h: [0, 0.16, 0], H: [50, 0], C: [55, 4], N: [50, 14], L: [-0.12, 0.66, -0.42], R: [-0.1, 0.6, 0.5], l: [0.08, -0.6, -0.14], r: [0.08, -0.55, 0.16], T: 88, oL: 1, oR: 1 }], [9, { h: [-0.1, 0.34, 0], H: [30, 20], C: [30, 34], N: [15, 20], L: [0.2, 0.45, -0.2], R: [-0.42, 0.05, 0.25], l: [0.3, 0, -0.12, 0, 10], r: [0.02, 0, 0.18, 45, 50], T: 0 }], [16, { h: [0, 0.6, 0], H: [35, 22], C: [40, 30], N: [12, 10], L: [0.4, 0.95, -0.08], R: [0.1, 0.8, 0.22], r: [-0.26, 0, 0.14, 30, 50], oL: 0, oR: 0 }], [24, 'S']], { blend: 2 }),
    dizzy: c([[0, { h: [-0.02, 0.84, 0], H: [40, 6, 4], C: [46, 20, 8], N: [40, 34, 14], L: [0.12, 0.9, -0.24], R: [-0.02, 0.84, 0.3], oL: 1, oR: 1 }], [34, { h: [0.05, 0.82, 0.03], H: [36, 10, -4], C: [40, 26, -9], N: [30, 38, -16], L: [0.2, 0.86, -0.22], R: [0.08, 0.82, 0.3] }], [68, { h: [-0.02, 0.84, 0], H: [40, 6, 4], C: [46, 20, 8], N: [40, 34, 14], L: [0.12, 0.9, -0.24], R: [-0.02, 0.84, 0.3] }]], { loop: 68, blend: 14 }),
    heldNeck: c([[0, add(S, { h: [0, 0.02, 0], C: [10, -10], N: [10, -20], L: [0.05, 0.1, 0], R: [0.2, 0.15, -0.1] })]], { blend: 4 }),
    heldBody: c([[0, add(S, { h: [0, -0.02, 0], C: [20, -26], N: [20, -34], L: [-0.2, -0.1, -0.25], R: [-0.25, -0.1, 0.25] })]], { blend: 5 }),
    heldOver: c([[0, { h: [0, 0.9, 0], H: [40, -14], C: [44, -30], N: [40, -36], L: [0.1, 1.75, -0.35], R: [-0.1, 1.75, 0.42], l: [0.35, 0.3, -0.12], r: [0.1, 0.15, 0.16], oL: 1, oR: 1 }]], { blend: 6 }),
    heldAir: c([[0, { h: [0, 0.95, 0], H: [60, -10], C: [64, -26], N: [60, -40, 6], L: [0.3, 1.35, -0.42], R: [-0.4, 1.4, 0.35], l: [0.14, 0.14, -0.1], r: [-0.18, 0.1, 0.12], oL: 1, oR: 1 }], [7, { C: [70, -32], N: [66, -46, -6], L: [0.35, 1.5, -0.4], R: [-0.42, 1.52, 0.3], l: [0.2, 0.22, -0.1] }], [14, { C: [64, -26], N: [60, -40, 6], L: [0.3, 1.35, -0.42], R: [-0.4, 1.4, 0.35], l: [0.14, 0.14, -0.1] }]], { loop: 14, blend: 6 }),
    castShock: c([[0, { h: [-0.05, 0.88, 0], H: [40, -4], C: [48, -14], N: [20, 10], L: [0.4, 1.3, -0.2], R: [0.2, 1.3, 0.35], l: [0.28, 0, -0.1, 0, 12], r: [-0.28, 0, 0.14, 10, 58], oL: 1, oR: 1 }], [40, { C: [55, -28], N: [50, -36], L: [0.35, 1.85, -0.35], R: [-0.1, 1.9, 0.45] }]], { blend: 10 }),
    castFrozen: c([[0, { h: [-0.05, 0.88, 0], H: [40, -4], C: [55, -28], N: [50, -36], L: [0.35, 1.85, -0.35], R: [-0.1, 1.9, 0.45], l: [0.28, 0, -0.1, 0, 12], r: [-0.28, 0, 0.14, 10, 58], oL: 1, oR: 1 }]], { blend: 1 }),
  };
  return { S, CR, A, set };
}
