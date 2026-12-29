import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const wrapAngle = (a) => {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
};

const DANCE_TIME = 18;
const WAVE_TIME = 2.2;
const JUMP_TIME = 0.75;
const SPIN_TIME = 0.9;
const NOD_TIME = 0.6;

const HoloRobot = forwardRef(function HoloRobot({ className = '' }, ref) {
  const bodyRef = useRef(null);
  const headRef = useRef(null);
  const armLRef = useRef(null);
  const armRRef = useRef(null);
  const eyesRef = useRef(null);
  const mouthRef = useRef(null);
  const coreRef = useRef(null);
  const antennaRef = useRef(null);
  const baseRef = useRef(null);
  const handLRef = useRef(null);
  const handRRef = useRef(null);
  const thumbLRef = useRef(null);
  const thumbRRef = useRef(null);
  const thighLRef = useRef(null);
  const thighRRef = useRef(null);
  const kneeLRef = useRef(null);
  const kneeRRef = useRef(null);
  const stateRef = useRef({
    x: 0, y: 0, lean: 0, pinch: 0, active: false,
    curls: [0, 0, 0, 0], thumb: 0,
    tx: 0, ty: 0, tLean: 0, tPinch: 0,
    tCurls: [0, 0, 0, 0], tThumb: 0,
    tRoll: 0, roll: 0, rollAcc: 0, havePrev: false, lastX: 0,
    tEnergy: 0, energy: 0,
    bob: 0, bobVel: 0, turn: 0, act: 0, beat: 0,
    tLegL: 0, tLegR: 0, tBendL: 0, tBendR: 0,
    legL: 0, legR: 0, bendL: 0, bendR: 0,
    legActive: false,
    tPoseLean: 0, poseLean: 0,
    tArmL: 0, tArmR: 0, armL: 0, armR: 0,
    armLActive: false, armRActive: false,
    tHeadTilt: 0, headTilt: 0,
    tLookX: 0, lookX: 0,
    tDance: false, danceT: 0, dance: 0,
    tSleep: false, sleep: 0,
    waveT: 0, jumpT: 0, spinT: 0, nodT: 0,
    talkT: 0, talk: 0,
  });

  function apply() {
    const s = stateRef.current;
    const t = performance.now() / 1000;
    const awake = 1 - s.sleep;
    const idle = (1 - s.act) * awake;
    const beat = s.beat;
    const dance = s.dance;

    const idleLean = Math.sin(t * 0.9) * 6 * idle;
    const swayX = Math.sin(t * 1.1) * 2.4 * idle;
    const swayY = Math.sin(t * 1.3) * 2.2 * idle + Math.sin(t * 0.8) * 1.4 * s.sleep;
    const danceSway = Math.sin(beat * 0.5) * (3 + s.energy * 6 + dance * 9) * awake;
    const hop = Math.abs(Math.sin(beat)) * (2.5 + s.energy * 10 + dance * 13) * awake;
    const jumpEnv = s.jumpT > 0 ? Math.sin((1 - s.jumpT / JUMP_TIME) * Math.PI) : 0;
    const lean =
      (s.lean * 32 + s.poseLean * 26 + idleLean + Math.sin(beat * 2) * (1.5 + s.energy * 3 + dance * 2)) * awake +
      s.sleep * 9;

    const spinK = s.spinT > 0 ? 1 - s.spinT / SPIN_TIME : 0;
    const spinAngle = spinK > 0 ? (1 - Math.pow(1 - spinK, 2)) * Math.PI * 2 : 0;
    const turn = s.turn + spinAngle;
    const spinScale = Math.max(0.32, Math.abs(Math.cos(turn)));
    const skew = Math.sin(turn) * 4;

    bodyRef.current?.setAttribute(
      'transform',
      `translate(${(swayX + danceSway).toFixed(2)} ${(swayY - s.bob - hop - jumpEnv * 26 + s.sleep * 4).toFixed(2)}) ` +
        `rotate(${lean.toFixed(2)} 100 214) ` +
        `translate(100 214) scale(${spinScale.toFixed(3)} 1) skewY(${skew.toFixed(2)}) translate(-100 -214)`,
    );

    const nodT = s.nodT > 0 ? Math.sin((1 - s.nodT / NOD_TIME) * Math.PI * 2) * 5 : 0;
    const nod =
      Math.sin(beat * 2) * (1.6 + s.energy * 4) * (0.35 + idle * 0.65) * awake +
      s.talk * Math.sin(t * 13) * 2.4;
    headRef.current?.setAttribute(
      'transform',
      `translate(0 ${(nodT + s.sleep * 2).toFixed(2)}) rotate(${(-lean * 0.4 + nod + s.headTilt).toFixed(2)} 100 104)`,
    );

    const openL = 1 - (s.curls[0] + s.curls[1]) / 2;
    const openR = 1 - (s.curls[2] + s.curls[3]) / 2;
    const swing = Math.sin(beat) * (idle * 10 + s.energy * 18) * awake;
    const flare = Math.abs(Math.sin(beat + 1.1)) * (s.energy * 16 + dance * 14) * awake;
    let armLdeg = 8 + openL * 72 + swing + flare;
    let armRdeg = -(8 + openR * 72) - swing - flare;

    if (s.armLActive) armLdeg = s.armL + swing * 0.25 + flare * 0.3;
    if (s.armRActive) armRdeg = -s.armR - swing * 0.25 - flare * 0.3;

    if (dance > 0.02) {
      const danceL = 95 + Math.sin(beat * 2) * 55;
      const danceR = 95 + Math.sin(beat * 2 + Math.PI) * 55;
      if (!s.armLActive) armLdeg = lerp(armLdeg, danceL, dance);
      if (!s.armRActive) armRdeg = lerp(armRdeg, -danceR, dance);
    }

    if (s.jumpT > 0) {
      armLdeg += jumpEnv * 42;
      armRdeg -= jumpEnv * 42;
    }

    if (s.waveT > 0) {
      const waveEnv = Math.min(1, s.waveT * 6, (WAVE_TIME - s.waveT) * 6);
      const waveAngle = -(140 + Math.sin(s.waveT * 15) * 24);
      armRdeg = lerp(armRdeg, waveAngle, waveEnv);
    }

    armLRef.current?.setAttribute('transform', `rotate(${armLdeg.toFixed(2)} 66 142)`);
    armRRef.current?.setAttribute('transform', `rotate(${armRdeg.toFixed(2)} 134 142)`);

    const leftCurls = [s.curls[0], s.curls[1], s.curls[2]];
    const rightCurls = [s.curls[1], s.curls[2], s.curls[3]];
    if (handLRef.current) {
      [...handLRef.current.children].forEach((finger, i) => {
        finger.setAttribute('transform', `rotate(${(leftCurls[i] * 58).toFixed(2)} ${61 + i * 5} 190)`);
      });
    }
    if (handRRef.current) {
      [...handRRef.current.children].forEach((finger, i) => {
        finger.setAttribute('transform', `rotate(${(-rightCurls[i] * 58).toFixed(2)} ${131 + i * 5} 190)`);
      });
    }
    thumbLRef.current?.setAttribute('transform', `rotate(${(s.thumb * 40).toFixed(2)} 60 188.5)`);
    thumbRRef.current?.setAttribute('transform', `rotate(${(-s.thumb * 40).toFixed(2)} 140 188.5)`);

    const shuffleL = Math.sin(beat) * (idle * 7 + s.energy * 6) * awake;
    const shuffleR = Math.sin(beat + Math.PI) * (idle * 7 + s.energy * 6) * awake;
    thighLRef.current?.setAttribute(
      'transform',
      `rotate(${(s.legL * 58 + shuffleL + jumpEnv * 22).toFixed(2)} 88 198)`,
    );
    thighRRef.current?.setAttribute(
      'transform',
      `rotate(${(-(s.legR * 58) + shuffleR - jumpEnv * 22).toFixed(2)} 112 198)`,
    );
    kneeLRef.current?.setAttribute(
      'transform',
      `rotate(${(s.bendL * 64 + jumpEnv * 46 + Math.max(0, -shuffleL) * 1.6).toFixed(2)} 88 212)`,
    );
    kneeRRef.current?.setAttribute(
      'transform',
      `rotate(${(-(s.bendR * 64) - jumpEnv * 46 - Math.max(0, -shuffleR) * 1.6).toFixed(2)} 112 212)`,
    );

    const blinkCycle = t % 4.3;
    const naturalBlink = blinkCycle < 0.11 ? 0.12 : 1;
    const blink = Math.max(
      0.05,
      (1 - Math.min(1, s.pinch) * 0.85) * (1 - s.sleep * 0.92) * naturalBlink,
    );
    const widen = 1 + s.energy * 0.12 + s.talk * 0.1 + dance * 0.06;
    const lookX = s.lookX * 4.5;
    eyesRef.current?.setAttribute(
      'transform',
      `translate(${(100 + lookX).toFixed(2)} 84) scale(${widen.toFixed(3)} ${blink.toFixed(3)}) translate(-100 -84)`,
    );
    const mouthOpen =
      s.talk * (0.45 + 0.55 * Math.abs(Math.sin(t * 17))) +
      dance * 0.2 * (0.5 + 0.5 * Math.sin(beat * 2));
    mouthRef.current?.setAttribute('d', `M92 114 Q100 ${(118 + mouthOpen * 9).toFixed(2)} 108 114`);
    if (coreRef.current) {
      coreRef.current.setAttribute('r', (5 + s.talk * 1.6 + dance * 1.2 + Math.sin(t * 8) * s.talk * 0.6).toFixed(2));
      coreRef.current.setAttribute('fill', s.talk > 0.1 ? '#7dd3fc' : '#ffcc00');
    }
    if (antennaRef.current) {
      const glow = 0.55 + Math.sin(t * (3.2 + s.energy * 4 + s.talk * 2)) * 0.35;
      antennaRef.current.setAttribute('opacity', (Math.max(0.12, glow) * awake).toFixed(2));
      antennaRef.current.setAttribute('fill', s.active ? '#67e8f9' : '#ffcc00');
    }
    if (baseRef.current) {
      const pulse = (1 + Math.sin(beat) * 0.1 + s.energy * 0.22 + dance * 0.16) * awake;
      baseRef.current.setAttribute('rx', (58 * Math.max(0.6, pulse)).toFixed(1));
      baseRef.current.setAttribute('opacity', ((0.75 + Math.sin(beat) * 0.2) * awake).toFixed(2));
    }
  }

  useImperativeHandle(ref, () => ({
    update(metrics) {
      const s = stateRef.current;
      if (metrics) {
        s.active = true;
        const dRoll = wrapAngle((metrics.roll ?? 0) - s.tRoll);
        const prevY = s.ty;
        s.tx = metrics.x;
        s.ty = metrics.y;
        s.tLean = metrics.lean;
        s.tPinch = metrics.pinch;
        s.tCurls = metrics.curls ?? [0, 0, 0, 0];
        s.tThumb = metrics.thumb ?? 0;
        s.tRoll = metrics.roll ?? 0;
        const legs = metrics.legs;
        if (legs) {
          s.legActive = true;
          s.tLegL = legs.l ?? 0;
          s.tLegR = legs.r ?? 0;
          s.tBendL = legs.bendL ?? 0;
          s.tBendR = legs.bendR ?? 0;
        } else {
          s.legActive = false;
          s.tLegL = 0;
          s.tLegR = 0;
          s.tBendL = 0;
          s.tBendR = 0;
        }
        const body = metrics.body;
        if (body) {
          s.tPoseLean = body.lean ?? 0;
          s.tHeadTilt = body.headTilt ?? 0;
          s.tLookX = body.lookX ?? 0;
          s.armLActive = body.armL != null;
          s.armRActive = body.armR != null;
          if (s.armLActive) s.tArmL = body.armL;
          if (s.armRActive) s.tArmR = body.armR;
        } else {
          s.tPoseLean = 0;
          s.tHeadTilt = 0;
          s.tLookX = 0;
          s.armLActive = false;
          s.armRActive = false;
        }
        if (s.havePrev) {
          if (Math.abs(dRoll) > 0.02) s.rollAcc += dRoll;
          const dy = s.ty - prevY;
          const dx = s.tx - s.lastX;
          s.bobVel += -dy * 220;
          s.tEnergy = clamp(Math.abs(dRoll) * 2.4 + Math.hypot(dx, dy) * 3.2, 0, 1);
        }
        s.lastX = s.tx;
        s.havePrev = true;
      } else {
        s.active = false;
        s.havePrev = false;
        s.tx = 0;
        s.ty = 0;
        s.tLean = 0;
        s.tPinch = 0;
        s.tCurls = [0, 0, 0, 0];
        s.tThumb = 0;
        s.tRoll = 0;
        s.tEnergy = 0;
        s.legActive = false;
        s.tLegL = 0;
        s.tLegR = 0;
        s.tBendL = 0;
        s.tBendR = 0;
        s.tPoseLean = 0;
        s.tHeadTilt = 0;
        s.tLookX = 0;
        s.armLActive = false;
        s.armRActive = false;
      }
    },
    command(name, seconds) {
      const s = stateRef.current;
      switch (name) {
        case 'dance':
          s.tDance = true;
          s.danceT = seconds ?? DANCE_TIME;
          s.tSleep = false;
          break;
        case 'stop':
          s.tDance = false;
          s.danceT = 0;
          s.tSleep = false;
          s.waveT = 0;
          s.jumpT = 0;
          s.spinT = 0;
          s.nodT = 0;
          break;
        case 'jump':
          s.jumpT = JUMP_TIME;
          break;
        case 'wave':
          s.waveT = WAVE_TIME;
          break;
        case 'spin':
          s.spinT = SPIN_TIME;
          break;
        case 'nod':
          s.nodT = NOD_TIME;
          break;
        case 'sleep':
          s.tSleep = true;
          s.tDance = false;
          s.danceT = 0;
          s.waveT = 0;
          s.jumpT = 0;
          break;
        case 'wake':
          s.tSleep = false;
          s.jumpT = 0.55;
          break;
        case 'follow':
          s.tSleep = false;
          s.tDance = false;
          s.danceT = 0;
          break;
        case 'talk':
          s.talkT = seconds ?? 2;
          break;
        default:
          break;
      }
    },
  }), []);

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const step = (now) => {
      const s = stateRef.current;
      const dt = clamp((now - prev) / 1000, 0.001, 0.05);
      prev = now;

      s.act = lerp(s.act, s.active ? 1 : 0, Math.min(1, dt * 5));
      s.roll = lerp(s.roll, s.tRoll, Math.min(1, dt * 12));
      s.lean = lerp(s.lean, s.tLean, Math.min(1, dt * 10));
      s.tEnergy = lerp(s.tEnergy, 0, Math.min(1, dt * 0.7));
      s.energy = lerp(s.energy, s.tEnergy, Math.min(1, dt * 6));
      s.pinch = lerp(s.pinch, s.tPinch, Math.min(1, dt * 12));
      s.thumb = lerp(s.thumb, s.tThumb, Math.min(1, dt * 12));
      for (let i = 0; i < 4; i += 1) {
        s.curls[i] = lerp(s.curls[i], s.tCurls[i], Math.min(1, dt * 12));
      }
      s.legL = lerp(s.legL, s.tLegL, Math.min(1, dt * 8));
      s.legR = lerp(s.legR, s.tLegR, Math.min(1, dt * 8));
      s.bendL = lerp(s.bendL, s.tBendL, Math.min(1, dt * 8));
      s.bendR = lerp(s.bendR, s.tBendR, Math.min(1, dt * 8));

      s.poseLean = lerp(s.poseLean, s.tPoseLean, Math.min(1, dt * 8));
      s.armL = lerp(s.armL, s.tArmL, Math.min(1, dt * 10));
      s.armR = lerp(s.armR, s.tArmR, Math.min(1, dt * 10));
      s.headTilt = lerp(s.headTilt, s.tHeadTilt, Math.min(1, dt * 8));
      s.lookX = lerp(s.lookX, s.tLookX, Math.min(1, dt * 8));

      if (s.danceT > 0) {
        s.danceT = Math.max(0, s.danceT - dt);
        if (s.danceT === 0) s.tDance = false;
      }
      s.dance = lerp(s.dance, s.tDance ? 1 : 0, Math.min(1, dt * 4));
      s.sleep = lerp(s.sleep, s.tSleep ? 1 : 0, Math.min(1, dt * 3));
      s.waveT = Math.max(0, s.waveT - dt);
      s.jumpT = Math.max(0, s.jumpT - dt);
      s.spinT = Math.max(0, s.spinT - dt);
      s.nodT = Math.max(0, s.nodT - dt);
      s.talkT = Math.max(0, s.talkT - dt);
      s.talk = lerp(s.talk, s.talkT > 0 ? 1 : 0, Math.min(1, dt * 9));

      s.bobVel += -s.bob * 30 * dt;
      s.bobVel *= Math.pow(0.06, dt);
      s.bob = clamp(s.bob + s.bobVel * dt, -30, 30);

      if (s.active) {
        s.turn = lerp(s.turn, -s.rollAcc, Math.min(1, dt * 6));
      } else {
        s.rollAcc = lerp(s.rollAcc, 0, Math.min(1, dt * 2));
        const t = now / 1000;
        const idleTurn =
          (Math.sin(t * 0.55) * 0.42 + Math.sin(t * 0.23 + 1.3) * 0.3) * (1 - s.sleep);
        s.turn = lerp(s.turn, idleTurn, Math.min(1, dt * 2));
      }

      s.beat += dt * (1.5 + s.energy * 4.5 + (1 - s.act) * 0.9 + s.dance * 3.2) * (1 - s.sleep * 0.85);
      apply();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <svg
      viewBox="0 0 200 240"
      className={className}
      aria-hidden="true"
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id="bolt-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#123049" />
          <stop offset="55%" stopColor="#0a1c2e" />
          <stop offset="100%" stopColor="#071322" />
        </linearGradient>
        <linearGradient id="bolt-visor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0b2536" />
          <stop offset="100%" stopColor="#050f1c" />
        </linearGradient>
        <radialGradient id="bolt-base" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(34,211,238,0.55)" />
          <stop offset="100%" stopColor="rgba(34,211,238,0)" />
        </radialGradient>
        <filter id="bolt-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse ref={baseRef} cx="100" cy="228" rx="58" ry="12" fill="url(#bolt-base)" />
      <ellipse cx="100" cy="224" rx="34" ry="6" fill="none" stroke="rgba(125,211,252,0.35)" strokeWidth="1" />

      <g ref={bodyRef}>
        <g filter="url(#bolt-glow)">
          <g ref={thighLRef}>
            <rect x="84.5" y="194" width="7" height="18" rx="3.5" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.55)" strokeWidth="1.2" />
            <g ref={kneeLRef}>
              <circle cx="88" cy="212" r="3" fill="#0a1c2e" stroke="#7dd3fc" strokeWidth="1.2" />
              <rect x="85.5" y="212" width="5" height="11" rx="2.5" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.5)" strokeWidth="1.1" />
              <rect x="82" y="222" width="11" height="4" rx="2" fill="#7dd3fc" opacity="0.9" />
            </g>
          </g>
          <g ref={thighRRef}>
            <rect x="108.5" y="194" width="7" height="18" rx="3.5" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.55)" strokeWidth="1.2" />
            <g ref={kneeRRef}>
              <circle cx="112" cy="212" r="3" fill="#0a1c2e" stroke="#7dd3fc" strokeWidth="1.2" />
              <rect x="109.5" y="212" width="5" height="11" rx="2.5" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.5)" strokeWidth="1.1" />
              <rect x="107" y="222" width="11" height="4" rx="2" fill="#7dd3fc" opacity="0.9" />
            </g>
          </g>
          <rect x="72" y="132" width="56" height="66" rx="18" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.6)" strokeWidth="1.6" />
          <rect x="84" y="150" width="32" height="20" rx="6" fill="#06101d" stroke="rgba(125,211,252,0.35)" strokeWidth="1" />
          <circle ref={coreRef} cx="100" cy="160" r="5" fill="#ffcc00" opacity="0.95" />
          <rect x="88" y="176" width="24" height="4" rx="2" fill="rgba(125,211,252,0.35)" />

          <g ref={armLRef}>
            <rect x="60" y="140" width="11" height="42" rx="5.5" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.55)" strokeWidth="1.4" />
            <circle cx="65.5" cy="186" r="6.5" fill="#0a1c2e" stroke="#7dd3fc" strokeWidth="1.6" />
            <g ref={handLRef}>
              <rect x="59.5" y="189" width="3" height="10" rx="1.5" fill="#7dd3fc" opacity="0.9" />
              <rect x="64.5" y="189" width="3" height="10" rx="1.5" fill="#7dd3fc" opacity="0.9" />
              <rect x="69.5" y="189" width="3" height="10" rx="1.5" fill="#7dd3fc" opacity="0.9" />
            </g>
            <line ref={thumbLRef} x1="60" y1="188.5" x2="56" y2="193.5" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
          </g>
          <g ref={armRRef}>
            <rect x="129" y="140" width="11" height="42" rx="5.5" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.55)" strokeWidth="1.4" />
            <circle cx="134.5" cy="186" r="6.5" fill="#0a1c2e" stroke="#7dd3fc" strokeWidth="1.6" />
            <g ref={handRRef}>
              <rect x="129.5" y="189" width="3" height="10" rx="1.5" fill="#7dd3fc" opacity="0.9" />
              <rect x="134.5" y="189" width="3" height="10" rx="1.5" fill="#7dd3fc" opacity="0.9" />
              <rect x="139.5" y="189" width="3" height="10" rx="1.5" fill="#7dd3fc" opacity="0.9" />
            </g>
            <line ref={thumbRRef} x1="140" y1="188.5" x2="144" y2="193.5" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
          </g>

          <g ref={headRef}>
            <line x1="100" y1="66" x2="100" y2="48" stroke="rgba(125,211,252,0.6)" strokeWidth="2" />
            <circle ref={antennaRef} cx="100" cy="44" r="4.5" fill="#ffcc00" />
            <rect x="66" y="64" width="68" height="58" rx="18" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.65)" strokeWidth="1.8" />
            <rect x="57" y="80" width="8" height="20" rx="4" fill="#0a1c2e" stroke="rgba(56,189,248,0.5)" strokeWidth="1.2" />
            <rect x="135" y="80" width="8" height="20" rx="4" fill="#0a1c2e" stroke="rgba(56,189,248,0.5)" strokeWidth="1.2" />
            <rect x="74" y="74" width="52" height="34" rx="12" fill="url(#bolt-visor)" stroke="rgba(125,211,252,0.45)" strokeWidth="1.2" />
            <g ref={eyesRef}>
              <rect x="83" y="82" width="11" height="14" rx="5" fill="#7dd3fc" filter="url(#bolt-glow)" />
              <rect x="106" y="82" width="11" height="14" rx="5" fill="#7dd3fc" filter="url(#bolt-glow)" />
            </g>
            <path ref={mouthRef} d="M92 114 Q100 118 108 114" stroke="rgba(125,211,252,0.6)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </svg>
  );
});

export default HoloRobot;
