import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Calculator,
  Car,
  Crown,
  Grid2x2,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import Brand from '../components/Brand.jsx';
import Button from '../components/Button.jsx';
import {
  LEVEL_COUNT,
  clearedCount,
  loadAllProgress,
  resetGameProgress,
  saveLevelResult,
} from '../lib/gameProgress.js';

const CarRace = lazy(() => import('../games/CarRace.jsx'));
const MathGame = lazy(() => import('../games/MathGame.jsx'));
const ReasoningGame = lazy(() => import('../games/ReasoningGame.jsx'));
const ChessGame = lazy(() => import('../games/ChessGame.jsx'));
const MatrixRecall = lazy(() => import('../games/MatrixRecall.jsx'));
const DuelGame = lazy(() => import('../games/DuelGame.jsx'));
const TimeAttack = lazy(() => import('../games/TimeAttack.jsx'));

const GAMES = [
  {
    id: 'race',
    title: 'Neon Drift',
    tag: 'Arcade racer',
    blurb:
      'Weave through traffic and reach the finish line. Every level is faster, spawns more cars, and adds swervers and oncoming traffic.',
    icon: Car,
    accent: 'text-cyan-300',
    chip: 'bg-cyan-300/10 ring-cyan-300/25',
    bar: 'from-cyan-300 to-sky-400',
    Component: CarRace,
  },
  {
    id: 'math',
    title: 'Number Crunch',
    tag: 'Math drills',
    blurb:
      'Five questions per level, three lives. Starts at 1 + 1 and climbs to both-sides equations, remainders, percentages and two-digit products.',
    icon: Calculator,
    accent: 'text-amber-300',
    chip: 'bg-amber-300/10 ring-amber-300/25',
    bar: 'from-amber-300 to-orange-400',
    Component: MathGame,
  },
  {
    id: 'reasoning',
    title: 'Mind Maze',
    tag: 'Logic puzzles',
    blurb:
      'Number series, odd one out, letter patterns, secret codes and analogies. The rules get sneakier with every level.',
    icon: Brain,
    accent: 'text-violet-300',
    chip: 'bg-violet-300/10 ring-violet-300/25',
    bar: 'from-violet-300 to-fuchsia-400',
    Component: ReasoningGame,
  },
  {
    id: 'chess',
    title: 'Blitz Chess',
    tag: 'Strategy',
    blurb:
      'Checkmate the computer. It starts careless and barely looks ahead; by level 100 it searches four moves deep as a Grandmaster.',
    icon: Crown,
    accent: 'text-emerald-300',
    chip: 'bg-emerald-300/10 ring-emerald-300/25',
    bar: 'from-emerald-300 to-teal-400',
    Component: ChessGame,
  },
  {
    id: 'recall',
    title: 'Matrix Recall',
    tag: 'Memory grid',
    blurb:
      'Cells flash in a pattern inside a glowing grid — memorise them and tap them back in order before the recall timer runs out. Bigger grids and faster flashes as you climb.',
    icon: Grid2x2,
    accent: 'text-lime-300',
    chip: 'bg-lime-300/10 ring-lime-300/25',
    bar: 'from-lime-300 to-emerald-400',
    Component: MatrixRecall,
  },
];

const SPECIALS = [
  {
    id: 'duel',
    title: 'Duel Arena',
    tag: '1v1 vs a student',
    blurb:
      'Head-to-head duels over the same questions. Share a 5-letter code, answer against a per-question timer, and watch a match clock count down for the whole duel. Fastest correct answer takes the round.',
    icon: Swords,
    accent: 'text-rose-300',
    chip: 'bg-rose-300/10 ring-rose-300/25',
    bar: 'from-rose-300 to-orange-400',
    Component: DuelGame,
  },
  {
    id: 'blitz',
    title: 'Time Attack',
    tag: '60-second blitz',
    blurb:
      'One minute, as many questions as you can. Math and logic mixed together, streak bonuses for fast correct answers, and a 3-second penalty for every miss. Your personal best is saved on this device.',
    icon: Timer,
    accent: 'text-amber-300',
    chip: 'bg-amber-300/10 ring-amber-300/25',
    bar: 'from-amber-300 to-yellow-400',
    Component: TimeAttack,
  },
];

function PageBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand/20 blur-[120px]" />
      <div className="absolute inset-x-0 top-[420px] h-px bg-gradient-to-r from-transparent via-cyan-300/20 to-transparent" />
    </div>
  );
}

