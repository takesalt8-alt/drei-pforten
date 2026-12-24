import type { Look } from '../render/fighterView';
import type { ClipSet } from './build';
import { brockmar } from './brockmar';
import { corvin } from './corvin';
import { fennick } from './fennick';
import { ilva } from './ilva';
import { quint } from './quint';
import { tolvan } from './tolvan';
import { varek } from './varek';

/** Animationssätze je Kämpfer-ID. Neue Figur: eigene Datei anlegen und hier eintragen. */
export const CLIPS: Record<string, () => ClipSet> = { varek, ilva, brockmar, quint, fennick, tolvan, corvin };
/** Aussehen über das Modell hinaus. `face` ist die Mitte des linken Auges in Metern. */
export const LOOKS: Record<string, Look> = {
  varek: { eye: '#c9702a', face: [0.0315, 1.743, 0.08], scalp: 0.85, jaw: 1, grime: 1, hair: '#1d1512', fur: 0.013, head: 0.9, foot: [0.86, 1, 0.8] },
  ilva: { eye: '#3f93a6', face: [0.031, 1.6095, 0.065], grime: 0.45, hair: '#1c1310', fur: 0.006 },
  brockmar: { eye: '#5f8f88', face: [0.0335, 1.923, 0.089], scalp: 0.8, jaw: 0.9, grime: 0.9, hair: '#33201a', fur: 0.013, head: 0.94, foot: [0.9, 1, 0.84] },
  quint: { eye: '#8a62c9', face: [0.031, 1.6695, 0.065], grime: 0.25, hair: '#8b8d98', fur: 0.009 },
  fennick: { eye: '#7f9a2c', face: [0.0295, 1.5845, 0.063], jaw: 0.35, grime: 0.9, hair: '#4a1f10', fur: 0.008, foot: [0.9, 1, 0.74] },
  tolvan: { eye: '#8a5a22', face: [0.0305, 1.6975, 0.072], jaw: 0.4, grime: 0.5, hair: '#77736b', fur: 0.012 },
  corvin: { eye: '#7d8a94', face: [0.0305, 1.735, 0.066], jaw: 0.45, grime: 0.3, hair: '#16120f', fur: 0.006, head: 0.97, neck: [1.14, 0.72, 1.1] },
};
