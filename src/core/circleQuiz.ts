import {
  KeyQuality,
  KeyRef,
  describeAccidentals,
  getKeyAccidentals,
  getKeyChords,
  getKeyName,
  getKeyScaleNotes,
  getKeyShortName,
  getKeyTonicName,
  getNeighbourKeys,
  getRelativeKey,
  keyFromAccidentals,
  wrapIndex,
} from './circleOfFifths';

// ============================================================================
// CIRCLE OF FIFTHS QUIZ: pure question generator
// ============================================================================

export type CircleQuizType = 'signature' | 'relative' | 'neighbours' | 'scaleNotes' | 'chords';

export const CIRCLE_QUIZ_TYPES: readonly { id: CircleQuizType; label: string; hint: string }[] = [
  { id: 'signature', label: 'Key signatures', hint: 'How many sharps or flats?' },
  { id: 'relative', label: 'Relative keys', hint: 'C major ↔ A minor' },
  { id: 'neighbours', label: 'Neighbours', hint: 'A fifth up or down' },
  { id: 'scaleNotes', label: 'Scale notes', hint: 'Fill the gap in the scale' },
  { id: 'chords', label: 'Chords in a key', hint: 'What is the V in D major?' },
];

export interface CircleQuizQuestion {
  /** Stable text id, used to avoid asking the same question twice in a row */
  id: string;
  type: CircleQuizType;
  prompt: string;
  /** Optional second line, e.g. the scale with a gap */
  detail?: string;
  options: string[];
  answerIndex: number;
  /** Keys to highlight on the circle when the answer is revealed */
  focus: KeyRef[];
  /** Shown after answering */
  explanation: string;
}

export type Rng = () => number;

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Correct answer plus up to 3 distinct distractors, shuffled. */
function buildOptions(
  correct: string,
  distractors: readonly string[],
  rng: Rng,
  count = 4,
  keepOrder = false
): { options: string[]; answerIndex: number } {
  const unique = Array.from(new Set(distractors.filter((d) => d !== correct)));
  const chosen = [correct, ...shuffle(unique, rng).slice(0, count - 1)];
  const options = keepOrder ? chosen : shuffle(chosen, rng);
  return { options, answerIndex: options.indexOf(correct) };
}

function randomKey(rng: Rng, quality?: KeyQuality): KeyRef {
  const index = Math.floor(rng() * 12) % 12;
  const q = quality ?? (rng() < 0.5 ? 'major' : 'minor');
  return index === 6 ? { index, quality: q, preferFlats: rng() < 0.5 } : { index, quality: q };
}

function signatureQuestion(rng: Rng): CircleQuizQuestion {
  const key = randomKey(rng);
  const acc = getKeyAccidentals(key);
  const sigText = describeAccidentals(acc);

  if (rng() < 0.5) {
    // Key -> number of accidentals
    const near = [acc - 1, acc + 1, acc - 2, acc + 2, -acc].filter(
      (a) => a >= -6 && a <= 6 && a !== acc
    );
    const { options, answerIndex } = buildOptions(sigText, near.map(describeAccidentals), rng);
    return {
      id: `signature:count:${getKeyName(key)}`,
      type: 'signature',
      prompt: `How many sharps or flats does ${getKeyName(key)} have?`,
      options,
      answerIndex,
      focus: [key],
      explanation: `${getKeyName(key)} has ${sigText}.`,
    };
  }

  // Number of accidentals -> key
  const near = [-acc, acc - 1, acc + 1, acc - 2, acc + 2]
    .filter((a) => a >= -6 && a <= 6 && a !== acc)
    .map((a) => getKeyShortName(keyFromAccidentals(a, key.quality)));
  const { options, answerIndex } = buildOptions(getKeyShortName(key), near, rng);
  return {
    id: `signature:key:${key.quality}:${acc}`,
    type: 'signature',
    prompt: `Which ${key.quality} key has ${sigText}?`,
    options,
    answerIndex,
    focus: [key],
    explanation: `${getKeyName(key)} has ${sigText}.`,
  };
}

function relativeQuestion(rng: Rng): CircleQuizQuestion {
  const key = randomKey(rng);
  const rel = getRelativeKey(key);
  const { fifthUp, fifthDown } = getNeighbourKeys(rel);
  // The parallel key (same tonic, other quality) is the classic mix-up
  const tonic = getKeyTonicName(key);
  const parallel = key.quality === 'major' ? `${tonic}m` : tonic;
  const { options, answerIndex } = buildOptions(
    getKeyShortName(rel),
    [parallel, getKeyShortName(fifthUp), getKeyShortName(fifthDown)],
    rng
  );
  const relWord = key.quality === 'major' ? 'relative minor' : 'relative major';
  return {
    id: `relative:${getKeyName(key)}`,
    type: 'relative',
    prompt: `What is the ${relWord} of ${getKeyName(key)}?`,
    options,
    answerIndex,
    focus: [key, rel],
    explanation: `${getKeyName(rel)} shares the key signature of ${getKeyName(key)} (${describeAccidentals(
      getKeyAccidentals(key)
    )}).`,
  };
}

