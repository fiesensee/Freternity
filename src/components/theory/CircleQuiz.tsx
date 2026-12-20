import { useCallback, useEffect, useState, type FC } from 'react';
import {
  CIRCLE_QUIZ_TYPES,
  CircleQuizQuestion,
  CircleQuizType,
  generateCircleQuestion,
} from '../../core/circleQuiz';
import { CircleOfFifthsSvg, type CircleHighlight } from './CircleOfFifthsSvg';

const PREFS_KEY = 'freternity.circleQuiz.v1';

interface QuizPrefs {
  types: CircleQuizType[];
  showCircle: boolean;
}

const DEFAULT_PREFS: QuizPrefs = {
  types: CIRCLE_QUIZ_TYPES.map((t) => t.id),
  showCircle: false,
};

export function loadQuizPrefs(): QuizPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<QuizPrefs>;
    const valid = new Set(CIRCLE_QUIZ_TYPES.map((t) => t.id));
    const types = Array.isArray(parsed.types)
      ? parsed.types.filter((t): t is CircleQuizType => valid.has(t as CircleQuizType))
      : [];
    return {
      types: types.length > 0 ? types : DEFAULT_PREFS.types,
      showCircle: typeof parsed.showCircle === 'boolean' ? parsed.showCircle : DEFAULT_PREFS.showCircle,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function saveQuizPrefs(prefs: QuizPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or storage full: settings just aren't remembered
  }
}

export const CircleQuiz: FC = () => {
  const [prefs, setPrefs] = useState<QuizPrefs>(loadQuizPrefs);
  const [question, setQuestion] = useState<CircleQuizQuestion>(() =>
    generateCircleQuestion(loadQuizPrefs().types)
  );
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0, streak: 0, best: 0 });

  const updatePrefs = (next: QuizPrefs) => {
    setPrefs(next);
    saveQuizPrefs(next);
  };

  const toggleType = (id: CircleQuizType) => {
    const has = prefs.types.includes(id);
    if (has && prefs.types.length === 1) return; // keep at least one
    const types = has ? prefs.types.filter((t) => t !== id) : [...prefs.types, id];
    updatePrefs({ ...prefs, types });
    if (chosen === null && !types.includes(question.type)) {
      setQuestion(generateCircleQuestion(types));
    }
  };

  const answered = chosen !== null;

  const answer = useCallback(
    (idx: number) => {
      if (answered || idx < 0 || idx >= question.options.length) return;
      setChosen(idx);
      const right = idx === question.answerIndex;
      setScore((s) => {
        const streak = right ? s.streak + 1 : 0;
        return {
          correct: s.correct + (right ? 1 : 0),
          total: s.total + 1,
          streak,
          best: Math.max(s.best, streak),
        };
      });
    },
    [answered, question]
  );

  const next = useCallback(() => {
    setQuestion((q) => generateCircleQuestion(prefs.types, Math.random, q.id));
    setChosen(null);
  }, [prefs.types]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!answered && /^[1-4]$/.test(e.key)) {
        answer(Number(e.key) - 1);
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answered, answer, next]);

  const wasRight = answered && chosen === question.answerIndex;
  const highlights: CircleHighlight[] = answered
    ? question.focus.map((key, i) => ({ key, tone: i === 0 ? 'selected' : 'related' }))
    : [];
  const circleVisible = answered || prefs.showCircle;

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,420px)] items-start">
      <div className="flex flex-col gap-5">
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-slate-400">
              {CIRCLE_QUIZ_TYPES.find((t) => t.id === question.type)?.label}
            </span>
            <div className="flex items-center gap-3 font-mono text-slate-400">
              <span>
                Score <span className="text-slate-100">{score.correct}/{score.total}</span>
              </span>
              <span>
                Streak <span className="text-amber-300">{score.streak}</span>
              </span>
              <span>
                Best <span className="text-emerald-300">{score.best}</span>
              </span>
            </div>
          </div>

          <div>
            <p className="text-xl sm:text-2xl font-bold text-white">{question.prompt}</p>
            {question.detail && (
              <p className="mt-3 font-mono text-lg sm:text-xl text-amber-200 tracking-wide whitespace-pre">
                {question.detail}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {question.options.map((opt, i) => {
              const isAnswer = i === question.answerIndex;
              const isChosen = i === chosen;
              const style = !answered
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100 cursor-pointer'
                : isAnswer
                ? 'bg-emerald-600/30 border-emerald-500 text-emerald-100'
                : isChosen
                ? 'bg-red-700/30 border-red-500 text-red-100'
                : 'bg-slate-900 border-slate-800 text-slate-500';
              return (
                <button
                  key={`${opt}-${i}`}
                  onClick={() => answer(i)}
                  disabled={answered}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-base font-semibold transition ${style}`}
                >
                  <span className="text-[10px] font-mono text-slate-500">{i + 1}</span>
                  <span>{opt}</span>
                  {answered && isAnswer && <span className="ml-auto">✓</span>}
                  {answered && isChosen && !isAnswer && <span className="ml-auto">✕</span>}
                </button>
              );
            })}
          </div>

          {answered && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                wasRight
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                  : 'bg-red-500/10 border-red-500/30 text-red-100'
              }`}
            >
              <span className="font-bold">{wasRight ? 'Right! ' : 'Not quite. '}</span>
              {question.explanation}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {answered ? 'Enter or Space for the next question' : 'Keys 1–4 to answer'}
            </span>
            <button
              onClick={next}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                answered
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
            >
              {answered ? 'Next question →' : 'Skip'}
            </button>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Ask me about</span>
          <div className="flex flex-wrap gap-2">
            {CIRCLE_QUIZ_TYPES.map((t) => {
              const on = prefs.types.includes(t.id);
              return (
                <button
                  key={t.id}
                  onClick={() => toggleType(t.id)}
                  title={t.hint}
                  aria-pressed={on}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    on
                      ? 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                      : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={prefs.showCircle}
              onChange={(e) => updatePrefs({ ...prefs, showCircle: e.target.checked })}
              className="accent-rose-500"
            />
            Show the circle while I answer (easier)
          </label>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col items-center gap-2">
        <CircleOfFifthsSvg
          highlights={highlights}
          hideLabels={!circleVisible}
          centerTitle={circleVisible ? undefined : '?'}
        />
        <p className="text-[11px] text-slate-500 text-center">
          {circleVisible
            ? answered
              ? 'The keys from the question are highlighted.'
              : 'Peeking is allowed, but try it from memory.'
            : 'The circle fills in once you answer.'}
        </p>
      </div>
    </div>
  );
};
