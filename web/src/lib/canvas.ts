import { isLowPower } from './lowPower';

/** Device pixel ratio for canvases: at most 2, or 1.5 on a low-power device. */
export function canvasDpr(): number {
  return Math.min(isLowPower() ? 1.5 : 2, window.devicePixelRatio || 1);
}

/** Sizes the backing store only when it changed (setting it, even to the same value, clears it). */
export function sizeCanvas(c: HTMLCanvasElement, width: number, height: number, dpr: number): void {
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
}
