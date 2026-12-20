import { describe, expect, it } from 'vitest';
import {
  CIRCLE_POSITIONS,
  KeyRef,
  getKeyAccidentals,
  getKeyChords,
  getKeyName,
  getKeyScaleNotes,
  getKeySignatureNotes,
  getNeighbourKeys,
  getRelativeKey,
  keyFromAccidentals,
} from '../../src/core/circleOfFifths';
import {
  CIRCLE_QUIZ_TYPES,
  CircleQuizType,
  generateCircleQuestion,
} from '../../src/core/circleQuiz';

/** Small deterministic PRNG so the quiz tests are repeatable */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const allKeys = (): KeyRef[] =>
  CIRCLE_POSITIONS.flatMap((p) => {
    const base: KeyRef[] = [
      { index: p.index, quality: 'major' },
      { index: p.index, quality: 'minor' },
    ];
    if (p.index === 6) {
      base.push({ index: 6, quality: 'major', preferFlats: false });
      base.push({ index: 6, quality: 'minor', preferFlats: false });
    }
    return base;
  });

describe('circleOfFifths', () => {
  it('orders the major keys clockwise in fifths from C', () => {
    const names = CIRCLE_POSITIONS.map((p) => getKeyName({ index: p.index, quality: 'major' }));
    expect(names).toEqual([
      'C major', 'G major', 'D major', 'A major', 'E major', 'B major',
      'Gb major', 'Db major', 'Ab major', 'Eb major', 'Bb major', 'F major',
    ]);
  });

  it('puts the relative minors in the inner ring', () => {
    const names = CIRCLE_POSITIONS.map((p) => getKeyName({ index: p.index, quality: 'minor' }));
    expect(names).toEqual([
      'A minor', 'E minor', 'B minor', 'F# minor', 'C# minor', 'G# minor',
      'Eb minor', 'Bb minor', 'F minor', 'C minor', 'G minor', 'D minor',
    ]);
  });

  it('spells 6 o\'clock either way', () => {
    expect(getKeyName({ index: 6, quality: 'major', preferFlats: false })).toBe('F# major');
    expect(getKeyName({ index: 6, quality: 'minor', preferFlats: false })).toBe('D# minor');
    expect(getKeyAccidentals({ index: 6, quality: 'major', preferFlats: false })).toBe(6);
    expect(getKeyAccidentals({ index: 6, quality: 'major' })).toBe(-6);
  });

  it('lists key signatures in the standard order', () => {
    expect(getKeySignatureNotes({ index: 3, quality: 'major' })).toEqual(['F#', 'C#', 'G#']);
    expect(getKeySignatureNotes({ index: 9, quality: 'major' })).toEqual(['Bb', 'Eb', 'Ab']);
    expect(getKeySignatureNotes({ index: 0, quality: 'minor' })).toEqual([]);
  });

  it('spells scale notes for the key', () => {
    expect(getKeyScaleNotes({ index: 1, quality: 'minor' })).toEqual(['E', 'F#', 'G', 'A', 'B', 'C', 'D']);
    expect(getKeyScaleNotes({ index: 6, quality: 'major' })).toEqual(['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F']);
    expect(getKeyScaleNotes({ index: 6, quality: 'major', preferFlats: false })).toEqual([
      'F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#',
    ]);
    expect(getKeyScaleNotes({ index: 9, quality: 'minor' })).toEqual(['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb']);
  });

  it('every key uses each letter once and matches its key signature', () => {
    for (const key of allKeys()) {
      const notes = getKeyScaleNotes(key);
      expect(new Set(notes.map((n) => n[0])).size).toBe(7);
      const accidentals = notes.filter((n) => n.length > 1).sort();
      expect(accidentals).toEqual([...getKeySignatureNotes(key)].sort());
    }
  });

  it('builds the diatonic chords', () => {
    const g = getKeyChords({ index: 1, quality: 'major' }).map((c) => `${c.roman} ${c.name}`);
    expect(g).toEqual(['I G', 'ii Am', 'iii Bm', 'IV C', 'V D', 'vi Em', 'vii° F#°']);
    const em = getKeyChords({ index: 1, quality: 'minor' }).map((c) => c.name);
    expect(em).toEqual(['Em', 'F#°', 'G', 'Am', 'Bm', 'C', 'D']);
  });

  it('finds relative and neighbouring keys', () => {
    expect(getKeyName(getRelativeKey({ index: 2, quality: 'major' }))).toBe('B minor');
    const { fifthUp, fifthDown } = getNeighbourKeys({ index: 0, quality: 'major' });
    expect(getKeyName(fifthUp)).toBe('G major');
    expect(getKeyName(fifthDown)).toBe('F major');
    expect(getKeyName(keyFromAccidentals(-3, 'major'))).toBe('Eb major');
    expect(getKeyName(keyFromAccidentals(6, 'minor'))).toBe('D# minor');
  });
});

describe('circleQuiz', () => {
  const types = CIRCLE_QUIZ_TYPES.map((t) => t.id);

  it.each(types)('generates well-formed %s questions', (type: CircleQuizType) => {
    const rng = seeded(42 + types.indexOf(type));
    for (let i = 0; i < 300; i++) {
      const q = generateCircleQuestion([type], rng);
      expect(q.type).toBe(type);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
      expect(q.focus.length).toBeGreaterThan(0);
    }
  });

  it('answers are actually right', () => {
    const rng = seeded(7);
    for (let i = 0; i < 300; i++) {
      const q = generateCircleQuestion(types, rng);
      const answer = q.options[q.answerIndex];
      const key = q.focus[0];
      if (q.type === 'scaleNotes') {
        const notes = getKeyScaleNotes(key);
        const gap = q.detail!.split(/\s+/).indexOf('__');
        expect(notes[gap]).toBe(answer);
      } else if (q.type === 'relative') {
        expect(q.focus[1]).toEqual(getRelativeKey(key));
      } else if (q.type === 'chords') {
        expect(getKeyChords(key).map((c) => c.name)).toContain(answer);
      }
    }
  });

  it('avoids repeating the previous question', () => {
    const rng = seeded(3);
    let prev = generateCircleQuestion(types, rng);
    for (let i = 0; i < 100; i++) {
      const q = generateCircleQuestion(types, rng, prev.id);
      expect(q.id).not.toBe(prev.id);
      prev = q;
    }
  });
});
