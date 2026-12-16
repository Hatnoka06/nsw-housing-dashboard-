// FINDER signature effect "POUR" (Addendum 1 §E.1): suburbs as grains. Moving the budget pours
// grains into two vessels, Within budget and Stretch; each vessel's fill level is its real count
// against every rankable suburb in view. Canvas, decoration of numbers that are also printed as
// text beside it (the canvas itself is aria-hidden). Reduced motion: the grains are simply there.
// Grains at rest are kept on a second canvas, so a frame draws only the ones still falling.
import { useEffect, useRef, useState } from 'react';
import { useWidth } from '../../hooks/useSize';
import { canvasDpr, sizeCanvas } from '../../lib/canvas';
import { addFrame } from '../../lib/frameLoop';
import { useMotionOK } from '../../lib/motion';
import { formatInt } from '../../lib/format';

const H = 46;
const CELL = 3;
const GAP = 14;
/** Gravity and top speed, in px per 1/60 s, so a 120 Hz screen pours no faster. */
const G = 0.45;
const VMAX = 9;

interface Vessel {
  n: number;
  y: Float32Array;
  vy: Float32Array;
}
const vessel = (): Vessel => ({ n: 0, y: new Float32Array(0), vy: new Float32Array(0) });

export function Pour({ within, stretch, total }: { within: number; stretch: number; total: number }) {
  const [box, width] = useWidth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const rest = useRef<HTMLCanvasElement | null>(null);
  const vessels = useRef<[Vessel, Vessel]>([vessel(), vessel()]);
  const motion = useMotionOK();
  // Redraw in the new ink when the theme changes.
  const [theme, setTheme] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el || width === 0) return;
    const still = (rest.current ??= document.createElement('canvas'));
    const dpr = canvasDpr();
    sizeCanvas(el, width, H, dpr);
    sizeCanvas(still, width, H, dpr);
    const ctx = el.getContext('2d');
    const back = still.getContext('2d');
    if (!ctx || !back) return;

    const vesselW = (width - GAP) / 2;
    const cols = Math.max(1, Math.floor((vesselW - 4) / CELL));
    const capacity = cols * Math.floor((H - 4) / CELL);
    const css = getComputedStyle(el);
    const ink = css.getPropertyValue('--text').trim() || '#12211f';
    const fill = [css.getPropertyValue('--ink-data').trim() || '#1f5f66', css.getPropertyValue('--ink-data-soft').trim() || '#5e8582'];
    const left = (v: number) => v * (vesselW + GAP);
    const floor = (i: number) => H - 3 - Math.floor(i / cols) * CELL;
    const grain = (c: CanvasRenderingContext2D, v: number, i: number, y: number) =>
      c.fillRect(left(v) + 2 + (i % cols) * CELL, y - CELL + 1, CELL - 1, CELL - 1);

    // Grain count per vessel: the real count as a share of every rankable suburb, on the
    // vessel's capacity. A vessel is full only when every suburb fits.
    back.setTransform(dpr, 0, 0, dpr, 0, 0);
    back.clearRect(0, 0, width, H);
    for (let v = 0; v < 2; v++) {
      const s = vessels.current[v]!;
      const want = total > 0 ? Math.round(((v ? stretch : within) / total) * capacity) : 0;
      if (s.y.length < capacity) {
        const y = new Float32Array(capacity);
        const vy = new Float32Array(capacity);
        y.set(s.y);
        vy.set(s.vy);
        s.y = y;
        s.vy = vy;
      }
      for (let i = s.n; i < want; i++) {
        s.y[i] = motion ? -Math.random() * H * 1.5 - 4 : H;
        s.vy[i] = 0;
      }
      s.n = want;
      back.fillStyle = fill[v]!;
      for (let i = 0; i < want; i++) {
        if (motion && s.y[i]! < floor(i)) continue;
        s.y[i] = floor(i);
        grain(back, v, i, floor(i));
      }
      // The vessel: an open ink U.
      back.strokeStyle = ink;
      back.lineWidth = 1;
      back.beginPath();
      back.moveTo(left(v) + 0.5, 2);
      back.lineTo(left(v) + 0.5, H - 0.5);
      back.lineTo(left(v) + vesselW - 0.5, H - 0.5);
      back.lineTo(left(v) + vesselW - 0.5, 2);
      back.stroke();
    }

    const draw = (_: number, dt: number): boolean => {
      const f = dt / (1000 / 60);
      let moving = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, H);
      for (let v = 0; v < 2; v++) {
        const s = vessels.current[v]!;
        ctx.fillStyle = fill[v]!;
        back.fillStyle = fill[v]!;
        for (let i = 0; i < s.n; i++) {
          const end = floor(i);
          if (s.y[i]! >= end) continue;
          s.vy[i] = Math.min(s.vy[i]! + G * f, VMAX);
          s.y[i] = Math.min(end, s.y[i]! + s.vy[i]! * f);
          if (s.y[i]! >= end) grain(back, v, i, end);
          else {
            moving = true;
            if (s.y[i]! > -CELL) grain(ctx, v, i, s.y[i]!);
          }
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(still, 0, 0);
      return moving;
    };
    return draw(0, 0) ? addFrame(draw, el) : undefined;
  }, [width, within, stretch, total, motion, theme]);

  return (
    <div className="pour">
      <div ref={box} className="pour-canvas">
        <canvas ref={canvas} style={{ width: '100%', height: H }} aria-hidden="true" />
      </div>
      <p className="budget-zones code" aria-hidden="true">
        <span>Within budget {formatInt(within)}</span>
        <span>Stretch (p25 ≤ budget) {formatInt(stretch)}</span>
      </p>
    </div>
  );
}
