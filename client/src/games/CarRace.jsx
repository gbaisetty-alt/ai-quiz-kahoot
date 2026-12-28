import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, RotateCcw, Trophy, X } from 'lucide-react';
import Button from '../components/Button.jsx';

const W = 420;
const H = 600;
const PLAYER_Y = H - 112;
const LANES = [79, 210, 341];
const TRAFFIC_COLORS = ['#ff5f6d', '#ffb84d', '#ffd166', '#a78bfa', '#34d399', '#f472b6'];

export function raceConfig(level) {
  return {
    target: 1900 + level * 95,
    speed: 170 + level * 5,
    interval: Math.max(0.3, 1.15 - level * 0.0082),
    swervers: level >= 25,
    oncoming: level >= 50,
    doubles: level >= 75,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, x, y, color, { facingUp = true, glow = null, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (!facingUp) ctx.rotate(Math.PI);

  ctx.shadowColor = glow || 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = glow ? 20 : 8;
  ctx.shadowOffsetY = glow ? 0 : 3;
  roundRect(ctx, -18, -34, 36, 68, 9);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  roundRect(ctx, -13, -17, 26, 16, 4);
  ctx.fillStyle = 'rgba(10,18,38,0.78)';
  ctx.fill();
  roundRect(ctx, -12, 11, 24, 11, 3);
  ctx.fillStyle = 'rgba(10,18,38,0.55)';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-3, -30, 6, 61);

  ctx.fillStyle = '#0b0f18';
  ctx.fillRect(-21, -22, 5, 14);
  ctx.fillRect(16, -22, 5, 14);
  ctx.fillRect(-21, 10, 5, 14);
  ctx.fillRect(16, 10, 5, 14);

  ctx.fillStyle = '#fff7cc';
  ctx.fillRect(-15, -36, 8, 4);
  ctx.fillRect(7, -36, 8, 4);
  ctx.fillStyle = '#ff4d5a';
  ctx.fillRect(-15, 32, 7, 3);
  ctx.fillRect(8, 32, 7, 3);
  ctx.restore();
}

export default function CarRace({ level, onClear, onNext, onExit }) {
  const canvasRef = useRef(null);
  const pressRef = useRef({ left: false, right: false });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const cfg = raceConfig(level);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const press = pressRef.current;
    press.left = false;
    press.right = false;
    press.dragX = null;
    setResult(null);

    const g = {
      x: W / 2,
      vx: 0,
      dist: 0,
      lives: 3,
      obstacles: [],
      spawnAt: 0.5,
      invuln: 0,
      offset: 0,
      t: 0,
      shake: 0,
      flash: 0,
      status: 'playing',
    };
    const keys = { left: false, right: false, dragX: null };

    const spawn = () => {
      const count = cfg.doubles && Math.random() < 0.3 ? 2 : 1;
      const taken = new Set();
      for (let i = 0; i < count; i += 1) {
        const lane = Math.floor(Math.random() * 3);
        if (taken.has(lane)) continue;
        if (g.obstacles.some((o) => o.lane === lane && o.y < 170 && o.y > -130)) continue;
        taken.add(lane);
        const roll = Math.random();
        let kind = 'traffic';
        if (cfg.oncoming && roll < 0.28) kind = 'oncoming';
        else if (cfg.swervers && roll > 0.74) kind = 'swerver';
        const vy =
          kind === 'oncoming'
            ? cfg.speed * (1.05 + Math.random() * 0.14)
            : kind === 'swerver'
              ? cfg.speed * (0.5 + Math.random() * 0.08)
              : cfg.speed * (0.45 + Math.random() * 0.12);
        g.obstacles.push({
          lane,
          baseX: LANES[lane],
          x: LANES[lane],
          y: -70 - i * 20,
          vy,
          kind,
          phase: Math.random() * 6.28,
          color:
            kind === 'oncoming'
              ? '#fb7185'
              : kind === 'swerver'
                ? '#c084fc'
                : TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
        });
      }
    };

    const finish = (type) => {
      if (g.status !== 'playing') return;
      g.status = type;
      const score = level * 100 + (type === 'won' ? g.lives * 50 : 0);
      setResult({ type, score });
      if (type === 'won') onClear?.(score);
    };

    const update = (dt) => {
      g.t += dt;
      const left = keys.left || press.left;
      const right = keys.right || press.right;
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      const dragX = keys.dragX ?? press.dragX;
      const maxV = 320 + level * 1.6;
      if (dragX != null) {
        g.x += (dragX - g.x) * Math.min(1, dt * 14);
        g.vx = 0;
      } else {
        g.vx += (dir * maxV - g.vx) * Math.min(1, dt * 12);
        g.x += g.vx * dt;
      }
      g.x = Math.max(30, Math.min(W - 30, g.x));
      g.dist += cfg.speed * dt;
      g.offset += cfg.speed * dt;
      g.invuln = Math.max(0, g.invuln - dt);
      g.shake = Math.max(0, g.shake - dt * 3);
      g.flash = Math.max(0, g.flash - dt * 4);

      g.spawnAt -= dt;
      if (g.spawnAt <= 0) {
        g.spawnAt = cfg.interval * (0.78 + Math.random() * 0.5);
        spawn();
      }

      for (const o of g.obstacles) {
        o.y += o.vy * dt;
        if (o.kind === 'swerver') {
          o.x = o.baseX + Math.sin(g.t * 2.1 + o.phase) * 30;
        }
      }
      g.obstacles = g.obstacles.filter((o) => o.y < H + 90 && !o.dead);

      for (const o of g.obstacles) {
        if (
          Math.abs(o.x - g.x) < 34 &&
          Math.abs(o.y - PLAYER_Y) < 62 &&
          g.invuln <= 0
        ) {
          o.dead = true;
          g.lives -= 1;
          g.invuln = 1.8;
          g.shake = 1;
          g.flash = 1;
          if (g.lives <= 0) {
            g.obstacles = g.obstacles.filter((item) => !item.dead);
            finish('lost');
            return;
          }
        }
      }
      g.obstacles = g.obstacles.filter((o) => !o.dead);

      if (g.dist >= cfg.target) finish('won');
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      ctx.save();
      if (g.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 9 * g.shake, (Math.random() - 0.5) * 9 * g.shake);
      }

      ctx.fillStyle = '#070b16';
      ctx.fillRect(-20, -20, W + 40, H + 40);

      // roadside glow
      const sideGlow = ctx.createLinearGradient(0, 0, 30, 0);
      sideGlow.addColorStop(0, 'rgba(34,211,238,0.25)');
      sideGlow.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.fillStyle = sideGlow;
      ctx.fillRect(0, 0, 30, H);
      const sideGlowR = ctx.createLinearGradient(W, 0, W - 30, 0);
      sideGlowR.addColorStop(0, 'rgba(255,204,0,0.22)');
      sideGlowR.addColorStop(1, 'rgba(255,204,0,0)');
      ctx.fillStyle = sideGlowR;
      ctx.fillRect(W - 30, 0, 30, H);

      // road edges
      ctx.strokeStyle = 'rgba(125,211,252,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(14, H);
      ctx.moveTo(W - 14, 0);
      ctx.lineTo(W - 14, H);
      ctx.stroke();

      // lane dashes scrolling down
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 4;
      ctx.setLineDash([26, 34]);
      ctx.lineDashOffset = -g.offset;
      ctx.beginPath();
      for (const lx of [144.5, 275.5]) {
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, H);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      for (const o of g.obstacles) {
        drawCar(ctx, o.x, o.y, o.color, {
          facingUp: o.kind !== 'oncoming',
          alpha: o.kind === 'oncoming' ? 0.96 : 1,
        });
      }

      // player thruster flecks
      const flicker = 0.6 + Math.sin(g.t * 40) * 0.25;
      ctx.fillStyle = `rgba(34,211,238,${0.5 * flicker})`;
      ctx.beginPath();
      ctx.moveTo(g.x - 9, PLAYER_Y + 35);
      ctx.lineTo(g.x + 9, PLAYER_Y + 35);
      ctx.lineTo(g.x, PLAYER_Y + 35 + 16 * flicker);
      ctx.closePath();
      ctx.fill();

      const blink = g.invuln > 0 && Math.floor(g.invuln * 12) % 2 === 0 ? 0.35 : 1;
      drawCar(ctx, g.x, PLAYER_Y, '#22d3ee', { glow: 'rgba(34,211,238,0.9)', alpha: blink });

      ctx.restore();

      if (g.flash > 0) {
        ctx.fillStyle = `rgba(255,80,90,${g.flash * 0.28})`;
        ctx.fillRect(0, 0, W, H);
      }

      // HUD
      const progress = Math.min(1, g.dist / cfg.target);
      roundRect(ctx, W / 2 - 72, 18, 144, 9, 4.5);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fill();
      if (progress > 0.02) {
        roundRect(ctx, W / 2 - 72, 18, 144 * progress, 9, 4.5);
        ctx.fillStyle = '#ffcc00';
        ctx.fill();
      }
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(`LV ${level}`, 20, 22);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillText(`${Math.max(0, Math.round(cfg.target - g.dist))} m to go`, W / 2, 40);
      ctx.textAlign = 'right';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = i < g.lives ? '#ff4d6a' : 'rgba(255,255,255,0.18)';
        ctx.fillText('♥', W - 20 - i * 20, 23);
      }
    };

    let raf = 0;
    let last = performance.now();
    let alive = true;
    const frame = (now) => {
      if (!alive) return;
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (g.status === 'playing') update(dt);
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const down = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
        else keys.right = true;
        e.preventDefault();
      }
    };
    const up = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    };

    const pointerX = (e) => {
      const rect = canvas.getBoundingClientRect();
      return ((e.clientX - rect.left) / rect.width) * W;
    };
    const onPointerDown = (e) => {
      keys.dragX = pointerX(e);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture issues
      }
    };
    const onPointerMove = (e) => {
      if (keys.dragX != null) keys.dragX = pointerX(e);
    };
    const onPointerUp = () => {
      keys.dragX = null;
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, attempt]);

  return (
    <div className="glass relative mx-auto w-full max-w-[480px] overflow-hidden rounded-3xl p-3 sm:p-5">
      <div className="relative mx-auto w-full max-w-[420px]">
        <canvas
          ref={canvasRef}
          className="block w-full touch-none select-none rounded-2xl shadow-2xl ring-1 ring-inset ring-white/15"
          style={{ aspectRatio: `${W} / ${H}` }}
          aria-label={`Car racing level ${level}`}
        />

        {result && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-brand-night/90 px-6 text-center backdrop-blur-sm">
            <span
              className={`grid h-16 w-16 place-items-center rounded-2xl ${
                result.type === 'won' ? 'bg-accent/20 text-accent' : 'bg-answer-red/20 text-[#ffb3c1]'
              }`}
            >
              {result.type === 'won' ? <Trophy className="h-8 w-8" /> : <X className="h-8 w-8" />}
            </span>
            <h3 className="font-display text-2xl font-extrabold">
              {result.type === 'won' ? `Level ${level} cleared!` : 'Crashed out'}
            </h3>
            <p className="text-sm text-white/60">
              {result.type === 'won'
                ? `You reached the finish with ${result.score} points.`
                : `Traffic wins this round — ${cfg.target} m was the target.`}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {result.type === 'won' && onNext && (
                <Button onClick={onNext}>
                  Next level <ArrowRight className="h-4 w-4" />
                </Button>
              )}
              <Button variant={result.type === 'won' ? 'glass' : 'primary'} onClick={() => setAttempt((a) => a + 1)}>
                <RotateCcw className="h-4 w-4" /> {result.type === 'won' ? 'Replay' : 'Try again'}
              </Button>
              <Button variant="outline" onClick={onExit}>
                Levels
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto mt-3 flex max-w-[420px] items-center justify-between gap-3">
        <button
          type="button"
          aria-label="Steer left"
          onPointerDown={() => {
            pressRef.current.left = true;
          }}
          onPointerUp={() => {
            pressRef.current.left = false;
          }}
          onPointerLeave={() => {
            pressRef.current.left = false;
          }}
          onPointerCancel={() => {
            pressRef.current.left = false;
          }}
          className="grid h-14 flex-1 place-items-center rounded-2xl bg-white/10 text-white/80 ring-1 ring-inset ring-white/15 transition active:translate-y-px active:bg-accent/30 select-none touch-none"
        >
          <ChevronLeft className="h-7 w-7" />
        </button>
        <p className="hidden shrink-0 text-center text-[11px] leading-snug text-white/40 sm:block">
          Arrow keys / A D,
          <br />
          drag, or hold the pads
        </p>
        <button
          type="button"
          aria-label="Steer right"
          onPointerDown={() => {
            pressRef.current.right = true;
          }}
          onPointerUp={() => {
            pressRef.current.right = false;
          }}
          onPointerLeave={() => {
            pressRef.current.right = false;
          }}
          onPointerCancel={() => {
            pressRef.current.right = false;
          }}
          className="grid h-14 flex-1 place-items-center rounded-2xl bg-white/10 text-white/80 ring-1 ring-inset ring-white/15 transition active:translate-y-px active:bg-accent/30 select-none touch-none"
        >
          <ChevronRight className="h-7 w-7" />
        </button>
      </div>
    </div>
  );
}