function PageHeader() {
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
      <Brand />
      <nav className="flex items-center gap-2 text-sm sm:gap-3">
        <Link
          to="/"
          className="rounded-full px-3 py-2 font-semibold text-white/75 transition hover:text-white sm:px-4"
        >
          Home
        </Link>
        <Link
          to="/join"
          className="rounded-full px-3 py-2 font-semibold text-white/75 transition hover:text-white sm:px-4"
        >
          Join game
        </Link>
        <Button as={Link} to="/create" variant="light" size="sm" className="rounded-full">
          Host a quiz
        </Button>
      </nav>
    </header>
  );
}

export default function Games() {
  const [activeId, setActiveId] = useState(null);
  const [level, setLevel] = useState(null);
  const [specialId, setSpecialId] = useState(null);
  const [progress, setProgress] = useState(() =>
    loadAllProgress(GAMES.map((game) => game.id)),
  );

  const game = GAMES.find((item) => item.id === activeId) || null;
  const special = SPECIALS.find((item) => item.id === specialId) || null;

  const openGame = (id) => {
    setActiveId(id);
    setLevel(null);
    setSpecialId(null);
    window.scrollTo({ top: 0 });
  };

  const openSpecial = (id) => {
    setSpecialId(id);
    setActiveId(null);
    setLevel(null);
    window.scrollTo({ top: 0 });
  };

  const closeGame = () => {
    setActiveId(null);
    setLevel(null);
    setSpecialId(null);
    window.scrollTo({ top: 0 });
  };

  const handleClear = (id, lvl, score) => {
    const next = saveLevelResult(id, lvl, { score });
    setProgress((prev) => ({ ...prev, [id]: next }));
  };

  const handleReset = (id) => {
    if (!window.confirm('Reset all levels for this game? Your cleared levels and scores will be erased.')) {
      return;
    }
    resetGameProgress(id);
    setProgress((prev) => ({ ...prev, [id]: { unlocked: 1, best: {} } }));
  };

  const goLevel = (lvl) => {
    setLevel(lvl);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-arena">
      <PageBackdrop />
      <PageHeader />

      {special ? (
        <main className="relative z-10 mx-auto w-full max-w-3xl px-5 pb-16 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={closeGame}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-bold text-white/80 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> All games
            </button>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset ${special.chip} ${special.accent}`}
            >
              <special.icon className="h-3.5 w-3.5" /> {special.title}
            </span>
          </div>

          <div className="mt-5">
            <Suspense
              fallback={
                <div className="glass grid h-72 place-items-center rounded-3xl text-sm text-white/50">
                  Loading…
                </div>
              }
            >
              <special.Component onExit={closeGame} />
            </Suspense>
          </div>
        </main>
      ) : game && level !== null ? (
        <main className="relative z-10 mx-auto w-full max-w-3xl px-5 pb-16 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setLevel(null)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-bold text-white/80 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> Levels
            </button>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset ${game.chip} ${game.accent}`}
              >
                <game.icon className="h-3.5 w-3.5" /> {game.title}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1.5 font-mono text-xs font-bold text-white/80">
                Level {level} / {LEVEL_COUNT}
              </span>
            </div>
          </div>

          <div className="mt-5">
            <Suspense
              fallback={
                <div className="glass grid h-72 place-items-center rounded-3xl text-sm text-white/50">
                  Loading game…
                </div>
              }
            >
              <game.Component
                key={`${game.id}:${level}`}
                level={level}
                onClear={(score) => handleClear(game.id, level, score)}
                onNext={level < LEVEL_COUNT ? () => goLevel(Math.min(LEVEL_COUNT, level + 1)) : null}
                onExit={() => setLevel(null)}
              />
            </Suspense>
          </div>

          <p className="mt-4 text-center text-xs text-white/35">
            {progress[game.id]?.best?.[level] != null
              ? `Best on this level: ${progress[game.id].best[level]} pts`
              : 'Clear this level to unlock the next one.'}{' '}
            · Progress is saved in this browser.
          </p>
        </main>
      ) : game ? (
        <main className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-20 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={closeGame}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-bold text-white/80 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" /> All games
            </button>
            <button
              type="button"
              onClick={() => handleReset(game.id)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white/45 transition hover:bg-white/5 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset progress
            </button>
          </div>

          <section className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl">
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] ring-1 ring-inset ${game.chip} ${game.accent}`}
              >
                <game.icon className="h-4 w-4" /> {game.tag}
              </span>
              <h1 className="mt-3 font-display text-3xl font-black tracking-tight sm:text-4xl">
                {game.title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-white/60">{game.blurb}</p>
            </div>
            <div className="w-full max-w-[220px] shrink-0">
              <div className="flex items-center justify-between text-xs text-white/50">
                <span>Cleared</span>
                <span className="font-mono font-bold text-white/80">
                  {clearedCount(progress[game.id])} / {LEVEL_COUNT}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${game.bar} transition-all duration-500`}
                  style={{ width: `${(clearedCount(progress[game.id]) / LEVEL_COUNT) * 100}%` }}
                />
              </div>
            </div>
          </section>

          <section className="glass mt-6 rounded-3xl p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">
              <span>Pick a level</span>
              <span className="flex items-center gap-3 normal-case tracking-normal">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-accent" /> Cleared
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white/25" /> Unlocked
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white/10" /> Locked
                </span>
              </span>
            </div>
            <div className="grid grid-cols-10 gap-1.5 sm:gap-2">
              {Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1).map((n) => {
                const prog = progress[game.id] || { unlocked: 1, best: {} };
                const locked = n > prog.unlocked;
                const cleared = prog.best?.[n] != null;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={locked}
                    onClick={() => goLevel(n)}
                    title={
                      locked
                        ? `Level ${n} — locked`
                        : cleared
                          ? `Level ${n} — cleared, best ${prog.best[n]} pts`
                          : `Level ${n} — play`
                    }
                    aria-label={locked ? `Level ${n} locked` : `Level ${n}`}
                    className={`grid aspect-square place-items-center rounded-lg font-mono text-[11px] font-bold transition sm:rounded-xl sm:text-sm ${
                      locked
                        ? 'cursor-not-allowed bg-white/[0.04] text-white/20'
                        : cleared
                          ? 'bg-accent text-brand-night shadow-md shadow-black/25 hover:bg-[#ffd83d]'
                          : 'bg-white/10 text-white/80 ring-1 ring-inset ring-white/15 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    {locked ? <Lock className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : n}
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      ) : (
        <main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8">
          <section className="max-w-2xl pt-4 sm:pt-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-100 ring-1 ring-inset ring-cyan-300/25">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Arcade · 5 games · 100 levels each · duels & blitz
            </span>
            <h1 className="mt-4 font-display text-[clamp(2.2rem,6vw,3.8rem)] font-black leading-[1.02] tracking-tight">
              The QuizBlitz{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-[#c4b5fd] to-accent bg-clip-text text-transparent">
                Arcade
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/65">
              Five games with one hundred levels each, plus timed competition modes. Every level gets
              harder — faster traffic, bigger numbers, sneakier puzzles, sharper chess, bigger memory
              grids. Beat a level to unlock the next, or jump into a 1v1 duel and a 60-second blitz.
              Progress is saved in this browser, no account needed.
            </p>
          </section>

          <section className="mt-10 grid gap-4 sm:grid-cols-2 sm:gap-5">
            {GAMES.map((item) => {
              const prog = progress[item.id] || { unlocked: 1, best: {} };
              const cleared = clearedCount(prog);
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  className="glass flex flex-col rounded-3xl p-5 transition hover:ring-1 hover:ring-inset hover:ring-cyan-300/25 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ring-inset ${item.chip} ${item.accent}`}
                    >
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white/50 ring-1 ring-inset ring-white/10">
                      {item.tag}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-white/60">{item.blurb}</p>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-white/50">
                      <span className="flex items-center gap-1.5">
                        <Trophy className="h-3.5 w-3.5 text-accent" />
                        {cleared} / {LEVEL_COUNT} cleared
                      </span>
                      <span className="font-mono">Next: level {Math.min(LEVEL_COUNT, prog.unlocked)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${item.bar}`}
                        style={{ width: `${(cleared / LEVEL_COUNT) * 100}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4">
                    <Button onClick={() => openGame(item.id)} className="w-full sm:w-auto">
                      <Play className="h-4 w-4" fill="currentColor" /> Play
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="mt-10">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-accent" />
              <h2 className="font-display text-lg font-extrabold tracking-tight">
                Competitions & timed modes
              </h2>
            </div>
            <p className="mt-1 text-sm text-white/50">
              No levels here — these are short, timed competitions you can run between quizzes.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:gap-5">
              {SPECIALS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.id}
                    className="glass flex flex-col rounded-3xl p-5 transition hover:ring-1 hover:ring-inset hover:ring-cyan-300/25 sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`grid h-12 w-12 place-items-center rounded-2xl ring-1 ring-inset ${item.chip} ${item.accent}`}
                      >
                        <Icon className="h-6 w-6" />
                      </span>
                      <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white/50 ring-1 ring-inset ring-white/10">
                        {item.tag}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-2xl font-extrabold tracking-tight">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-white/60">{item.blurb}</p>
                    <div className="mt-4">
                      <Button onClick={() => openSpecial(item.id)} className="w-full sm:w-auto">
                        <Play className="h-4 w-4" fill="currentColor" /> Play
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <p className="mt-10 text-center text-xs text-white/35">
            Tip: play a few levels with your class as a warm-up before a quiz — or settle a debate
            with a duel.
          </p>
        </main>
      )}
    </div>
  );
}
