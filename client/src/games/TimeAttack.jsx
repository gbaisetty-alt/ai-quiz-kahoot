import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Flame, RotateCcw, Timer, Trophy, Zap } from 'lucide-react';
import Button from '../components/Button.jsx';
import Shape from '../components/Shape.jsx';
import { ANSWERS } from '../lib/answers.js';
import { buildDuelQuestions } from '../lib/duelQuestions.js';

const DURATION_MS = 60_000;
const PENALTY_MS = 3_000;
const BEST_KEY = 'quizblitz:blitz:best';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    /* storage unavailable */
  }
}

export default function TimeAttack({ onExit }) {
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState(() => buildDuelQuestions(24, Date.now() >>> 0));
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION_MS);
  const [running, setRunning] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [best, setBest] = useState(loadBest);
  const startedAt = useRef(Date.now());
  const penaltyRef = useRef(0);

  const restart = useCallback(() => {
    setQuestions(buildDuelQuestions(24, Date.now() >>> 0));
    setIndex(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setWrongCount(0);
    setTimeLeft(DURATION_MS);
    setFeedback(null);
    setRunning(true);
    setRound((n) => n + 1);
    startedAt.current = Date.now();
    penaltyRef.current = 0;
  }, []);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const left = DURATION_MS - (Date.now() - startedAt.current) - penaltyRef.current;
      setTimeLeft(Math.max(0, left));
      if (left <= 0) setRunning(false);
    }, 100);
    return () => clearInterval(id);
  }, [running, round]);

  useEffect(() => {
    if (running) return;
    setBest((prev) => {
      const next = Math.max(prev, score);
      if (next > prev) saveBest(next);
      return next;
    });
  }, [running, score]);

  const question = questions[index % questions.length];

  const pick = (choice) => {
    if (!running || feedback) return;
    const isCorrect = choice === question.correctIndex;
    setFeedback({ correct: isCorrect, choice });
    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setCorrectCount((n) => n + 1);
      setScore((s) => s + 100 + Math.min(50, (nextStreak - 1) * 10));
    } else {
      setStreak(0);
      setWrongCount((n) => n + 1);
      penaltyRef.current += PENALTY_MS;
      setTimeLeft((t) => Math.max(0, t - PENALTY_MS));
    }
    setTimeout(() => {
      setFeedback(null);
      setIndex((i) => (i + 1) % questions.length);
    }, isCorrect ? 350 : 700);
  };

  const fraction = useMemo(
    () => Math.min(1, Math.max(0, timeLeft / DURATION_MS)),
    [timeLeft],
  );

  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-amber-200/70">
            Time Attack · 60 seconds
          </p>
          <p className="mt-0.5 text-sm text-white/55">
            {correctCount} correct · {wrongCount} missed · streak {streak}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {streak >= 3 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-400/15 px-2.5 py-1 text-xs font-bold text-orange-200 ring-1 ring-inset ring-orange-300/25">
              <Flame className="h-3.5 w-3.5" /> x{streak}
            </span>
          )}
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-bold text-accent">
            {score} pts
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Timer className="h-4 w-4 text-white/50" />
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-100 ${
              fraction > 0.35 ? 'bg-gradient-to-r from-amber-300 to-accent' : 'bg-answer-red'
            }`}
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
        <span className="w-12 text-right font-mono text-sm font-bold text-white/70">
          {(timeLeft / 1000).toFixed(1)}s
        </span>
      </div>

      <div className="mt-5 flex min-h-[86px] items-center justify-center rounded-2xl bg-black/30 px-4 py-5 text-center ring-1 ring-inset ring-white/10">
        <p className="font-display text-xl font-extrabold leading-snug tracking-tight sm:text-2xl">
          {question?.text}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {(question?.options ?? []).map((option, i) => {
          const answer = ANSWERS[i];
          const isCorrectPick = feedback && i === question.correctIndex;
          const isWrongPick = feedback && feedback.choice === i && !feedback.correct;
          return (
            <button
              key={`${i}-${option}`}
              type="button"
              onClick={() => pick(i)}
              disabled={!running || Boolean(feedback)}
              aria-label={`Answer ${answer.name}`}
              className={`flex min-h-[64px] items-center gap-2 rounded-2xl px-3 py-3 text-left font-display text-sm font-bold text-white transition active:translate-y-px disabled:cursor-not-allowed sm:text-base ${
                isCorrectPick
                  ? 'bg-answer-green ring-2 ring-white/70'
                  : isWrongPick
                    ? 'bg-answer-red ring-2 ring-white/40'
                    : `${answer.bg} ${answer.hover} disabled:opacity-60`
              }`}
            >
              <Shape type={answer.shape} className="h-5 w-5 shrink-0 opacity-90" />
              <span className="min-w-0 flex-1 leading-snug">{option}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-center text-xs text-white/40">
        <span className="inline-flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-accent" /> 100 pts per correct answer, streaks add a bonus —
          a wrong answer costs 3 seconds
        </span>
      </p>

      {!running && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-brand-night/90 px-6 text-center backdrop-blur-sm">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-accent/20 text-accent">
            <Trophy className="h-8 w-8" />
          </span>
          <h3 className="font-display text-2xl font-extrabold">Time's up!</h3>
          <p className="text-sm text-white/60">
            {score} points · {correctCount} correct · best streak {bestStreak}
          </p>
          <p className="text-xs text-white/45">Personal best: {best} pts</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <Button onClick={restart}>
              <RotateCcw className="h-4 w-4" /> Play again
            </Button>
            <Button variant="outline" onClick={onExit}>
              Arcade <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}