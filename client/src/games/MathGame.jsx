import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Delete, Heart, RotateCcw, Trophy, X } from 'lucide-react';
import Button from '../components/Button.jsx';
import { generateMathLevel, mathTopic, MATH_QUESTIONS_PER_LEVEL } from '../lib/mathLevels.js';

const LIVES = 3;

export default function MathGame({ level, onClear, onNext, onExit }) {
  const total = MATH_QUESTIONS_PER_LEVEL;
  const [questions, setQuestions] = useState(() => generateMathLevel(level));
  const [index, setIndex] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [correctCount, setCorrectCount] = useState(0);
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);
  const inputRef = useRef(null);

  const reset = () => {
    clearTimeout(timerRef.current);
    setQuestions(generateMathLevel(level));
    setIndex(0);
    setLives(LIVES);
    setCorrectCount(0);
    setInput('');
    setFeedback(null);
    setScore(0);
    setResult(null);
  };

  useEffect(() => {
    reset();
    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  useEffect(() => {
    if (!feedback && !result) inputRef.current?.focus();
  }, [index, feedback, result]);

  function submit() {
    if (feedback || result) return;
    const raw = input.trim();
    if (!/^-?\d+$/.test(raw)) return;
    const q = questions[index];
    const correct = Number(raw) === q.answer;
    const nextScore = score + (correct ? 100 : 0);
    const nextCorrect = correctCount + (correct ? 1 : 0);
    const nextLives = correct ? lives : lives - 1;
    setFeedback({ correct, answer: q.answer, given: raw });
    setScore(nextScore);
    setCorrectCount(nextCorrect);
    setLives(nextLives);
    timerRef.current = setTimeout(() => {
      if (nextLives <= 0) {
        setResult({ cleared: false, score: nextScore, correct: nextCorrect });
        return;
      }
      if (index + 1 >= total) {
        const finalScore = nextScore + nextLives * 50;
        setScore(finalScore);
        setResult({ cleared: true, score: finalScore, correct: nextCorrect });
        onClear?.(finalScore);
        return;
      }
      setIndex((i) => i + 1);
      setInput('');
      setFeedback(null);
    }, correct ? 650 : 1600);
  }

  function press(key) {
    if (feedback || result) return;
    if (key === 'back') {
      setInput((s) => s.slice(0, -1));
      return;
    }
    if (key === 'clear') {
      setInput('');
      return;
    }
    if (key === 'minus') {
      setInput((s) => (s.startsWith('-') ? s.slice(1) : `-${s}`));
      return;
    }
    setInput((s) => (s.replace('-', '').length >= 5 ? s : `${s}${key}`));
    inputRef.current?.focus();
  }

  const q = questions[index];
  const progress = result?.correct ?? correctCount;

  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-cyan-200/70">
            {mathTopic(level)}
          </p>
          <p className="mt-0.5 text-sm text-white/55">
            Question {Math.min(index + 1, total)} of {total}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1" aria-label={`${lives} lives left`}>
            {Array.from({ length: LIVES }, (_, i) => (
              <Heart
                key={i}
                className={`h-5 w-5 ${i < lives ? 'fill-answer-red text-answer-red' : 'text-white/15'}`}
              />
            ))}
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-bold text-accent">
            {score} pts
          </span>
        </div>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-accent transition-all duration-300"
          style={{ width: `${(progress / total) * 100}%` }}
        />
      </div>

      <div className="mt-6 flex min-h-[76px] items-center justify-center rounded-2xl bg-black/30 px-4 py-5 text-center ring-1 ring-inset ring-white/10">
        <p className="font-display text-xl font-extrabold leading-snug tracking-tight sm:text-3xl">
          {q.prompt}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="mt-4"
      >
        <div
          className={`mx-auto flex h-16 max-w-sm items-center justify-center rounded-2xl font-mono text-3xl font-black tracking-widest ring-2 transition ${
            feedback
              ? feedback.correct
                ? 'bg-answer-green/25 text-[#9ef0b8] ring-answer-green'
                : 'bg-answer-red/25 text-[#ffb3c1] ring-answer-red'
              : 'bg-white/10 text-white ring-white/20 focus-within:ring-accent'
          }`}
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9-]/g, '');
              const clean = v.startsWith('-')
                ? `-${v.slice(1).replace(/-/g, '')}`
                : v.replace(/-/g, '');
              if (clean.replace('-', '').length <= 5) setInput(clean);
            }}
            inputMode="numeric"
            autoComplete="off"
            aria-label="Your answer"
            placeholder="?"
            disabled={Boolean(feedback) || Boolean(result)}
            className="w-full bg-transparent text-center placeholder:text-white/25 focus:outline-none"
          />
        </div>

        {feedback ? (
          <p
            className={`mt-2 text-center text-sm font-semibold ${
              feedback.correct ? 'text-[#9ef0b8]' : 'text-[#ffb3c1]'
            }`}
          >
            {feedback.correct ? 'Correct!' : `Not quite — the answer is ${q.answer}.`}
          </p>
        ) : (
          <p className="mt-2 text-center text-xs text-white/35">
            Type the answer and press Enter
          </p>
        )}

        <div className="mx-auto mt-4 grid max-w-sm grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'minus', '0', 'back'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => press(key)}
              disabled={Boolean(feedback) || Boolean(result)}
              aria-label={key === 'back' ? 'Backspace' : key === 'minus' ? 'Minus sign' : key}
              className="flex h-12 items-center justify-center rounded-xl bg-white/[0.07] font-display text-lg font-bold text-white/85 ring-1 ring-inset ring-white/10 transition hover:bg-white/15 active:translate-y-px disabled:opacity-40"
            >
              {key === 'back' ? (
                <Delete className="h-5 w-5" />
              ) : key === 'minus' ? (
                '−'
              ) : (
                key
              )}
            </button>
          ))}
        </div>
        <div className="mx-auto mt-2 max-w-sm">
          <Button type="submit" className="w-full" disabled={Boolean(feedback) || Boolean(result)}>
            Check <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>

      {result && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-brand-night/90 px-6 text-center backdrop-blur-sm">
          <span
            className={`grid h-16 w-16 place-items-center rounded-2xl ${
              result.cleared ? 'bg-accent/20 text-accent' : 'bg-answer-red/20 text-[#ffb3c1]'
            }`}
          >
            {result.cleared ? <Trophy className="h-8 w-8" /> : <X className="h-8 w-8" />}
          </span>
          <h3 className="font-display text-2xl font-extrabold">
            {result.cleared ? `Level ${level} cleared!` : 'Out of lives'}
          </h3>
          <p className="text-sm text-white/60">
            {result.correct} of {total} correct · {result.score} points
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {result.cleared && onNext && (
              <Button onClick={onNext}>
                Next level <ArrowRight className="h-4 w-4" />
              </Button>
            )}
            <Button variant="glass" onClick={reset}>
              <RotateCcw className="h-4 w-4" /> Try again
            </Button>
            <Button variant="outline" onClick={onExit}>
              Levels
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
