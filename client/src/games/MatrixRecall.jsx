import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Eye, Heart, RotateCcw, Timer, Trophy, X } from 'lucide-react';
import Button from '../components/Button.jsx';
import { mulberry32, randInt } from '../lib/gameProgress.js';

const LIVES = 3;

function levelConfig(level) {
  const size = Math.min(6, 3 + Math.floor((level - 1) / 22));
  const sequence = Math.min(9, 3 + Math.floor(level / 12));
  const flashMs = Math.max(210, 640 - level * 4);
  const recallMs = 4000 + sequence * 1300;
  return { size, sequence, flashMs, recallMs };
}

function buildSequence(count, cellCount, rng) {
  const seen = new Set();
  const out = [];
  let guard = 0;
  while (out.length < count && guard < 400) {
    guard += 1;
    const cell = randInt(rng, 0, cellCount - 1);
    if (seen.has(cell)) continue;
    seen.add(cell);
    out.push(cell);
  }
  return out;
}

export default function MatrixRecall({ level, onClear, onNext, onExit }) {
  const config = useMemo(() => levelConfig(level), [level]);
  const rng = useMemo(() => mulberry32(0x4d4b + level * 2246173), [level]);
  const [sequence, setSequence] = useState(() =>
    buildSequence(config.sequence, config.size * config.size, rng),
  );
  const [phase, setPhase] = useState('show');
  const [litCell, setLitCell] = useState(null);
  const [litIndex, setLitIndex] = useState(0);
  const [picked, setPicked] = useState([]);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(config.recallMs);
  const [result, setResult] = useState(null);
  const [runId, setRunId] = useState(0);
  const timers = useRef([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const showSequence = useCallback(() => {
    clearTimers();
    setPhase('show');
    setPicked([]);
    setLitCell(null);
    sequence.forEach((cell, i) => {
      timers.current.push(
        setTimeout(() => {
          setLitCell(cell);
          setLitIndex(i);
        }, 600 + i * config.flashMs),
      );
    });
    timers.current.push(
      setTimeout(() => {
        setLitCell(null);
        setPhase('recall');
        setTimeLeft(config.recallMs);
      }, 600 + sequence.length * config.flashMs + 250),
    );
  }, [clearTimers, config.flashMs, config.recallMs, sequence]);

  useEffect(() => {
    showSequence();
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, runId, showSequence]);

  useEffect(() => {
    if (phase !== 'recall' || result) return undefined;
    const startedAt = Date.now();
    const id = setInterval(() => {
      const left = config.recallMs - (Date.now() - startedAt);
      setTimeLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(id);
        loseLife('time');
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, result, config.recallMs]);

  function loseLife(reason) {
    clearTimers();
    const nextLives = lives - 1;
    setLives(nextLives);
    if (nextLives <= 0) {
      setPhase('over');
      setResult({ cleared: false, score, reason });
      return;
    }
    setPhase('failed');
    timers.current.push(
      setTimeout(() => {
        showSequence();
      }, 1200),
    );
  }

  function pickCell(cell) {
    if (phase !== 'recall' || result) return;
    const expected = sequence[picked.length];
    if (cell !== expected) return loseLife('wrong');
    const nextPicked = [...picked, cell];
    setPicked(nextPicked);
    if (nextPicked.length === sequence.length) {
      clearTimers();
      const gained = sequence.length * 40;
      const finalScore = score + gained + lives * 50;
      setScore(finalScore);
      setPhase('won');
      setResult({ cleared: true, score: finalScore, reason: 'complete' });
      onClear?.(finalScore);
    }
  }

  const reset = () => {
    clearTimers();
    setSequence(buildSequence(config.sequence, config.size * config.size, rng));
    setLives(LIVES);
    setScore(0);
    setPicked([]);
    setResult(null);
    setPhase('show');
    setRunId((n) => n + 1);
  };

  const cells = Array.from({ length: config.size * config.size }, (_, i) => i);
  const progress = picked.length / sequence.length;

  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-200/70">
            {config.size}×{config.size} grid · {sequence.length} cells
          </p>
          <p className="mt-0.5 text-sm text-white/55">
            {phase === 'show'
              ? `Watch the pattern (${litIndex + 1}/${sequence.length})`
              : phase === 'recall'
                ? `Repeat it — ${picked.length}/${sequence.length}`
                : phase === 'failed'
                  ? 'Not quite — watch again'
                  : 'Pattern complete'}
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

      {phase === 'recall' && !result && (
        <div className="mt-4 flex items-center gap-2">
          <Timer className="h-4 w-4 text-white/50" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-accent transition-all duration-100"
              style={{ width: `${(timeLeft / config.recallMs) * 100}%` }}
            />
          </div>
          <span className="font-mono text-xs font-bold text-white/60">
            {(timeLeft / 1000).toFixed(1)}s
          </span>
        </div>
      )}

      <div
        className="mx-auto mt-5 grid max-w-md gap-2"
        style={{ gridTemplateColumns: `repeat(${config.size}, minmax(0, 1fr))` }}
      >
        {cells.map((cell) => {
          const isLit = phase === 'show' && litCell === cell;
          const isPicked = picked.includes(cell);
          return (
            <button
              key={cell}
              type="button"
              onClick={() => pickCell(cell)}
              disabled={phase !== 'recall' || Boolean(result)}
              aria-label={`Cell ${cell + 1}`}
              className={`aspect-square rounded-xl transition duration-150 ${
                isLit
                  ? 'bg-emerald-300 shadow-lg shadow-emerald-400/30'
                  : isPicked
                    ? 'bg-accent/70'
                    : 'bg-white/[0.07] ring-1 ring-inset ring-white/10 hover:bg-white/15'
              } disabled:cursor-default`}
            />
          );
        })}
      </div>

      <p className="mt-4 text-center text-xs text-white/40">
        {phase === 'show' ? (
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5" /> Memorise the flashing cells
          </span>
        ) : (
          `${Math.round(progress * 100)}% recalled · 40 pts per cell + ${lives * 50} life bonus`
        )}
      </p>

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
            {result.reason === 'time'
              ? 'The recall timer ran out.'
              : result.cleared
                ? `${sequence.length} cells recalled · ${result.score} points`
                : 'Watch the pattern more closely.'}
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