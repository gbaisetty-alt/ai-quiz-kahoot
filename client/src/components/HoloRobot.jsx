import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const lerp = (a, b, t) => a + (b - a) * t;

const HoloRobot = forwardRef(function HoloRobot({ className = '' }, ref) {
  const bodyRef = useRef(null);
  const headRef = useRef(null);
  const armLRef = useRef(null);
  const armRRef = useRef(null);
  const eyesRef = useRef(null);
  const antennaRef = useRef(null);
  const handLRef = useRef(null);
  const handRRef = useRef(null);
  const thumbLRef = useRef(null);
  const thumbRRef = useRef(null);
  const stateRef = useRef({
    x: 0, y: 0, lean: 0, pinch: 0, active: false,
    curls: [0, 0, 0, 0], thumb: 0,
    tx: 0, ty: 0, tLean: 0, tPinch: 0,
    tCurls: [0, 0, 0, 0], tThumb: 0,
  });

  function apply() {
    const s = stateRef.current;
    const t = performance.now() / 1000;
    const idle = s.active ? 0 : 1;
    const idleLean = Math.sin(t * 0.9) * 7 * idle;
    const idleBob = Math.sin(t * 1.2) * 5 * idle;
    const dx = s.x * 92;
    const dy = s.y * 34 + idleBob;
    const lean = s.lean * 32 + idleLean;

    bodyRef.current?.setAttribute(
      'transform',
      `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) rotate(${lean.toFixed(2)} 100 214)`,
    );
    headRef.current?.setAttribute('transform', `rotate(${(-lean * 0.4).toFixed(2)} 100 104)`);

    const openL = 1 - (s.curls[0] + s.curls[1]) / 2;
    const openR = 1 - (s.curls[2] + s.curls[3]) / 2;
    armLRef.current?.setAttribute('transform', `rotate(${(8 + openL * 72).toFixed(2)} 66 142)`);
    armRRef.current?.setAttribute('transform', `rotate(${(-(8 + openR * 72)).toFixed(2)} 134 142)`);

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

    const blink = 1 - Math.min(1, s.pinch) * 0.85;
    eyesRef.current?.setAttribute(
      'transform',
      `translate(100 84) scale(1 ${blink.toFixed(3)}) translate(-100 -84)`,
    );
    if (antennaRef.current) {
      antennaRef.current.setAttribute('opacity', (0.55 + Math.sin(t * 3.2) * 0.35).toFixed(2));
      antennaRef.current.setAttribute(
        'fill',
        s.active ? '#67e8f9' : '#ffcc00',
      );
    }
  }

  useImperativeHandle(ref, () => ({
    update(metrics) {
      const s = stateRef.current;
      if (metrics) {
        s.active = true;
        s.tx = metrics.x;
        s.ty = metrics.y;
        s.tLean = metrics.lean;
        s.tPinch = metrics.pinch;
        s.tCurls = metrics.curls ?? [0, 0, 0, 0];
        s.tThumb = metrics.thumb ?? 0;
      } else {
        s.active = false;
        s.tx = 0;
        s.ty = 0;
        s.tLean = 0;
        s.tPinch = 0;
        s.tCurls = [0, 0, 0, 0];
        s.tThumb = 0;
      }
    },
  }), []);

  useEffect(() => {
    let raf = 0;
    const step = () => {
      const s = stateRef.current;
      s.x = lerp(s.x, s.tx, 0.16);
      s.y = lerp(s.y, s.ty, 0.16);
      s.lean = lerp(s.lean, s.tLean, 0.12);
      s.pinch = lerp(s.pinch, s.tPinch, 0.2);
      for (let i = 0; i < 4; i += 1) {
        s.curls[i] = lerp(s.curls[i], s.tCurls[i], 0.2);
      }
      s.thumb = lerp(s.thumb, s.tThumb, 0.2);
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

      <ellipse cx="100" cy="228" rx="58" ry="12" fill="url(#bolt-base)" />
      <ellipse cx="100" cy="224" rx="34" ry="6" fill="none" stroke="rgba(125,211,252,0.35)" strokeWidth="1" />

      <g ref={bodyRef}>
        <g filter="url(#bolt-glow)">
          <path
            d="M84 196 L116 196 L109 214 Q100 220 91 214 Z"
            fill="url(#bolt-body)"
            stroke="rgba(56,189,248,0.55)"
            strokeWidth="1.4"
          />
          <rect x="72" y="132" width="56" height="66" rx="18" fill="url(#bolt-body)" stroke="rgba(56,189,248,0.6)" strokeWidth="1.6" />
          <rect x="84" y="150" width="32" height="20" rx="6" fill="#06101d" stroke="rgba(125,211,252,0.35)" strokeWidth="1" />
          <circle cx="100" cy="160" r="5" fill="#ffcc00" opacity="0.95" />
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
            <path d="M92 114 Q100 118 108 114" stroke="rgba(125,211,252,0.6)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        </g>
      </g>
    </svg>
  );
});

export default HoloRobot;
