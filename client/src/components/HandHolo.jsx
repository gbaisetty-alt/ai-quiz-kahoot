import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Camera, CameraOff, Hand, Lock, MessageCircle, Radar, ShieldCheck } from 'lucide-react';
import BoltChat from './BoltChat.jsx';
import Button from './Button.jsx';
import HoloRobot from './HoloRobot.jsx';
import holoHand from '../assets/holo-hand.webp';

const WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

const TIPS = [4, 8, 12, 16, 20];

const landmarkerOptions = (delegate) => ({
  baseOptions: { modelAssetPath: MODEL_URL, delegate },
  runningMode: 'VIDEO',
  numHands: 2,
  minHandDetectionConfidence: 0.6,
  minHandTrackingConfidence: 0.5,
});

const poseOptions = (delegate) => ({
  baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate },
  runningMode: 'VIDEO',
  numPoses: 1,
  minPoseDetectionConfidence: 0.5,
  minPosePresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
});

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function handMetrics(landmarks) {
  const pts = landmarks.map((lm) => ({ x: 1 - lm.x, y: lm.y }));
  const palmIndexes = [0, 5, 9, 13, 17];
  const palm = palmIndexes.reduce(
    (acc, i) => ({ x: acc.x + pts[i].x / palmIndexes.length, y: acc.y + pts[i].y / palmIndexes.length }),
    { x: 0, y: 0 },
  );
  const wrist = pts[0];
  const mid = pts[9];
  const scale = Math.hypot(mid.x - wrist.x, mid.y - wrist.y) || 0.05;

  const reach = (i) => Math.hypot(pts[i].x - wrist.x, pts[i].y - wrist.y) / scale;
  const curls = [8, 12, 16, 20].map((i) => 1 - clamp((reach(i) - 1.15) / 1.15, 0, 1));
  const thumb = 1 - clamp((reach(4) - 0.9) / 0.9, 0, 1);
  const pinchDist = Math.hypot(pts[4].x - pts[8].x, pts[4].y - pts[8].y) / scale;

  return {
    x: clamp((palm.x - 0.5) * 2.2, -1, 1),
    y: clamp((palm.y - 0.5) * 2.2, -1, 1),
    lean: clamp(Math.atan2(mid.x - wrist.x, wrist.y - mid.y) / (Math.PI / 3), -1, 1),
    roll: Math.atan2(mid.x - wrist.x, wrist.y - mid.y),
    pinch: clamp(1 - pinchDist / 1.1, 0, 1),
    curls,
    thumb,
    tip: { x: clamp(pts[8].x, 0, 1), y: clamp(pts[8].y, 0, 1) },
  };
}

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function poseLegs(landmarks) {
  const leg = (hip, knee, ankle) => {
    if (!hip || !knee || !ankle) return { lift: 0, bend: 0 };
    if ((knee.visibility ?? 1) < 0.4 || (ankle.visibility ?? 1) < 0.35) return { lift: 0, bend: 0 };
    const span = Math.max(0.08, Math.abs(ankle.y - hip.y));
    const kneeRatio = Math.abs(knee.y - hip.y) / span;
    const lift = clamp((0.52 - kneeRatio) * 2.2, 0, 1);
    // a foot-only kick counts only once the knee has started lifting, so standing still with cropped ankles reads as 0
    const amount = lift < 0.06 ? 0 : Math.max(lift, clamp(1 - span / 0.42, 0, 1));
    return { lift: amount, bend: clamp(amount * 0.9, 0, 1) };
  };
  // the preview is mirrored, so the person's right leg shows on the screen's right side
  const left = leg(landmarks[23], landmarks[25], landmarks[27]);
  const right = leg(landmarks[24], landmarks[26], landmarks[28]);
  if (!right.lift && !left.lift) return null;
  return { l: left.lift, r: right.lift, bendL: left.bend, bendR: right.bend };
}

