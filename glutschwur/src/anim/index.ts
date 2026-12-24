import type { ClipSet } from './build';
import { brockmar } from './brockmar';
import { fennick } from './fennick';
import { ilva } from './ilva';
import { quint } from './quint';
import { tolvan } from './tolvan';
import { varek } from './varek';

/** Animationssätze je Kämpfer-ID. Neue Figur: eigene Datei anlegen und hier eintragen. */
export const CLIPS: Record<string, () => ClipSet> = { varek, ilva, brockmar, quint, fennick, tolvan };
export const LOOKS: Record<string, { eye: string }> = { varek: { eye: '#c9702a' }, ilva: { eye: '#3f93a6' }, brockmar: { eye: '#5f8f88' }, quint: { eye: '#8a62c9' }, fennick: { eye: '#7f9a2c' }, tolvan: { eye: '#8a5a22' } };
