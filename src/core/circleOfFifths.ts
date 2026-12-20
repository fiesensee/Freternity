import { PitchClass } from './models';
import { SCALE_MAP } from './constants';
import { getDiatonicScaleSpelling, getDiatonicTriads } from './musicTheory';

// ============================================================================
// CIRCLE OF FIFTHS: pure data and helpers (no UI)
// ============================================================================

export type KeyQuality = 'major' | 'minor';

/** One of the 12 positions on the circle, clockwise from C at the top. */
export interface CirclePosition {
  /** 0 = C at 12 o'clock, 1 = G, ... 11 = F */
  index: number;
  /** Sharps (positive) or flats (negative) of the key signature. Position 6 is +6 / -6. */
  accidentals: number;
  majorPitchClass: PitchClass;
  minorPitchClass: PitchClass;
}

export interface KeyRef {
  /** Position on the circle (0..11) */
  index: number;
  quality: KeyQuality;
  /**
   * Only matters at 6 o'clock: true (default) spells it Gb major / Eb minor, false spells it
   * F# major / D# minor. Everywhere else the circle decides.
   */
  preferFlats?: boolean;
}

export const SHARP_ORDER = ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'] as const;
export const FLAT_ORDER = ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'] as const;

const MAJOR_SHARP_NAMES = ['C', 'G', 'D', 'A', 'E', 'B', 'F#'];
const MAJOR_FLAT_NAMES = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'];
const MINOR_SHARP_NAMES = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#'];
const MINOR_FLAT_NAMES = ['A', 'D', 'G', 'C', 'F', 'Bb', 'Eb'];

export const CIRCLE_POSITIONS: readonly CirclePosition[] = Array.from({ length: 12 }, (_, i) => {
  const majorPitchClass = ((i * 7) % 12) as PitchClass;
  return {
    index: i,
    accidentals: i <= 6 ? i : i - 12,
    majorPitchClass,
    minorPitchClass: ((majorPitchClass + 9) % 12) as PitchClass,
  };
});

/** Normalize a circle index into 0..11. */
export function wrapIndex(index: number): number {
  return ((index % 12) + 12) % 12;
}

/**
 * Signed accidental count for a key: +n sharps, -n flats.
 * B major (5#) and Db major (5b) are the common spellings; the position at 6 o'clock is
 * F# (6#) or Gb (6b) depending on preferFlats, Gb by default.
 */
export function getKeyAccidentals(key: KeyRef): number {
  const idx = wrapIndex(key.index);
  if (idx === 6) return key.preferFlats === false ? 6 : -6;
  return idx < 6 ? idx : idx - 12;
}

/** The name of the key's tonic note, e.g. "F#" or "Eb". */
export function getKeyTonicName(key: KeyRef): string {
  const acc = getKeyAccidentals(key);
  const n = Math.abs(acc);
  if (key.quality === 'major') return acc >= 0 ? MAJOR_SHARP_NAMES[n] : MAJOR_FLAT_NAMES[n];
  return acc >= 0 ? MINOR_SHARP_NAMES[n] : MINOR_FLAT_NAMES[n];
}

/** "E minor", "Bb major" */
export function getKeyName(key: KeyRef): string {
  return `${getKeyTonicName(key)} ${key.quality}`;
}

/** Short label as written on the circle: "Bb" for major, "gm" for minor. */
export function getKeyShortName(key: KeyRef): string {
  const tonic = getKeyTonicName(key);
  return key.quality === 'major' ? tonic : `${tonic}m`;
}

export function getKeyTonicPitchClass(key: KeyRef): PitchClass {
  const pos = CIRCLE_POSITIONS[wrapIndex(key.index)];
  return key.quality === 'major' ? pos.majorPitchClass : pos.minorPitchClass;
}

/** The sharps or flats of the key signature, in order ("F#", "C#", ...). */
export function getKeySignatureNotes(key: KeyRef): string[] {
  const acc = getKeyAccidentals(key);
  return acc >= 0 ? SHARP_ORDER.slice(0, acc) : FLAT_ORDER.slice(0, -acc);
}

/** "no sharps or flats", "1 sharp", "3 flats" */
export function describeAccidentals(acc: number): string {
  if (acc === 0) return 'no sharps or flats';
  const n = Math.abs(acc);
  const kind = acc > 0 ? 'sharp' : 'flat';
  return `${n} ${kind}${n === 1 ? '' : 's'}`;
}

/** Whether the key is spelled with flats (used to spell notes and to open it in Explore). */
export function keyUsesFlats(key: KeyRef): boolean {
  return getKeyAccidentals(key) < 0;
}

/** The 7 notes of the key's scale (major or natural minor), spelled for that key. */
export function getKeyScaleNotes(key: KeyRef): string[] {
  const scale = SCALE_MAP[key.quality === 'major' ? 'ionian' : 'aeolian'];
  const root = getKeyTonicPitchClass(key);
  const spelling = getDiatonicScaleSpelling(root, scale, keyUsesFlats(key));
  return scale.semitones.map((s) => spelling[((root + s) % 12) as PitchClass]);
}

export interface KeyChord {
  roman: string;
  name: string;
  quality: 'maj' | 'min' | 'dim';
}

const CHORD_SUFFIX: Record<KeyChord['quality'], string> = { maj: '', min: 'm', dim: '°' };

/** The 7 diatonic triads of the key, e.g. G major: G, Am, Bm, C, D, Em, F#°. */
export function getKeyChords(key: KeyRef): KeyChord[] {
  const scale = SCALE_MAP[key.quality === 'major' ? 'ionian' : 'aeolian'];
  const notes = getKeyScaleNotes(key);
  return getDiatonicTriads(getKeyTonicPitchClass(key), scale).map((t) => ({
    roman: t.romanNumeral,
    name: `${notes[t.degreeIdx]}${CHORD_SUFFIX[t.chordId]}`,
    quality: t.chordId,
  }));
}

/** Relative minor of a major key, or relative major of a minor key (same position). */
export function getRelativeKey(key: KeyRef): KeyRef {
  return { ...key, quality: key.quality === 'major' ? 'minor' : 'major' };
}

/** Neighbours on the circle: one step clockwise (a fifth up) and counter-clockwise. */
export function getNeighbourKeys(key: KeyRef): { fifthUp: KeyRef; fifthDown: KeyRef } {
  return {
    fifthUp: { index: wrapIndex(key.index + 1), quality: key.quality },
    fifthDown: { index: wrapIndex(key.index - 1), quality: key.quality },
  };
}

/** The key with this many sharps (positive) or flats (negative), -6..6. */
export function keyFromAccidentals(acc: number, quality: KeyQuality): KeyRef {
  return { index: wrapIndex(acc), quality, preferFlats: acc === 6 ? false : undefined };
}

export function sameKey(a: KeyRef, b: KeyRef): boolean {
  return wrapIndex(a.index) === wrapIndex(b.index) && a.quality === b.quality;
}
