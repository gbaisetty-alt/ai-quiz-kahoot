import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Loader2, X } from 'lucide-react';
import Shape from './Shape.jsx';
import { ANSWERS } from '../lib/answers.js';
import { getHandLandmarker } from '../lib/handLandmarker.js';

const DWELL_MS = 1000;

const hexToRgba = (hex, alpha) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

export default function HandAnswer({ disabled = false, onPick, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(0);
  const lastTimeRef = useRef(-1);
  const dwellRef = useRef({ index: -1, since: 0 });
  const hoveredRef = useRef(-1);
  const progressRef = useRef(0);
  const tipRef = useRef(null);
  const lockedRef = useRef(false);
  const disabledRef = useRef(disabled);
  const onPickRef = useRef(onPick);
  const warnedRef = useRef(false);
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const [hovered, setHovered] = useState(-1);
  const [locked, setLocked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  disabledRef.current = disabled;
  onPickRef.current = onPick;

  useEffect(() => {
    let cancelled = false;
    let stream = null;
    setStatus('loading');
    setMessage('Starting the camera…');
    lockedRef.current = false;
    setLocked(false);
    hoveredRef.current = -1;
    progressRef.current = 0;
    setHovered(-1);
    dwellRef.current = { index: -1, since: 0 };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('This browser does not expose a camera. Use Chrome, Edge, or Safari over HTTPS.');
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        lastTimeRef.current = -1;
        setStatus('live');
        setMessage('');
        loop();
        const landmarker = await getHandLandmarker();
        if (!cancelled) landmarkerRef.current = landmarker;
      } catch (error) {
        if (cancelled) return;
        setStatus('error');
        if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
          setMessage('Camera permission was blocked. Allow camera access, then try again.');
        } else if (error?.name === 'NotFoundError') {
          setMessage('No camera found on this device.');
        } else {
          setMessage(error?.message || 'Could not start the camera.');
        }
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [attempt]);

  function loop() {
    rafRef.current = requestAnimationFrame(loop);
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.srcObject) return;

    try {
      if (video.readyState < 2) return;
      if (video.currentTime === lastTimeRef.current) return;
      lastTimeRef.current = video.currentTime;

      const landmarker = landmarkerRef.current;
      let hand = null;
      if (landmarker) {
        try {
          const result = landmarker.detectForVideo(video, performance.now());
          hand = result?.landmarks?.[0] || null;
        } catch {
          hand = null;
        }
      }

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      let quad = -1;
      if (hand && w && h) {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        const scale = Math.max(w / vw, h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (w - dw) / 2;
        const dy = (h - dh) / 2;
        const px = dx + (1 - hand[8].x) * dw;
        const py = dy + hand[8].y * dh;
        tipRef.current = { x: px, y: py };
        const fx = px / w;
        const fy = py / h;
        if (fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1) {
          quad = (fy >= 0.5 ? 2 : 0) + (fx >= 0.5 ? 1 : 0);
        }
      } else {
        tipRef.current = null;
      }

      const now = performance.now();
      const dwell = dwellRef.current;
      if (quad !== dwell.index) {
        dwell.index = quad;
        dwell.since = now;
        progressRef.current = 0;
        if (quad !== hoveredRef.current) {
          hoveredRef.current = quad;
          setHovered(quad);
        }
      } else if (quad >= 0 && quad === dwell.index) {
        progressRef.current = Math.min(1, (now - dwell.since) / DWELL_MS);
        if (progressRef.current >= 1 && !lockedRef.current && !disabledRef.current) {
          lockedRef.current = true;
          setLocked(true);
          onPickRef.current?.(quad);
        }
      }

      drawFrame(canvas, video, hand, tipRef.current, hoveredRef.current, progressRef.current);
    } catch (error) {
      if (!warnedRef.current) {
        warnedRef.current = true;
        console.warn('Hand answer frame error', error);
      }
    }
  }

  function drawFrame(canvas, video, hand, tip, hoveredQuad, progress) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;

    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.filter = 'grayscale(0.35) brightness(0.62) contrast(1.05)';
    ctx.drawImage(video, dx, dy, dw, dh);
    ctx.restore();

    ctx.fillStyle = 'rgba(4, 9, 28, 0.32)';
    ctx.fillRect(0, 0, w, h);

    if (hoveredQuad >= 0) {
      const col = ANSWERS[hoveredQuad].hex;
      const qx = hoveredQuad % 2;
      const qy = Math.floor(hoveredQuad / 2);
      ctx.fillStyle = hexToRgba(col, 0.3);
      ctx.fillRect(qx * (w / 2), qy * (h / 2), w / 2, h / 2);
      ctx.strokeStyle = hexToRgba(col, 0.95);
      ctx.lineWidth = 3;
      ctx.strokeRect(qx * (w / 2) + 7, qy * (h / 2) + 7, w / 2 - 14, h / 2 - 14);
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    ctx.restore();

    if (tip) {
      const t = performance.now() / 1000;
      ctx.save();
      ctx.shadowColor = 'rgba(34,211,238,0.9)';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#e8fbff';
      ctx.fill();
      ctx.restore();

      if (progress > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 22, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const lockedName = locked && hovered >= 0 ? ANSWERS[hovered].name : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 overflow-hidden bg-[#040918]"
      role="dialog"
      aria-label="Answer with your hand"
    >
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0"
        aria-hidden="true"
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      <div className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2">
        {ANSWERS.map((meta, i) => (
          <div key={meta.name} className="relative grid place-items-center">
            <div
              className={`${meta.bg} grid h-16 w-16 place-items-center rounded-2xl shadow-xl shadow-black/40 transition-all duration-150 sm:h-20 sm:w-20 ${
                hovered === i ? 'scale-110 ring-4 ring-white/80' : 'opacity-85'
              }`}
            >
              <Shape type={meta.shape} className="h-8 w-8 text-white/95 sm:h-10 sm:w-10" />
            </div>
            <span
              className={`absolute bottom-6 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] transition ${
                hovered === i ? 'bg-white/20 text-white' : 'bg-black/30 text-white/55'
              }`}
            >
              {meta.name}
            </span>
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent p-4 pb-10">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-200/80">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Camera answering
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            Point your index finger at an answer and hold for one second.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close camera answering"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white/70 ring-1 ring-inset ring-white/20 backdrop-blur transition hover:bg-white/20 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-5 pt-12 text-center">
        {status === 'loading' && (
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-cyan-100/90">
            <Loader2 className="h-4 w-4 animate-spin" /> {message}
          </p>
        )}
        {status === 'live' && lockedName && (
          <p className="text-sm font-bold text-white">
            Locked in: <span className="text-accent">{lockedName}</span>
          </p>
        )}
        {status === 'live' && !lockedName && disabled && (
          <p className="text-sm font-bold text-[#ffb3c1]">Time is up — waiting for the reveal.</p>
        )}
        {status === 'live' && !lockedName && !disabled && (
          <p className="text-sm font-semibold text-white/75">
            {hovered >= 0 ? `Holding ${ANSWERS[hovered].name}… keep pointing` : 'No hand seen — hold your hand up to the camera.'}
          </p>
        )}
        {status === 'error' && (
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <p className="flex items-start gap-2 text-sm text-[#ffb3c1]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {message}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="rounded-full bg-white px-4 py-2 text-xs font-bold text-brand-night"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white/80 ring-1 ring-inset ring-white/20"
              >
                Tap answers instead
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
