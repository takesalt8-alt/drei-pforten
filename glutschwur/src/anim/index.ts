import type { ClipSet } from './build';
import { ilva } from './ilva';
import { varek } from './varek';

/** Animationssätze je Kämpfer-ID. Neue Figur: eigene Datei anlegen und hier eintragen. */
export const CLIPS: Record<string, () => ClipSet> = { varek, ilva };
export const LOOKS: Record<string, { eye: string }> = { varek: { eye: '#c9702a' }, ilva: { eye: '#3f93a6' } };
