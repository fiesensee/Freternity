import { useMemo, useState, type FC } from 'react';
import {
  KeyRef,
  describeAccidentals,
  getKeyAccidentals,
  getKeyChords,
  getKeyName,
  getKeyScaleNotes,
  getKeySignatureNotes,
  getKeyTonicPitchClass,
  getNeighbourKeys,
  getRelativeKey,
  keyUsesFlats,
  wrapIndex,
} from '../../core/circleOfFifths';
import { GUITAR_6_STANDARD } from '../../core/constants';
import { projectFretboard } from '../../core/fretboardProjector';
import { FretboardViewState, NodeLabelMode } from '../../core/models';
import { useFretboardStore } from '../../store/useFretboardStore';
import { FretboardSvg } from '../fretboard';
import { CircleOfFifthsSvg, type CircleHighlight } from './CircleOfFifthsSvg';

/** Everything the circle highlights for a selected key. */
export function explorerHighlights(key: KeyRef): CircleHighlight[] {
  const { fifthUp, fifthDown } = getNeighbourKeys(key);
  const rel = getRelativeKey(key);
  const relN = getNeighbourKeys(rel);
  // The key and its neighbours, in both rings, are the six major/minor chords of the key
  return [
    { key: fifthUp, tone: 'family' },
    { key: fifthDown, tone: 'family' },
    { key: relN.fifthUp, tone: 'family' },
    { key: relN.fifthDown, tone: 'family' },
    { key: rel, tone: 'related' },
    { key, tone: 'selected' },
  ];
}

/** Board state for showing a key's scale on the neck: the scale only, whole neck. */
export function keyBoardState(key: KeyRef, labelMode: NodeLabelMode, base: FretboardViewState): FretboardViewState {
  return {
    ...base,
    labelMode,
    scaleLayer: {
      enabled: true,
      rootPitchClass: getKeyTonicPitchClass(key),
      preferFlats: keyUsesFlats(key),
      scaleId: key.quality === 'major' ? 'ionian' : 'aeolian',
    },
    targetLayer: { ...base.targetLayer, enabled: false },
    filterMask: {
      activeStrings: [1, 2, 3, 4, 5, 6],
      fretRange: { min: 0, max: GUITAR_6_STANDARD.fretCount },
      cagedOverlay: base.filterMask.cagedOverlay
        ? { ...base.filterMask.cagedOverlay, enabled: false }
        : undefined,
    },
  };
}

const KeyLink: FC<{ label: string; target: KeyRef; onSelect: (k: KeyRef) => void }> = ({
  label,
  target,
  onSelect,
}) => (
  <button
    onClick={() => onSelect(target)}
    className="flex flex-col items-start px-3 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-700 border border-slate-700 text-left transition cursor-pointer"
  >
    <span className="text-[10px] uppercase tracking-wider text-slate-400">{label}</span>
    <span className="text-sm font-semibold text-slate-100">{getKeyName(target)}</span>
  </button>
);

export const CircleExplorer: FC<{ onOpenInExplore: () => void }> = ({ onOpenInExplore }) => {
  const exploreState = useFretboardStore((s) => s.viewState);
  const setScaleLayer = useFretboardStore((s) => s.setScaleLayer);
  const setTargetLayer = useFretboardStore((s) => s.setTargetLayer);

  const [selected, setSelected] = useState<KeyRef>({ index: 0, quality: 'major' });
  const [labelMode, setLabelMode] = useState<NodeLabelMode>('NOTE_NAME');

  const select = (key: KeyRef) => {
    // At 6 o'clock, clicking again flips between F#/Gb (and D#m/Ebm)
    if (wrapIndex(key.index) === 6 && key.preferFlats === undefined) {
      const same = wrapIndex(selected.index) === 6 && selected.quality === key.quality;
      setSelected({ ...key, preferFlats: same ? selected.preferFlats === false : true });
      return;
    }
    setSelected(key);
  };

  const acc = getKeyAccidentals(selected);
  const sigNotes = getKeySignatureNotes(selected);
  const notes = getKeyScaleNotes(selected);
  const chords = getKeyChords(selected);
  const rel = getRelativeKey(selected);
  const { fifthUp, fifthDown } = getNeighbourKeys(selected);

  const matrix = useMemo(
    () => projectFretboard(keyBoardState(selected, labelMode, exploreState), GUITAR_6_STANDARD),
    [selected, labelMode, exploreState]
  );

  const openInExplore = () => {
    setScaleLayer({
      rootPitchClass: getKeyTonicPitchClass(selected),
      scaleId: selected.quality === 'major' ? 'ionian' : 'aeolian',
      preferFlats: keyUsesFlats(selected),
    });
    setTargetLayer({ enabled: false });
    onOpenInExplore();
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr] items-start">
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col items-center gap-3">
          <CircleOfFifthsSvg
            highlights={explorerHighlights(selected)}
            onSelect={select}
            centerTitle={getKeyName(selected)}
            centerSubtitle={describeAccidentals(acc)}
          />
          <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-rose-600" /> Selected key
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-500/80" /> Relative key
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-sky-700/60" /> Neighbours
            </span>
          </div>
          <p className="text-[11px] text-slate-500 text-center max-w-sm">
            Outer ring: major keys. Inner ring: their relative minors. Clockwise adds a sharp,
            counter-clockwise adds a flat.
          </p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black text-white">{getKeyName(selected)}</h2>
              <p className="text-sm text-slate-400">
                {acc === 0
                  ? 'No sharps or flats'
                  : `${describeAccidentals(acc)[0].toUpperCase()}${describeAccidentals(acc).slice(1)}: ${sigNotes.join(' ')}`}
              </p>
            </div>
            <button
              onClick={openInExplore}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer"
            >
              Open in Explore Mode →
            </button>
          </div>

          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Notes in the scale
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {notes.map((n, i) => (
                <span
                  key={`${n}-${i}`}
                  className={`min-w-10 text-center px-2.5 py-1.5 rounded-lg font-mono text-sm font-bold border ${
                    i === 0
                      ? 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                      : sigNotes.includes(n)
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  {n}
                </span>
              ))}
            </div>
          </section>

          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Chords in the key
            </h3>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {chords.map((c) => (
                <div
                  key={c.roman}
                  className="flex flex-col items-center px-1 py-1.5 rounded-lg bg-slate-800/70 border border-slate-700"
                >
                  <span className="text-[10px] font-mono text-slate-400">{c.roman}</span>
                  <span className="text-sm font-bold text-slate-100">{c.name}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              The six highlighted wedges on the circle are the major and minor chords of this key.
            </p>
          </section>

          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Related keys
            </h3>
            <div className="flex flex-wrap gap-2">
              <KeyLink
                label={selected.quality === 'major' ? 'Relative minor' : 'Relative major'}
                target={rel}
                onSelect={setSelected}
              />
              <KeyLink label="A fifth up (+1 ♯)" target={fifthUp} onSelect={setSelected} />
              <KeyLink label="A fifth down (+1 ♭)" target={fifthDown} onSelect={setSelected} />
            </div>
          </section>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {getKeyName(selected)} on the fretboard
          </span>
          <div className="flex items-center gap-1 bg-slate-950/60 border border-slate-800 p-1 rounded-xl">
            {(
              [
                ['NOTE_NAME', 'Note names'],
                ['SCALE_DEGREE', 'Scale degrees'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setLabelMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  labelMode === mode ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <FretboardSvg matrix={matrix} instrument={GUITAR_6_STANDARD} />
      </div>
    </div>
  );
};
