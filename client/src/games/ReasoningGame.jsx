import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Brain, Heart, RotateCcw, Trophy, X } from 'lucide-react';
import Button from '../components/Button.jsx';
import {
  generateReasoningLevel,
  reasoningTopic,
  REASONING_QUESTIONS_PER_LEVEL,
} from '../lib/reasoningLevels.js';

const LIVES = 3;

export default function ReasoningGame({ level, onClear, onNext, onExit }) {
  const total = REASONING_QUESTIONS_PER_LEVEL;
  const [puzzles, setPuzzles] = useState(() => generateReasoningLevel(level));
  const [index, setIndex] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [correctCount, setCorrectCount] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState(null);
  const timerRef = useRef(null);

  const reset = () => {
    clearTimeout(timerRef.current);
    setPuzzles(generateReasoningLevel(level));
    setIndex(0);
    setLives(LIVES);
    setCorrectCount(0);
    setPicked(null);
    setScore(0);
    setResult(null);
  };

  useEffect(() => {
    reset();
    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  function choose(option) {
    if (picked || result) return;
    const p = puzzles[index];
    const correct = option === p.answer;
    const nextScore = score + (correct ? 100 : 0);
    const nextCorrect = correctCount + (correct ? 1 : 0);
    const nextLives = correct ? lives : lives - 1;
    setPicked(option);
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
      setPicked(null);
    }, correct ? 750 : 1700);
  }

  const p = puzzles[index];
  const progress = result?.correct ?? correctCount;
  const revealed = Boolean(picked);

  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-violet-200/70">
            <Brain className="h-3.5 w-3.5" /> {reasoningTopic(level)}
          </p>
          <p className="mt-0.5 text-sm text-white/55">
            Puzzle {Math.min(index + 1, total)} of {total}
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
          className="h-full rounded-full bg-gradient-to-r from-violet-300 to-accent transition-all duration-300"
          style={{ width: `${(progress / total) * 100}%` }}
        />
      </div>

      <div className="mt-6 flex min-h-[92px] items-center justify-center rounded-2xl bg-black/30 px-4 py-5 text-center ring-1 ring-inset ring-white/10">
        <p className="whitespace-pre-wrap font-display text-lg font-extrabold leading-relaxed tracking-tight sm:text-2xl">
          {p.prompt}
        </p>
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {p.options.map((option, i) => {
          const isAnswer = option === p.answer;
          const isPicked = option === picked;
          let style = 'bg-white/[0.07] ring-white/12 hover:bg-white/15 hover:ring-accent/50';
          if (revealed) {
            if (isAnswer) style = 'bg-answer-green/25 ring-answer-green text-[#c8f7d6]';
            else if (isPicked) style = 'bg-answer-red/25 ring-answer-red text-[#ffc2cd]';
            else style = 'bg-white/[0.04] ring-white/10 text-white/40';
          }
          return (
            <button
              key={option}
              type="button"
              onClick={() => choose(option)}
              disabled={revealed || Boolean(result)}
              className={`flex min-h-[56px] items-center gap-3 rounded-2xl px-4 py-3 text-left font-display text-base font-bold tracking-tight ring-1 ring-inset transition active:translate-y-px disabled:cursor-default sm:text-lg ${style}`}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-black/25 font-mono text-xs font-bold text-white/60">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="whitespace-pre-wrap break-words">{option}</span>
            </button>
          );
        })}
      </div>

      {revealed && (
        <p
          className={`mt-3 text-center text-sm font-semibold ${
            picked === p.answer ? 'text-[#9ef0b8]' : 'text-[#ffb3c1]'
          }`}
        >
          {picked === p.answer ? 'Correct!' : `Not quite — the answer is ${p.answer}.`}
        </p>
      )}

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
