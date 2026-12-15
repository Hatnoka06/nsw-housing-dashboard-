// Motion tokens (REDESIGN_BRIEF §9). Only transform, opacity, clip-path and stroke-dashoffset
// animate in the DOM; mass point animation is drawn on a canvas.
import { useReducedMotion } from 'framer-motion';
import { useSyncExternalStore } from 'react';

export const DURATION = { quick: 0.12, base: 0.2, slow: 0.32, draw: 0.6 } as const;
/** Milliseconds, for CSS and the canvas. */
export const MS = { quick: 120, base: 200, slow: 320, draw: 600 } as const;

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_OUT_CSS = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** The one spring: firm, no bounce. */
export const SPRING = { type: 'spring', stiffness: 420, damping: 34, mass: 1 } as const;

/** Entrances use the full duration, exits about two thirds of it. */
export const enter = (d: number = DURATION.base) => ({ duration: d, ease: EASE_OUT });
export const exit = (d: number = DURATION.base) => ({ duration: d * 0.66, ease: EASE_OUT });

/** Cubic ease-out matching EASE_OUT closely enough for canvas tweens. */
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

const KEY = 'motion';
const listeners = new Set<() => void>();

function readSetting(): boolean {
  try {
    return localStorage.getItem(KEY) === 'off';
  } catch {
    return false;
  }
}

/** The "Motion off" setting, remembered on this device and applied before first paint. */
export function setMotionOff(off: boolean): void {
  try {
    localStorage.setItem(KEY, off ? 'off' : 'on');
  } catch {
    // Storage can be blocked; the choice then lasts for this visit.
  }
  document.documentElement.classList.toggle('motion-off', off);
  listeners.forEach((l) => l());
}

export function motionOff(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('motion-off');
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useMotionOffSetting(): boolean {
  return useSyncExternalStore(subscribe, motionOff, () => false);
}

/** True when motion may play: the reader has not asked for reduced motion or turned it off. */
export function useMotionOK(): boolean {
  const reduced = useReducedMotion();
  const off = useMotionOffSetting();
  return !reduced && !off;
}

/** The same test outside React. */
export function motionOK(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !motionOff() && !readSetting();
}
