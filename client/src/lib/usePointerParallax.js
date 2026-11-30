import { useEffect, useState } from 'react';
import { useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

export function usePointerParallax() {
  const prefersReduced = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawPx = useMotionValue(0);
  const rawPy = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 70, damping: 20, mass: 0.6 });
  const y = useSpring(rawY, { stiffness: 70, damping: 20, mass: 0.6 });
  const px = useSpring(rawPx, { stiffness: 55, damping: 22, mass: 0.8 });
  const py = useSpring(rawPy, { stiffness: 55, damping: 22, mass: 0.8 });
  const [fine, setFine] = useState(false);

  useEffect(() => {
    if (prefersReduced || typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(pointer: fine)');
    const sync = () => setFine(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);

    let frame = 0;
    let last = null;
    const onMove = (event) => {
      last = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        rawX.set((last.clientX / window.innerWidth) * 2 - 1);
        rawY.set((last.clientY / window.innerHeight) * 2 - 1);
        rawPx.set(last.clientX);
        rawPy.set(last.clientY);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onMove);
      mq.removeEventListener?.('change', sync);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [prefersReduced, rawX, rawY, rawPx, rawPy]);

  return { x, y, px, py, active: fine && !prefersReduced };
}