// Full-body mirror: where the person is (follow target), how they lean, and both arm angles.
// All coordinates are mirrored (x = 1 - lm.x) so they line up with the camera preview.
function bodyMetrics(landmarks) {
  const pt = (i) => {
    const lm = landmarks[i];
    if (!lm) return null;
    return { x: 1 - lm.x, y: lm.y, v: lm.visibility ?? 1 };
  };
  const shL = pt(11);
  const shR = pt(12);
  if (!shL || !shR || shL.v < 0.45 || shR.v < 0.45) return null;

  const shoulder = { x: (shL.x + shR.x) / 2, y: (shL.y + shR.y) / 2 };
  const shoulderWidth = Math.max(0.04, Math.hypot(shL.x - shR.x, shL.y - shR.y));
  const hipL = pt(23);
  const hipR = pt(24);
  const hipsVisible = Boolean(hipL && hipR && hipL.v >= 0.3 && hipR.v >= 0.3);

  let center;
  let torso;
  let lean = 0;
  if (hipsVisible) {
    const hip = { x: (hipL.x + hipR.x) / 2, y: (hipL.y + hipR.y) / 2 };
    torso = Math.max(0.08, Math.hypot(hip.x - shoulder.x, hip.y - shoulder.y));
    center = { x: (shoulder.x + hip.x) / 2, y: (shoulder.y + hip.y) / 2 };
    lean = clamp((shoulder.x - hip.x) / torso, -1, 1);
  } else {
    torso = Math.max(0.08, shoulderWidth * 1.15);
    center = { x: shoulder.x, y: shoulder.y + shoulderWidth * 0.55 };
  }

  const armAngle = (shoulderPt, wristPt, sign) => {
    if (!wristPt || wristPt.v < 0.4) return null;
    const dx = (wristPt.x - shoulderPt.x) * sign;
    const dy = wristPt.y - shoulderPt.y;
    if (Math.hypot(dx, dy) < torso * 0.35) return null;
    return clamp((Math.atan2(dx, dy) * 180) / Math.PI, 0, 178);
  };
  // mirrored preview: the person's left arm sits on the screen's left side, right arm on the right
  const armL = armAngle(shL, pt(15), -1);
  const armR = armAngle(shR, pt(16), 1);

  const nose = pt(0);
  const lookX =
    nose && nose.v > 0.3 ? clamp((nose.x - shoulder.x) / shoulderWidth, -1, 1) : 0;

  const earL = pt(7);
  const earR = pt(8);
  let headTilt;
  if (earL && earR && earL.v > 0.35 && earR.v > 0.35) {
    headTilt = clamp((Math.atan2(earR.y - earL.y, earR.x - earL.x) * 180) / Math.PI, -22, 22);
  } else {
    headTilt = clamp((Math.atan2(shR.y - shL.y, shR.x - shL.x) * 180) / Math.PI, -22, 22) * 0.5;
  }

  return { center, lean, armL, armR, headTilt, lookX, legs: poseLegs(landmarks) };
}

const MODE_LABEL = {
  idle: 'idle · talk to me',
  follow: 'following you',
  dance: 'dancing',
  sleep: 'sleeping',
};

