import { Link } from 'react-router-dom';
import { motion, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Clock3,
  FilePlus2,
  Gamepad2,
  MonitorPlay,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import Brand from '../components/Brand.jsx';
import Button from '../components/Button.jsx';
import HandHolo from '../components/HandHolo.jsx';
import Hologram from '../components/Hologram.jsx';
import Shape from '../components/Shape.jsx';
import { usePointerParallax } from '../lib/usePointerParallax.js';

const rise = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

const STEPS = [
  {
    icon: FilePlus2,
    title: 'Build a quiz',
    text: 'Add questions, four answers each, and a timer. Or let AI draft them from your notes.',
  },
  {
    icon: Smartphone,
    title: 'Share the PIN',
    text: 'Players join from any phone browser with a 6-digit code. No app, no account.',
  },
  {
    icon: Trophy,
    title: 'Race to the podium',
    text: 'Answer fast, stack points, and watch the leaderboard shift after every question.',
  },
];

const GRID_MASK =
  'radial-gradient(ellipse 75% 65% at 50% 28%, black 35%, transparent 78%)';

function HeroBackdrop({ pointer }) {
  const gridX = useTransform(pointer.x, [-1, 1], [22, -22]);
  const gridY = useTransform(pointer.y, [-1, 1], [16, -16]);
  const shapeX = useTransform(pointer.x, [-1, 1], [-26, 26]);
  const shapeY = useTransform(pointer.y, [-1, 1], [-18, 18]);
  const shapeX2 = useTransform(pointer.x, [-1, 1], [34, -34]);
  const shapeY2 = useTransform(pointer.y, [-1, 1], [22, -22]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <motion.div
        style={{ x: gridX, y: gridY, WebkitMaskImage: GRID_MASK, maskImage: GRID_MASK }}
        className="absolute -inset-10 bg-[linear-gradient(rgba(125,211,252,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(125,211,252,0.08)_1px,transparent_1px)] [background-size:64px_64px]"
      />
      <div className="absolute left-1/2 top-0 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand/25 blur-[120px]" />
      <motion.div style={{ x: shapeX, y: shapeY }} className="absolute -left-10 top-40">
        <Shape
          type="triangle"
          className="animate-float-slow h-40 w-40 rotate-12 text-cyan-300/[0.08]"
        />
      </motion.div>
      <motion.div style={{ x: shapeX2, y: shapeY2 }} className="absolute -right-16 top-24">
        <Shape
          type="circle"
          className="animate-float-slow h-64 w-64 text-[#ffcc00]/[0.07] [animation-delay:-2s]"
        />
      </motion.div>
      <motion.div
        style={{ x: shapeX, y: shapeY2 }}
        className="absolute bottom-24 left-1/3 hidden lg:block"
      >
        <Shape
          type="diamond"
          className="animate-float-slow h-28 w-28 rotate-12 text-[#ff5fa2]/[0.08]"
        />
      </motion.div>
      <div className="absolute inset-x-0 top-[560px] h-px bg-gradient-to-r from-transparent via-cyan-300/25 to-transparent" />
    </div>
  );
}

export default function Landing() {
  const pointer = usePointerParallax();

  return (
    <div className="relative min-h-dvh overflow-hidden bg-arena">
      <HeroBackdrop pointer={pointer} />

      {pointer.active && (
        <motion.div
          style={{ x: pointer.px, y: pointer.py }}
          className="pointer-events-none fixed left-0 top-0 z-0"
          aria-hidden="true"
        >
          <div className="h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.10),rgba(139,92,246,0.08)_45%,transparent_72%)] blur-2xl" />
        </motion.div>
      )}

      <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
        <Brand />
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <Link
            to="/games"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-semibold text-white/75 transition hover:text-white sm:px-4"
          >
            <Gamepad2 className="h-4 w-4 text-cyan-300" />
            Games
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

      <main className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8">
        <section className="grid items-center gap-12 pt-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8 lg:pt-14">
          <motion.div
            initial="hidden"
            animate="show"
            transition={{ staggerChildren: 0.09 }}
            className="max-w-xl"
          >
            <motion.div
              variants={rise}
              className="inline-flex items-center gap-2 rounded-full bg-cyan-300/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-100 ring-1 ring-inset ring-cyan-300/25"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Holo-ready · real-time quizzes
            </motion.div>

            <motion.h1
              variants={rise}
              className="mt-5 font-display text-[clamp(2.6rem,7vw,4.5rem)] font-black leading-[0.98] tracking-tight text-balance"
            >
              Quiz night,
              <br />
              <span className="bg-gradient-to-r from-cyan-300 via-[#c4b5fd] to-accent bg-clip-text text-transparent">
                leveled up.
              </span>
            </motion.h1>

            <motion.p
              variants={rise}
              className="mt-5 max-w-md text-base leading-relaxed text-white/70 sm:text-lg"
            >
              Host a live quiz on the big screen. Everyone answers from their phone with a
              six-digit PIN, and the leaderboard updates in real time.
            </motion.p>

            <motion.div variants={rise} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button as={Link} to="/create" size="lg" className="group">
                <MonitorPlay className="h-5 w-5" />
                Host a Quiz
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button as={Link} to="/join" size="lg" variant="glass">
                <Gamepad2 className="h-5 w-5 text-accent" />
                Join a Game
              </Button>
            </motion.div>

            <motion.ul
              variants={rise}
              className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/45"
            >
              <li className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-cyan-300" /> No app downloads
              </li>
              <li className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#7dd3fc]" /> Up to 200 players
              </li>
              <li className="flex items-center gap-1.5">
                <Clock3 className="h-3.5 w-3.5 text-[#f9a8d4]" /> Synced to the millisecond
              </li>
            </motion.ul>
          </motion.div>

          <Hologram x={pointer.x} y={pointer.y} active={pointer.active} />
        </section>

        <HandHolo />

        <section className="mt-20 grid gap-4 sm:grid-cols-3 sm:gap-5">
          {STEPS.map((step, i) => (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="glass rounded-3xl p-5 transition hover:ring-1 hover:ring-inset hover:ring-cyan-300/25 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-300 ring-1 ring-inset ring-cyan-300/20">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="font-display text-3xl font-black text-white/10">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-white/60">{step.text}</p>
            </motion.div>
          ))}
        </section>

        <section className="relative mt-16 flex flex-col items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-r from-cyan-300/[0.07] via-white/[0.05] to-violet-300/[0.07] px-6 py-10 text-center ring-1 ring-inset ring-cyan-300/15">
          <div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(125,211,252,0.05) 0px, rgba(125,211,252,0.05) 1px, transparent 1px, transparent 5px)',
            }}
            aria-hidden="true"
          />
          <h2 className="relative font-display text-2xl font-extrabold sm:text-3xl">
            Ready when you are.
          </h2>
          <p className="relative max-w-lg text-sm text-white/60 sm:text-base">
            Load the sample quiz and go live in under a minute. Perfect for classrooms,
            game nights, and team socials.
          </p>
          <div className="relative mt-2 flex flex-col gap-3 sm:flex-row">
            <Button as={Link} to="/create">
              <MonitorPlay className="h-4 w-4" /> Host a Quiz
            </Button>
            <Button as={Link} to="/join" variant="outline">
              <Gamepad2 className="h-4 w-4" /> Join a Game
            </Button>
            <Button as={Link} to="/games" variant="outline">
              <Gamepad2 className="h-4 w-4 text-cyan-300" /> Play the Arcade
            </Button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 px-5 py-6 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 text-xs text-white/40 sm:flex-row">
          <span>QuizBlitz — real-time quizzes built with React, Socket.IO and Tailwind CSS.</span>
          <span className="flex items-center gap-1.5 font-mono uppercase tracking-[0.14em]">
            <span className="h-1.5 w-1.5 rounded-full bg-answer-green" /> Synced live
          </span>
        </div>
      </footer>
    </div>
  );
}
