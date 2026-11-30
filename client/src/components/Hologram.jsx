import { motion, useMotionTemplate, useTransform } from 'framer-motion';
import { Clock3, Signal, Trophy, Users } from 'lucide-react';
import Shape from './Shape.jsx';
import { ANSWERS } from '../lib/answers.js';

const MOCK_OPTIONS = ['Venus', 'Mars', 'Jupiter', 'Mercury'];

function CornerBrackets() {
  return (
    <div className="pointer-events-none absolute inset-3" aria-hidden="true">
      <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-md border-l-2 border-t-2 border-cyan-300/60" />
      <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-md border-r-2 border-t-2 border-cyan-300/60" />
      <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-cyan-300/60" />
      <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-cyan-300/60" />
    </div>
  );
}

export default function Hologram({ x, y, active }) {
  const tiltX = useTransform(y, [-1, 1], [10, -10]);
  const tiltY = useTransform(x, [-1, 1], [-14, 14]);
  const driftX = useTransform(x, [-1, 1], [10, -10]);
  const driftY = useTransform(y, [-1, 1], [8, -8]);
  const glareX = useTransform(x, [-1, 1], ['28%', '72%']);
  const glareY = useTransform(y, [-1, 1], ['24%', '76%']);
  const glare = useMotionTemplate`radial-gradient(460px circle at ${glareX} ${glareY}, rgba(125, 211, 252, 0.22), rgba(139, 92, 246, 0.12) 40%, transparent 65%)`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 46, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
      className="relative mx-auto w-full max-w-md lg:max-w-[470px]"
    >
      <motion.div
        style={{ x: driftX, y: driftY }}
        className="pointer-events-none absolute -inset-10 rounded-[3rem] bg-[conic-gradient(from_120deg,rgba(34,211,238,0.28),rgba(139,92,246,0.3),rgba(255,204,0,0.2),rgba(34,211,238,0.28))] opacity-60 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative [perspective:1400px]">
        <motion.div
          animate={active ? { y: 0 } : { y: [0, -10, 0] }}
          transition={active ? { duration: 0.6 } : { duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ rotateX: tiltX, rotateY: tiltY, transformStyle: 'preserve-3d' }}
          className="relative will-change-transform"
        >
          <div className="relative rounded-[2rem] bg-[linear-gradient(140deg,rgba(34,211,238,0.75),rgba(139,92,246,0.6)_45%,rgba(255,204,0,0.45))] p-px shadow-[0_40px_120px_-40px_rgba(34,211,238,0.45)]">
            <div className="relative overflow-hidden rounded-[calc(2rem-1px)] bg-[#0a051d]/90 backdrop-blur-2xl">
              <div
                className="pointer-events-none absolute inset-0 opacity-50"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(125,211,252,0.07) 0px, rgba(125,211,252,0.07) 1px, transparent 1px, transparent 4px)',
                }}
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-28 animate-holo-scan bg-gradient-to-b from-transparent via-cyan-300/15 to-transparent"
                aria-hidden="true"
              />

              <CornerBrackets />

              <div className="relative z-10 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-cyan-200/70">
                  <span className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300/70" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
                    </span>
                    Holo-link live
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-cyan-300/10 px-2 py-0.5 ring-1 ring-inset ring-cyan-300/25">
                    <Clock3 className="h-3 w-3 text-cyan-200" /> 18s
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
                  <span>Q-02 / 08</span>
                  <span className="flex items-center gap-1 text-emerald-300/80">
                    <Signal className="h-3 w-3" /> 98% sync
                  </span>
                </div>

                <p className="mt-2 font-display text-lg font-extrabold leading-snug text-balance sm:text-xl">
                  Which planet is known as the Red Planet?
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {ANSWERS.map((answer, i) => (
                    <div
                      key={answer.key}
                      className={`${answer.bg} flex items-center gap-2.5 rounded-xl px-3 py-3 shadow-md shadow-black/20 ring-1 ring-inset ring-white/10`}
                    >
                      <Shape type={answer.shape} className="h-4 w-4 shrink-0 text-white/85" />
                      <span className="truncate text-sm font-semibold">{MOCK_OPTIONS[i]}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-cyan-300/[0.06] px-3 py-2.5 font-mono text-[11px] ring-1 ring-inset ring-cyan-300/20">
                  <span className="tracking-[0.18em] text-white/60">PIN 428 913</span>
                  <span className="flex items-center gap-1.5 font-semibold text-cyan-200">
                    <Users className="h-3.5 w-3.5" /> 24 linked
                  </span>
                </div>
              </div>

              <motion.div
                className="pointer-events-none absolute inset-0 opacity-80 mix-blend-screen"
                style={{ background: glare }}
                aria-hidden="true"
              />
            </div>
          </div>

          <div
            className="pointer-events-none absolute -left-3 -top-5 animate-holo-flicker"
            style={{ transform: 'translateZ(70px)' }}
          >
            <div className="flex items-center gap-2 rounded-2xl bg-cyan-300/15 px-3 py-2 text-xs font-bold text-cyan-100 shadow-[0_0_30px_-6px_rgba(34,211,238,0.6)] ring-1 ring-inset ring-cyan-300/40 backdrop-blur-md sm:-left-6">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-cyan-300/20 text-cyan-200">
                <Shape type="circle" className="h-3 w-3" />
              </span>
              Maya joined
            </div>
          </div>

          <div
            className="pointer-events-none absolute -bottom-6 -right-2 animate-holo-flicker [animation-delay:-3s]"
            style={{ transform: 'translateZ(90px)' }}
          >
            <div className="flex items-center gap-2 rounded-2xl bg-brand-night/85 px-3 py-2 text-xs font-bold text-white shadow-[0_0_30px_-6px_rgba(139,92,246,0.7)] ring-1 ring-inset ring-violet-300/40 backdrop-blur-md sm:-right-6">
              <Trophy className="h-4 w-4 text-accent" />
              +940 pts
            </div>
          </div>
        </motion.div>
      </div>

      <div className="pointer-events-none absolute -bottom-12 left-1/2 -translate-x-1/2" aria-hidden="true">
        <div className="h-10 w-64 rounded-[100%] bg-cyan-400/20 blur-2xl" />
        <div className="mx-auto -mt-6 h-14 w-72 animate-pulse-soft rounded-[100%] border border-cyan-300/25 [transform:rotateX(72deg)]" />
        <div className="mx-auto -mt-12 h-20 w-96 rounded-[100%] border border-violet-300/15 [transform:rotateX(72deg)]" />
      </div>
    </motion.div>
  );
}
