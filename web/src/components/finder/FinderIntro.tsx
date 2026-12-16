// FIRST VISIT (§9.1): on the first visit to "/" only (no deep link, motion on, once per browser), the
// title block is covered while every located suburb row rains into the shape of NSW (0.7 s)
// and the real counts tick up, then it folds away. It lies inside the title block, which clips it, so it
// never touches the photographs below; the page renders underneath from the first frame, and any input skips it.
import { useEffect, useRef, useState } from 'react';
import { useData } from '../../hooks/useData';
import { formatInt } from '../../lib/format';
import { canvasDpr, sizeCanvas } from '../../lib/canvas';
import { addFrame } from '../../lib/frameLoop';
import { easeOut, motionOK } from '../../lib/motion';

const SEEN_KEY = 'intro-seen';
const RAIN_MS = 700;
const FOLD_MS = 240;

function shouldPlay(): boolean {
  if (typeof window === 'undefined' || !motionOK()) return false;
  // A deep link (any search, or a hash) goes straight to what was linked.
  if (location.pathname !== '/' || location.search || location.hash) return false;
  // Only a landing on "/", not a visit from another page of the site.
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (nav) {
    const landed = new URL(nav.name);
    if (landed.pathname !== '/' || landed.search) return false;
  }
  try {
    if (localStorage.getItem(SEEN_KEY) === '1') return false;
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    return false;
  }
  return true;
}

// Decided once per page load, before the first render, so a re-render never replays it.
const PLAY = shouldPlay();

export function FinderIntro() {
  const { suburbs, meta, hasLocations } = useData();
  const [phase, setPhase] = useState<'rain' | 'fold' | 'done'>(PLAY && hasLocations && suburbs.length ? 'rain' : 'done');
  const canvas = useRef<HTMLCanvasElement>(null);
  // The counts are written straight to the page: a React render per frame would cost more than the rain.
  const counts = useRef<HTMLParagraphElement>(null);
  const sales = useRef(0);
  sales.current ||= suburbs.reduce((n, r) => n + (r.n_price_24m ?? 0), 0);

  // Any input skips straight to the fold.
  useEffect(() => {
    if (phase !== 'rain') return;
    const skip = () => setPhase('fold');
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, skip, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, skip));
  }, [phase]);

  useEffect(() => {
    if (phase === 'fold') {
      const id = window.setTimeout(() => setPhase('done'), FOLD_MS);
      return () => window.clearTimeout(id);
    }
    if (phase !== 'rain') return;
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const dpr = canvasDpr();
    sizeCanvas(c, w, h, dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pts = suburbs.filter((r) => r.lat != null && r.lon != null);
    const kx = Math.cos((33 * Math.PI) / 180);
    const xs = pts.map((r) => r.lon! * kx);
    const ys = pts.map((r) => r.lat!);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // NSW sits on the right; the counts are on the left, or above it on phones.
    const area = { left: w * 0.45, width: w * 0.5 };
    const top = w >= 640 ? 16 : 112;
    const s = Math.min(area.width / (x1 - x0), (h - top - 16) / (y1 - y0));
    const ox = area.left + (area.width - (x1 - x0) * s) / 2;
    const tx = new Float32Array(pts.length);
    const ty = new Float32Array(pts.length);
    const delay = new Float32Array(pts.length);
    pts.forEach((_, i) => {
      tx[i] = ox + (xs[i]! - x0) * s;
      ty[i] = top + (y1 - ys[i]!) * s;
      // West to east, with a little scatter, so the state fills in like weather coming in.
      delay[i] = ((xs[i]! - x0) / (x1 - x0)) * 0.45 + ((i * 7919) % 100) / 100 * 0.15;
    });
    const ink = getComputedStyle(c).color;
    const figures = [...(counts.current?.querySelectorAll('[data-n]') ?? [])];
    const totals = [meta.counts.rows, sales.current, meta.counts.lgas];
    return addFrame((elapsed) => {
      const p = Math.min(1, elapsed / RAIN_MS);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ink;
      for (let i = 0; i < pts.length; i++) {
        const local = Math.max(0, Math.min(1, (p - delay[i]!) / 0.4));
        if (local <= 0) continue;
        const e = easeOut(local);
        ctx.globalAlpha = 0.35 + 0.65 * e;
        ctx.fillRect(tx[i]! - 1, ty[i]! * e - 1 - (1 - e) * 40, 2, 2);
      }
      ctx.globalAlpha = 1;
      figures.forEach((f, i) => (f.textContent = formatInt(Math.round(totals[i]! * easeOut(p)))));
      if (p >= 1) setPhase('fold');
      return p < 1;
    });
  }, [phase, suburbs, meta]);

  if (phase === 'done') return null;
  return (
    <div className={`finder-intro on-field ${phase === 'fold' ? 'is-folding' : ''}`} aria-hidden="true" data-testid="finder-intro">
      <canvas ref={canvas} className="finder-intro-canvas" />
      <p ref={counts} className="finder-intro-counts code">
        <span><b data-n>0</b> suburb rows</span>
        <span><b data-n>0</b> sales over 24 months</span>
        <span><b data-n>0</b> councils</span>
      </p>
    </div>
  );
}
