/**
 * Haltungen als Zielpunkte statt Gelenkwinkel: Hände und Füße bekommen Orte, die Rig-Lösung (IK)
 * findet Ellbogen und Knie. So landet eine Faust genau dort, wo die Hitbox sitzt.
 *
 * Raum: Kämpfer steht im Ursprung und schaut nach +X, die Kamera steht bei +Z. Meter für 1,82 m
 * Körpergröße, andere Größen skaliert das Rig. Winkel in Grad.
 * Drehung (yaw): 0 schaut zum Gegner, 90 in die Kamera. L ist die vordere, kameraferne Seite.
 */
export interface PoseSpec {
  /** Hüfte: Ort */ h?: number[];
  /** Hüfte: [yaw, vorbeugen, seitneigen] */ H?: number[];
  /** Brustkorb */ C?: number[];
  /** Kopf */ N?: number[];
  /** linke Hand [x, y, z, Ellbogenschwenk, Verdrehung] */ L?: number[];
  R?: number[];
  /** linker Fuß [x, y, z, Ferse hoch, yaw, Knieschwenk] */ l?: number[];
  r?: number[];
  /** Kippen des ganzen Körpers um die Hüfte, 90 = auf dem Rücken */ T?: number;
  /** offene Hand 0..1 */ oL?: number; oR?: number;
  /** Fußspitze strecken bei Tritten */ pt?: number;
}

export const LEN = 42;
const SLOT: Record<string, [number, number]> = {
  h: [0, 3], H: [3, 3], C: [6, 3], N: [9, 3], L: [12, 5], R: [17, 5], l: [22, 6], r: [28, 6], T: [34, 1], oL: [35, 1], oR: [36, 1], pt: [37, 1],
};
export const I = { h: 0, H: 3, C: 6, N: 9, L: 12, R: 17, l: 22, r: 28, T: 34, oL: 35, oR: 36, pt: 37 } as const;
/** Kanäle, die Vollkreise drehen dürfen */
const TURNS = [3, 6, 9, 34, 26, 32];

export type Pose = Float32Array;

export function make(base: Pose | null, spec: PoseSpec): Pose {
  const p = new Float32Array(LEN);
  if (base) p.set(base);
  for (const [k, v] of Object.entries(spec)) {
    const [o] = SLOT[k];
    if (typeof v === 'number') p[o] = v; else (v as number[]).forEach((x, i) => (p[o + i] = x));
  }
  return p;
}

export type Ease = 'lin' | 'in' | 'out' | 'io' | 'snap' | 'over';
const EASE: Record<Ease, (t: number) => number> = {
  lin: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  io: (t) => t * t * (3 - 2 * t),
  snap: (t) => 1 - (1 - t) ** 5,
  over: (t) => { const c = 1.9; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; },
};

export interface Key { t: number; p: Pose; e: Ease }
export interface Clip {
  keys: Key[];
  /** Länge in Ticks für Endlosschleifen */
  loop?: number;
  /** true: Zeit ist Phase 0..3 (Vorbereitung, aktiv, Erholung), passt sich den Framedaten an */
  phased?: boolean;
  /** Überblendung aus der vorigen Haltung in Ticks */
  blend?: number;
}

export function sampleClip(c: Clip, t: number, out: Pose) {
  const k = c.keys;
  if (c.loop) t = ((t % c.loop) + c.loop) % c.loop;
  let i = 0;
  while (i < k.length - 1 && k[i + 1].t <= t) i++;
  const a = k[i], b = k[Math.min(i + 1, k.length - 1)];
  if (a === b || t <= a.t) { out.set(a.p); return out; }
  const e = EASE[b.e]((t - a.t) / (b.t - a.t));
  for (let j = 0; j < LEN; j++) out[j] = a.p[j] + (b.p[j] - a.p[j]) * e;
  return out;
}

/** Mischt `from` nach `to`; Drehungen nehmen den kurzen Weg */
export function mix(from: Pose, to: Pose, k: number, out: Pose) {
  for (let j = 0; j < LEN; j++) out[j] = from[j] + (to[j] - from[j]) * k;
  for (const j of TURNS) {
    const d = to[j] - from[j], short = d - Math.round(d / 360) * 360;
    out[j] = to[j] - short * (1 - k);
  }
  return out;
}

/** Dieselbe Haltung, zur anderen Seite gedreht: vorn wird hinten, links und rechts tauschen */
export function flip(p: Pose, out: Pose = new Float32Array(LEN)): Pose {
  const q = p === out ? p.slice() : p;
  out.set(q);
  out[0] = -q[0];
  for (const o of [I.H, I.C, I.N]) { out[o] = 180 - q[o]; out[o + 2] = -q[o + 2]; }
  for (const [a, b, n] of [[I.L, I.R, 5], [I.l, I.r, 6]]) for (let j = 0; j < n; j++) { out[a + j] = q[b + j]; out[b + j] = q[a + j]; }
  for (const o of [I.L, I.R, I.l, I.r]) out[o] = -out[o];
  for (const o of [I.l, I.r]) out[o + 4] = 180 - out[o + 4];
  out[I.T] = -q[I.T]; out[I.oL] = q[I.oR]; out[I.oR] = q[I.oL];
  return out;
}
