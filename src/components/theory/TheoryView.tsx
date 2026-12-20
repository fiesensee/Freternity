import { useState, type FC } from 'react';
import { CircleExplorer } from './CircleExplorer';
import { CircleQuiz } from './CircleQuiz';

type TheorySection = 'circle' | 'quiz';

export const TheoryView: FC<{ onOpenInExplore: () => void }> = ({ onOpenInExplore }) => {
  const [section, setSection] = useState<TheorySection>('circle');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">Circle of fifths</h2>
          <p className="text-xs text-slate-400">
            Every key, its sharps and flats, its notes and chords, and how keys relate.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {(
            [
              ['circle', 'Explore'],
              ['quiz', 'Quiz'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                section === id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {section === 'circle' ? <CircleExplorer onOpenInExplore={onOpenInExplore} /> : <CircleQuiz />}
    </div>
  );
};
