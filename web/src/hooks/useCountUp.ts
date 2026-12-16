import { animate, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { EASE_OUT, motionOff } from '../lib/motion';

const DURATION = 0.28; // seconds, under the 300 ms limit

/** Counts up to `value`. Shows the final value immediately with reduced motion. */
export function useCountUp(value: number): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    // A hidden tab gets no animation frames, so never start a count there.
    if (reduced || motionOff() || document.visibilityState !== 'visible') {
      setShown(value);
      return;
    }
    const controls = animate(value * 0.6, value, { duration: DURATION, ease: EASE_OUT, onUpdate: setShown });
    // The animation clock runs slow when frames are throttled, which would leave a wrong
    // number on screen. After the real duration, stop it and show the true value.
    const settle = window.setTimeout(() => {
      controls.stop();
      setShown(value);
    }, DURATION * 1000);
    return () => {
      controls.stop();
      window.clearTimeout(settle);
    };
  }, [value, reduced]);
  return shown;
}
