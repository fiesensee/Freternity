import type { FC } from 'react';
import {
  CIRCLE_POSITIONS,
  KeyQuality,
  KeyRef,
  getKeyName,
  getKeyShortName,
  sameKey,
} from '../../core/circleOfFifths';

export type CircleHighlightTone = 'selected' | 'related' | 'family' | 'correct' | 'wrong';

export interface CircleHighlight {
  key: KeyRef;
  tone: CircleHighlightTone;
}

export interface CircleOfFifthsSvgProps {
  highlights?: readonly CircleHighlight[];
  onSelect?: (key: KeyRef) => void;
  /** Hide all key names (quiz: test yourself before the reveal) */
  hideLabels?: boolean;
  /** Show the sharps/flats count in each outer wedge */
  showSignatures?: boolean;
  /** Text in the middle of the circle */
  centerTitle?: string;
  centerSubtitle?: string;
  className?: string;
}

const SIZE = 400;
const C = SIZE / 2;
const R_OUTER = 192;
const R_MID = 132;
const R_INNER = 84;

const polar = (r: number, deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: C + r * Math.cos(rad), y: C + r * Math.sin(rad) };
};

/** Annular wedge for circle position `index` between radii r1 < r2. */
function wedgePath(index: number, r1: number, r2: number): string {
  const a0 = index * 30 - 15;
  const a1 = index * 30 + 15;
  const p0 = polar(r2, a0);
  const p1 = polar(r2, a1);
  const p2 = polar(r1, a1);
  const p3 = polar(r1, a0);
  return [
    `M ${p0.x} ${p0.y}`,
    `A ${r2} ${r2} 0 0 1 ${p1.x} ${p1.y}`,
    `L ${p2.x} ${p2.y}`,
    `A ${r1} ${r1} 0 0 0 ${p3.x} ${p3.y}`,
    'Z',
  ].join(' ');
}

const TONE_FILL: Record<CircleHighlightTone, string> = {
  selected: 'fill-rose-600',
  related: 'fill-amber-500/80',
  family: 'fill-sky-700/60',
  correct: 'fill-emerald-600',
  wrong: 'fill-red-700',
};

/** Higher wins when a wedge has several highlights. */
const TONE_RANK: Record<CircleHighlightTone, number> = {
  family: 1,
  related: 2,
  selected: 3,
  wrong: 4,
  correct: 5,
};

/** Both spellings at 6 o'clock, one spelling everywhere else. */
function wedgeLabels(index: number, quality: KeyQuality): string[] {
  if (index === 6) {
    return [
      getKeyShortName({ index, quality, preferFlats: false }),
      getKeyShortName({ index, quality, preferFlats: true }),
    ];
  }
  return [getKeyShortName({ index, quality })];
}

function signatureLabel(index: number): string {
  if (index === 0) return '–';
  if (index === 6) return '6♯/6♭';
  return index < 6 ? `${index}♯` : `${12 - index}♭`;
}

export const CircleOfFifthsSvg: FC<CircleOfFifthsSvgProps> = ({
  highlights = [],
  onSelect,
  hideLabels = false,
  showSignatures = true,
  centerTitle,
  centerSubtitle,
  className = '',
}) => {
  const toneFor = (index: number, quality: KeyQuality): CircleHighlightTone | undefined => {
    let best: CircleHighlightTone | undefined;
    for (const h of highlights) {
      if (!sameKey(h.key, { index, quality })) continue;
      if (!best || TONE_RANK[h.tone] > TONE_RANK[best]) best = h.tone;
    }
    return best;
  };

  const renderWedge = (index: number, quality: KeyQuality) => {
    const [r1, r2] = quality === 'major' ? [R_MID, R_OUTER] : [R_INNER, R_MID];
    const tone = toneFor(index, quality);
    const labels = wedgeLabels(index, quality);
    const midR = quality === 'major' ? (showSignatures ? 170 : 162) : 108;
    const pos = polar(midR, index * 30);
    const sigPos = polar(145, index * 30);
    const baseFill =
      quality === 'major' ? 'fill-slate-800 hover:fill-slate-700' : 'fill-slate-900 hover:fill-slate-800';
    const keyName =
      index === 6
        ? `${getKeyName({ index, quality, preferFlats: false })} / ${getKeyName({ index, quality, preferFlats: true })}`
        : getKeyName({ index, quality });
    const interactive = !!onSelect;

    return (
      <g
        key={`${quality}-${index}`}
        onClick={interactive ? () => onSelect({ index, quality }) : undefined}
        className={interactive ? 'cursor-pointer' : undefined}
        role={interactive ? 'button' : undefined}
        aria-label={
          interactive
            ? hideLabels
              ? `${quality} key at position ${index + 1}`
              : keyName
            : undefined
        }
      >
        <path
          d={wedgePath(index, r1, r2)}
          className={`${tone ? TONE_FILL[tone] : baseFill} stroke-slate-950 transition-colors`}
          strokeWidth={2}
        />
        {!hideLabels &&
          (labels.length === 1 ? (
            <text
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              className={`pointer-events-none select-none font-bold ${
                tone ? 'fill-white' : quality === 'major' ? 'fill-slate-100' : 'fill-slate-300'
              }`}
              fontSize={quality === 'major' ? 18 : 13}
            >
              {labels[0]}
            </text>
          ) : (
            <text
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              className={`pointer-events-none select-none font-bold ${
                tone ? 'fill-white' : quality === 'major' ? 'fill-slate-100' : 'fill-slate-300'
              }`}
              fontSize={quality === 'major' ? 13 : 10}
            >
              <tspan x={pos.x} dy="-0.2em">
                {labels[0]}
              </tspan>
              <tspan x={pos.x} dy="1.1em">
                {labels[1]}
              </tspan>
            </text>
          ))}
        {quality === 'major' && showSignatures && !hideLabels && (
          <text
            x={sigPos.x}
            y={sigPos.y}
            textAnchor="middle"
            dominantBaseline="central"
            className={`pointer-events-none select-none ${tone ? 'fill-white/80' : 'fill-slate-400'}`}
            fontSize={10}
          >
            {signatureLabel(index)}
          </text>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={`w-full max-w-[420px] h-auto ${className}`}
      role="img"
      aria-label="Circle of fifths"
    >
      {CIRCLE_POSITIONS.map((p) => renderWedge(p.index, 'major'))}
      {CIRCLE_POSITIONS.map((p) => renderWedge(p.index, 'minor'))}
      <circle cx={C} cy={C} r={R_INNER - 2} className="fill-slate-950" />
      {centerTitle && (
        <text
          x={C}
          y={centerSubtitle ? C - 8 : C}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-white font-black select-none"
          fontSize={centerTitle.length > 8 ? 14 : 18}
        >
          {centerTitle}
        </text>
      )}
      {centerSubtitle && (
        <text
          x={C}
          y={C + 14}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-slate-400 select-none"
          fontSize={10}
        >
          {centerSubtitle}
        </text>
      )}
    </svg>
  );
};