function neighboursQuestion(rng: Rng): CircleQuizQuestion {
  const key = randomKey(rng);
  const { fifthUp, fifthDown } = getNeighbourKeys(key);
  const up = rng() < 0.5;
  const target = up ? fifthUp : fifthDown;
  const other = up ? fifthDown : fifthUp;
  const twoSteps: KeyRef = { index: wrapIndex(key.index + (up ? 2 : -2)), quality: key.quality };
  const { options, answerIndex } = buildOptions(
    getKeyShortName(target),
    [getKeyShortName(other), getKeyShortName(twoSteps), getKeyShortName(getRelativeKey(target))],
    rng
  );
  const direction = up
    ? 'a fifth above (one step clockwise)'
    : 'a fifth below (one step counter-clockwise)';
  return {
    id: `neighbours:${up ? 'up' : 'down'}:${getKeyName(key)}`,
    type: 'neighbours',
    prompt: `Which key is ${direction} from ${getKeyName(key)}?`,
    options,
    answerIndex,
    focus: [key, target],
    explanation: up
      ? `${getKeyName(target)} is a fifth above ${getKeyName(key)} and has one more sharp (or one flat less).`
      : `${getKeyName(target)} is a fifth below ${getKeyName(key)} and has one more flat (or one sharp less).`,
  };
}

function scaleNotesQuestion(rng: Rng): CircleQuizQuestion {
  const key = randomKey(rng);
  const notes = getKeyScaleNotes(key);
  const gap = 1 + (Math.floor(rng() * 6) % 6); // never the tonic, it's in the key's name
  const correct = notes[gap];
  const letter = correct.charAt(0);
  const variants = [`${letter}b`, letter, `${letter}#`];
  if (!variants.includes(correct)) variants.push(correct); // double sharps/flats don't occur here
  const shown = notes.map((n, i) => (i === gap ? '__' : n)).join('  ');
  return {
    id: `scaleNotes:${getKeyName(key)}:${gap}`,
    type: 'scaleNotes',
    prompt: `Fill the gap in ${getKeyName(key)}:`,
    detail: shown,
    options: variants,
    answerIndex: variants.indexOf(correct),
    focus: [key],
    explanation: `${getKeyName(key)}: ${notes.join(' ')}`,
  };
}

function chordsQuestion(rng: Rng): CircleQuizQuestion {
  const key = randomKey(rng);
  const chords = getKeyChords(key);
  const degree = 1 + (Math.floor(rng() * 6) % 6);
  const chord = chords[degree];
  const root = chord.name.replace(/(m|°)$/, '');
  const otherQualities = [root, `${root}m`, `${root}°`].filter((n) => n !== chord.name);
  const neighbourChord = getKeyChords(getNeighbourKeys(key).fifthUp)[degree].name;
  const distractors = [
    ...otherQualities,
    chords[(degree + 1) % 7].name,
    chords[(degree + 6) % 7].name,
    neighbourChord,
  ];
  const { options, answerIndex } = buildOptions(chord.name, distractors, rng);
  return {
    id: `chords:${getKeyName(key)}:${degree}`,
    type: 'chords',
    prompt: `What is the ${chord.roman} chord in ${getKeyName(key)}?`,
    options,
    answerIndex,
    focus: [key],
    explanation: `${getKeyName(key)}: ${chords.map((c) => `${c.roman} ${c.name}`).join(' · ')}`,
  };
}

const GENERATORS: Record<CircleQuizType, (rng: Rng) => CircleQuizQuestion> = {
  signature: signatureQuestion,
  relative: relativeQuestion,
  neighbours: neighboursQuestion,
  scaleNotes: scaleNotesQuestion,
  chords: chordsQuestion,
};

/**
 * Generates one question of a random type from `types`. Tries not to repeat `previousId`.
 */
export function generateCircleQuestion(
  types: readonly CircleQuizType[],
  rng: Rng = Math.random,
  previousId?: string
): CircleQuizQuestion {
  const pool = types.length > 0 ? types : CIRCLE_QUIZ_TYPES.map((t) => t.id);
  let question = GENERATORS[pick(pool, rng)](rng);
  for (let tries = 0; tries < 5 && question.id === previousId; tries++) {
    question = GENERATORS[pick(pool, rng)](rng);
  }
  return question;
}