function drawHex(ctx, x, y, r, angle) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = angle + (Math.PI / 3) * i;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export default function HandHolo() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const poseRef = useRef(null);
  const poseLastRef = useRef(null);
  const poseTickRef = useRef(0);
  const filesetRef = useRef(null);
  const delegateRef = useRef(null);
  const detectErrorsRef = useRef(0);
  const rebuildingRef = useRef(false);
  const warnedRef = useRef(false);
  const watchRef = useRef({ time: -1, stalledSince: 0, lastKick: 0 });
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const robotRef = useRef(null);
  const panelRef = useRef(null);
  const robotWrapRef = useRef(null);
  const posRef = useRef({ x: 0, y: 0, init: false });
  const modeRef = useRef({ name: 'idle', until: 0 });
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [handsSeen, setHandsSeen] = useState(0);
  const [botMode, setBotMode] = useState('idle');
  const [speech, setSpeech] = useState(null);

  const applyMode = (name, ms = 0) => {
    modeRef.current = { name, until: ms ? performance.now() + ms : 0 };
    setBotMode(name);
  };

  const handleBotReply = ({ text, action }) => {
    const robot = robotRef.current;
    if (action) robot?.command(action);
    if (action === 'dance') applyMode('dance', 18000);
    else if (action === 'sleep') applyMode('sleep');
    else if (action === 'wake' || action === 'stop' || action === 'follow') {
      applyMode(status === 'live' ? 'follow' : 'idle');
    }
    robot?.command('talk', clamp(text.length * 0.05, 1.2, 6));
    setSpeech({ text: text.length > 190 ? `${text.slice(0, 187)}…` : text, id: Date.now() });
  };

  useEffect(() => {
    if (!speech) return undefined;
    const timer = setTimeout(() => setSpeech(null), 7000);
    return () => clearTimeout(timer);
  }, [speech]);

  const placeRobotHome = () => {
    const panel = panelRef.current;
    const wrap = robotWrapRef.current;
    if (!panel || !wrap) return;
    const x = Math.max(0, panel.clientWidth - wrap.offsetWidth - 10);
    const y = Math.max(0, panel.clientHeight - wrap.offsetHeight - 10);
    posRef.current = { x, y, init: true };
    wrap.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  };

  const stop = () => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    }
    watchRef.current = { time: -1, stalledSince: 0, lastKick: 0 };
    metricsRef.current = null;
    setStatus('idle');
    setMessage('');
    setHandsSeen(0);
    robotRef.current?.update(null);
    applyMode('idle');
    placeRobotHome();
  };

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    landmarkerRef.current?.close?.();
    poseRef.current?.close?.();
  }, []);

  useEffect(() => {
    placeRobotHome();
    const onResize = () => placeRobotHome();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  async function start() {
    if (status === 'loading' || status === 'live') return;
    setStatus('loading');
    setMessage('Starting the camera…');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('This browser does not expose a camera. Try Chrome, Edge, or Safari over HTTPS.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
    } catch (error) {
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setStatus('error');
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        setMessage('Camera permission was blocked. Allow camera access for this site, then try again.');
      } else if (error?.name === 'NotFoundError') {
        setMessage('No camera was found on this device.');
      } else {
        setMessage(error?.message || 'Could not start the camera.');
      }
      return;
    }

    lastTimeRef.current = -1;
    metricsRef.current = null;
    watchRef.current = { time: -1, stalledSince: 0, lastKick: 0 };
    setStatus('live');
    loop();

    if (landmarkerRef.current) {
      setMessage('');
      return;
    }

    setMessage('Camera is on. Loading the hand + body tracking models — the first run fetches about 14 MB and caches it.');
    try {
      const { FilesetResolver, HandLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
      filesetRef.current = fileset;
      try {
        landmarkerRef.current = await HandLandmarker.createFromOptions(fileset, landmarkerOptions('GPU'));
        delegateRef.current = 'GPU';
      } catch {
        landmarkerRef.current = await HandLandmarker.createFromOptions(fileset, landmarkerOptions('CPU'));
        delegateRef.current = 'CPU';
      }
      try {
        poseRef.current = await PoseLandmarker.createFromOptions(fileset, poseOptions('GPU'));
      } catch {
        try {
          poseRef.current = await PoseLandmarker.createFromOptions(fileset, poseOptions('CPU'));
        } catch {
          poseRef.current = null;
        }
      }
      setMessage('');
    } catch (error) {
      console.warn('Holo-cam model load failed', error);
      setMessage('Hand tracking could not load — check your connection and press Try again. The camera preview still works.');
    }
  }

  async function rebuildLandmarker() {
    const fileset = filesetRef.current;
    if (!fileset || rebuildingRef.current) return;
    rebuildingRef.current = true;
    try {
      const { HandLandmarker } = await import('@mediapipe/tasks-vision');
      const next = await HandLandmarker.createFromOptions(fileset, landmarkerOptions('CPU'));
      landmarkerRef.current?.close?.();
      landmarkerRef.current = next;
      delegateRef.current = 'CPU';
      detectErrorsRef.current = 0;
    } catch {
      // keep the existing landmarker and try again later
    } finally {
      rebuildingRef.current = false;
    }
  }

  const lastTimeRef = useRef(-1);
  const metricsRef = useRef(null);

  function loop() {
    rafRef.current = requestAnimationFrame(loop);
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.srcObject) return;

    try {
      if (video.readyState < 2) return;

      const watch = watchRef.current;
      const now = performance.now();
      if (watch.time !== video.currentTime) {
        watch.time = video.currentTime;
        watch.stalledSince = 0;
      } else if (watch.time >= 0) {
        if (!watch.stalledSince) watch.stalledSince = now;
        else if (now - watch.stalledSince > 2500 && now - watch.lastKick > 2500) {
          watch.lastKick = now;
          video.play().catch(() => {});
        }
      }

      if (video.currentTime === lastTimeRef.current) return;
      lastTimeRef.current = video.currentTime;

      const landmarker = landmarkerRef.current;
      let result = null;
      if (landmarker) {
        try {
          result = landmarker.detectForVideo(video, now);
          detectErrorsRef.current = 0;
        } catch {
          detectErrorsRef.current += 1;
          if (detectErrorsRef.current >= 4 && delegateRef.current === 'GPU') {
            rebuildLandmarker();
          }
        }
      }
      let poseResult = null;
      const poseLandmarker = poseRef.current;
      if (poseLandmarker) {
        poseTickRef.current += 1;
        if (poseTickRef.current % 2 === 0) {
          try {
            poseResult = poseLandmarker.detectForVideo(video, now);
            poseLastRef.current = poseResult;
          } catch {
            poseResult = poseLastRef.current;
          }
        } else {
          poseResult = poseLastRef.current;
        }
      }
      const primary = result?.landmarks?.[0];
      const poseLandmarks = poseResult?.landmarks?.[0];
      const body = poseLandmarks ? bodyMetrics(poseLandmarks) : null;
      let metrics = primary ? handMetrics(primary) : null;
      if (metrics) {
        if (body) metrics.body = body;
        if (body?.legs) metrics.legs = body.legs;
      } else if (body) {
        metrics = {
          x: 0, y: 0, lean: 0, pinch: 0, curls: [0, 0, 0, 0], thumb: 0, tip: null,
          body,
          legs: body.legs ?? undefined,
        };
      }
      metricsRef.current = metrics;
      robotRef.current?.update(metrics);
      if (landmarker) setHandsSeen(result?.landmarks?.length ?? 0);

      const mode = modeRef.current;
      const override =
        mode.name === 'sleep' || (mode.name === 'dance' && performance.now() < mode.until);
      if (!override) {
        const nextMode = metrics ? 'follow' : 'idle';
        if (mode.name !== nextMode) applyMode(nextMode);
      }

      const panel = panelRef.current;
      const wrap = robotWrapRef.current;
      if (panel && wrap) {
        const maxX = Math.max(0, panel.clientWidth - wrap.offsetWidth - 8);
        const maxY = Math.max(0, panel.clientHeight - wrap.offsetHeight - 8);
        let targetX = maxX;
        let targetY = maxY;
        const follow = metrics?.body?.center ?? metrics?.tip ?? null;
        if (follow) {
          targetX = clamp(follow.x * panel.clientWidth - wrap.offsetWidth / 2, 0, maxX);
          targetY = clamp(follow.y * panel.clientHeight - wrap.offsetHeight * 0.5, 0, maxY);
        }
        const pos = posRef.current;
        if (!pos.init) {
          pos.x = targetX;
          pos.y = targetY;
          pos.init = true;
        } else {
          pos.x += (targetX - pos.x) * 0.18;
          pos.y += (targetY - pos.y) * 0.18;
        }
        wrap.style.transform = `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px)`;
      }
      draw(canvas, video, result, poseResult);
    } catch (error) {
      if (!warnedRef.current) {
        warnedRef.current = true;
        console.warn('Holo-cam frame error', error);
      }
    }
  }

  function draw(canvas, video, result, poseResult) {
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
    ctx.filter = 'grayscale(0.9) brightness(0.75) contrast(1.15)';
    ctx.drawImage(video, dx, dy, dw, dh);
    ctx.restore();

    ctx.fillStyle = 'rgba(4, 9, 28, 0.55)';
    ctx.fillRect(0, 0, w, h);

    const t = performance.now() / 1000;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.10)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      drawHex(ctx, w * 0.16 + (i % 2) * 26, h * 0.22 + i * 52, 18 + i * 3, t * 0.2 + i);
      ctx.stroke();
    }
    ctx.restore();

    const landmarks = result?.landmarks ?? [];
    const connList = HAND_CONNECTIONS;
    ctx.lineCap = 'round';
    landmarks.forEach((hand) => {
      const pts = hand.map((lm) => ({
        x: dx + (1 - lm.x) * dw,
        y: dy + lm.y * dh,
      }));

      ctx.save();
      ctx.beginPath();
      [0, 5, 9, 13, 17].forEach((idx, i) => {
        const p = pts[idx];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.shadowColor = 'rgba(34, 211, 238, 0.85)';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(147, 232, 255, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      connList.forEach(([a, b]) => {
        const p1 = pts[a];
        const p2 = pts[b];
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      });
      ctx.stroke();
      ctx.restore();

      pts.forEach((p, idx) => {
        const tip = TIPS.includes(idx);
        ctx.save();
        ctx.shadowColor = 'rgba(34, 211, 238, 0.9)';
        ctx.shadowBlur = tip ? 16 : 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, tip ? 3.6 : 2.4, 0, Math.PI * 2);
        ctx.fillStyle = '#e8fbff';
        ctx.fill();
        if (tip) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 + Math.sin(t * 3 + idx) * 1.5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      });
    });

    const poseBody = poseResult?.landmarks?.[0];
    if (poseBody) {
      const P = (i) => {
        const lm = poseBody[i];
        return lm ? { x: dx + (1 - lm.x) * dw, y: dy + lm.y * dh } : null;
      };
      ctx.save();
      ctx.shadowColor = 'rgba(167, 139, 250, 0.8)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.6)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      [[23, 25], [25, 27], [24, 26], [26, 28]].forEach(([a, b]) => {
        const p1 = P(a);
        const p2 = P(b);
        if (!p1 || !p2) return;
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    if (!landmarks.length) {
      const pulse = 0.55 + Math.sin(t * 2) * 0.2;
      ctx.save();
      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillStyle = `rgba(125, 211, 252, ${pulse})`;
      ctx.textAlign = 'center';
      ctx.fillText('STEP INTO FRAME — I WILL FOLLOW YOU', w / 2, h - 22);
      ctx.restore();
    }
  }

  return (
    <section id="holo" className="mt-20 grid items-center gap-8 lg:mt-28 lg:grid-cols-[0.92fr_1.08fr]">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.6 }}
      >
        <p className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-200/80">
          <Radar className="h-3.5 w-3.5" /> Holo-cam · try it
        </p>
        <h2 className="mt-3 font-display text-3xl font-black leading-tight sm:text-4xl">
          Your body is the controller.
        </h2>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60 sm:text-base">
          Turn on the camera and step into frame: a wireframe twin copies your hands while BOLT
          follows you around the panel — arms, legs, lean and head tilt. Then talk to him below:
          he answers, tells jokes, and dances on command.
        </p>
        <ul className="mt-5 space-y-2 text-sm text-white/55">
          <li className="flex items-center gap-2">
            <Hand className="h-4 w-4 text-cyan-300" /> Tracks up to two hands at 21 points each
          </li>
          <li className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-300" /> Runs on your device — video never leaves the browser
          </li>
          <li className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-cyan-300" /> BOLT follows your body and mirrors both arms, leg kicks, leans and head tilt — and dances on his own when nobody is in frame
          </li>
          <li className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-cyan-300" /> Type or use your voice: “dance”, “jump”, “follow me”, “tell me a joke”, “what is 12 × 8?” — BOLT understands and answers
          </li>
          <li className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-violet-300" /> Off until you press the button
          </li>
        </ul>
        <div className="mt-6 flex items-center gap-3">
          {status === 'live' ? (
            <Button variant="outline" onClick={stop}>
              <CameraOff className="h-4 w-4" /> Stop camera
            </Button>
          ) : (
            <Button onClick={start} loading={status === 'loading'} disabled={status === 'loading'}>
              {status !== 'loading' && <Camera className="h-4 w-4" />}
              {status === 'error' ? 'Try again' : 'Enable holo-cam'}
            </Button>
          )}
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
            {status === 'live' ? `${handsSeen} hand${handsSeen === 1 ? '' : 's'} tracked` : 'no camera data sent anywhere'}
          </span>
        </div>
        {message && (
          <p
            role={status === 'error' ? 'alert' : 'status'}
            className={`mt-3 max-w-md text-xs leading-relaxed ${
              status === 'error' ? 'text-[#ffb3c1]' : 'text-cyan-200/70'
            }`}
          >
            {message}
          </p>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, delay: 0.1 }}
        className="relative"
      >
        <div className="pointer-events-none absolute -inset-8 rounded-[3rem] bg-[conic-gradient(from_200deg,rgba(34,211,238,0.18),rgba(139,92,246,0.2),transparent_70%)] blur-3xl" aria-hidden="true" />
        <div className="relative rounded-[2rem] bg-[linear-gradient(150deg,rgba(34,211,238,0.6),rgba(139,92,246,0.45)_50%,rgba(255,204,0,0.3))] p-px shadow-[0_40px_120px_-50px_rgba(34,211,238,0.5)]">
          <div
            ref={panelRef}
            className="relative aspect-[4/3] overflow-hidden rounded-[calc(2rem-1px)] bg-[#040918] sm:aspect-[16/11]"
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

            {status !== 'live' && (
              <div className="absolute inset-0 grid place-items-center p-6">
                <div className="flex flex-col items-center text-center">
                  <div className="relative">
                    <div
                      className="absolute inset-x-4 bottom-4 top-10 rounded-full bg-cyan-400/25 blur-2xl"
                      aria-hidden="true"
                    />
                    <img
                      src={holoHand}
                      alt=""
                      draggable={false}
                      className={`relative h-40 w-auto select-none mix-blend-screen drop-shadow-[0_0_28px_rgba(34,211,238,0.45)] sm:h-52 ${
                        status === 'loading'
                          ? 'opacity-40'
                          : 'animate-float-slow [animation-duration:8s]'
                      }`}
                    />
                  </div>
                  <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-200/70">
                    {status === 'loading' ? 'Starting camera…' : 'Camera offline'}
                  </p>
                  <p className="mx-auto mt-2 max-w-[260px] text-xs leading-relaxed text-white/45">
                    {status === 'loading'
                      ? 'Allow camera access when your browser asks.'
                      : 'Press Enable holo-cam and allow access to see your wireframe hand.'}
                  </p>
                </div>
              </div>
            )}

            <div
              className="pointer-events-none absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(125,211,252,0.06) 0px, rgba(125,211,252,0.06) 1px, transparent 1px, transparent 4px)',
              }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 120%, rgba(34,211,238,0.14), transparent 60%)',
              }}
              aria-hidden="true"
            />

            <div className="pointer-events-none absolute inset-0">
              <div
                ref={robotWrapRef}
                className="absolute left-0 top-0 flex flex-col items-end will-change-transform"
              >
                {speech && (
                  <div
                    key={speech.id}
                    className="pointer-events-none absolute bottom-full right-0 mb-1.5 w-max max-w-[220px] rounded-2xl rounded-br-sm bg-cyan-300/15 px-3 py-1.5 text-left text-[11px] font-semibold leading-snug text-cyan-50 shadow-[0_0_28px_-8px_rgba(34,211,238,0.7)] ring-1 ring-inset ring-cyan-300/40 backdrop-blur-md"
                  >
                    {speech.text}
                  </div>
                )}
                <HoloRobot ref={robotRef} className="h-32 w-auto drop-shadow-[0_0_18px_rgba(34,211,238,0.35)] sm:h-40" />
                <span className="mt-0.5 rounded-full bg-black/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-cyan-200/70 ring-1 ring-inset ring-cyan-300/20 backdrop-blur">
                  BOLT · {MODE_LABEL[botMode] ?? botMode}
                </span>
              </div>
            </div>

            <div className="pointer-events-none absolute inset-3" aria-hidden="true">
              <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-md border-l-2 border-t-2 border-cyan-300/50" />
              <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-md border-r-2 border-t-2 border-cyan-300/50" />
              <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-cyan-300/50" />
              <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-cyan-300/50" />
            </div>

            <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-200/80 ring-1 ring-inset ring-cyan-300/25 backdrop-blur">
              <span className={`h-1.5 w-1.5 rounded-full ${status === 'live' ? 'animate-pulse bg-emerald-400' : 'bg-white/30'}`} />
              {status === 'live' ? 'live mesh' : 'standby'}
            </div>
            <div className="pointer-events-none absolute right-4 top-4 rounded-full bg-black/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45 ring-1 ring-inset ring-white/15 backdrop-blur">
              21 pts / hand
            </div>
          </div>
        </div>

        <BoltChat camLive={status === 'live'} onReply={handleBotReply} />
      </motion.div>
    </section>
  );
}
