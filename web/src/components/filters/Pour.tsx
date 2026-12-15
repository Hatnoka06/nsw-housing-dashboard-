// FINDER signature effect "POUR" (Addendum 1 §E.1): suburbs as grains. Moving the budget pours
// grains into two vessels, Within budget and Stretch; each vessel's fill level is its real count
// against every rankable suburb in view. Canvas, decoration of numbers that are also printed as
// text beside it (the canvas itself is aria-hidden). Reduced motion: the grains are simply there.
import { useEffect, useRef, useState } from 'react';
import { useWidth } from '../../hooks/useSize';
import { useMotionOK } from '../../lib/motion';
import { formatInt } from '../../lib/format';

const H = 46;
const CELL = 3;
const GAP = 14;

interface Grain {
  x: number;
  y: number;
  vy: number;
  tx: number;
  ty: number;
}

/** Bottom-up, left-to-right cell centres inside a vessel of the given inner box. */
function slot(i: number, left: number, inner: number): [number, number] {
  const cols = Math.max(1, Math.floor(inner / CELL));
  const col = i % cols;
  const row = Math.floor(i / cols);
  return [left + 2 + col * CELL, H - 3 - row * CELL];
}

export function Pour({ within, stretch, total }: { within: number; stretch: number; total: number }) {
  const [box, width] = useWidth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const grains = useRef<[Grain[], Grain[]]>([[], []]);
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
    const ratio = window.devicePixelRatio || 1;
    el.width = Math.round(width * ratio);
    el.height = Math.round(H * ratio);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const vesselW = (width - GAP) / 2;
    const inner = vesselW - 4;
    const cols = Math.max(1, Math.floor(inner / CELL));
    const capacity = cols * Math.floor((H - 4) / CELL);
    const counts = [within, stretch];
    const css = getComputedStyle(el);
    const ink = css.getPropertyValue('--text').trim() || '#12211f';
    const fill = [css.getPropertyValue('--ink-data').trim() || '#1f5f66', css.getPropertyValue('--ink-data-soft').trim() || '#5e8582'];

    // Grain count per vessel: the real count as a share of every rankable suburb, on the
    // vessel's capacity. A vessel is full only when every suburb fits.
    counts.forEach((count, v) => {
      const want = total > 0 ? Math.round((count / total) * capacity) : 0;
      const list = grains.current[v]!;
      const left = v * (vesselW + GAP);
      while (list.length > want) list.pop();
      while (list.length < want) {
        const [tx, ty] = slot(list.length, left, inner);
        list.push(motion ? { x: tx, y: -Math.random() * H * 1.5 - 4, vy: 0, tx, ty } : { x: tx, y: ty, vy: 0, tx, ty });
      }
    });

    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, H);
      let moving = false;
      for (let v = 0; v < 2; v++) {
        const left = v * (vesselW + GAP);
        ctx.fillStyle = fill[v]!;
        for (const g of grains.current[v]!) {
          if (g.y < g.ty) {
            g.vy = Math.min(g.vy + 0.45, 9);
            g.y = Math.min(g.ty, g.y + g.vy);
            moving = true;
          }
          if (g.y > -CELL) ctx.fillRect(g.x, g.y - CELL + 1, CELL - 1, CELL - 1);
        }
        // The vessel: an open ink U.
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left + 0.5, 2);
        ctx.lineTo(left + 0.5, H - 0.5);
        ctx.lineTo(left + vesselW - 0.5, H - 0.5);
        ctx.lineTo(left + vesselW - 0.5, 2);
        ctx.stroke();
      }
      if (moving) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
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
