// A small NSW atlas in dots (geography mode): every suburb with a reliable point, drawn on canvas
// (3,000 points). Suburbs that match the current search are ink; the rest are faint; the current
// suburb is the loud peg. Repaints are cheap, so it follows the budget ruler while dragging.
// The same figures are in the results list, so the canvas is aria-hidden behind a text summary.
import { useEffect, useMemo, useRef } from 'react';
import { useWidth } from '../../hooks/useSize';
import type { Suburb } from '../../types/data';

interface Props {
  rows: readonly Suburb[];
  /** Ids that match the current filters and budget. */
  lit: ReadonlySet<string>;
  currentId?: string | null;
  /** Height as a share of width; NSW is a little wider than tall. */
  aspect?: number;
  summary: string;
  className?: string;
}

// NSW mainland bounds (with a little margin), equirectangular with the cosine at 33°S.
const LON: [number, number] = [140.8, 153.8];
const LAT: [number, number] = [-37.6, -28.0];
const KX = Math.cos((33 * Math.PI) / 180);

export function NswDots({ rows, lit, currentId = null, aspect = 0.82, summary, className = '' }: Props) {
  const [box, width] = useWidth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const pts = useMemo(
    () =>
      rows.flatMap((r) =>
        r.lat === null || r.lon === null ? [] : [{ id: r.id, x: (r.lon - LON[0]) * KX, y: LAT[1] - r.lat, rural: r.centroid_rural === true }],
      ),
    [rows],
  );
  const height = Math.round(width * aspect);

  useEffect(() => {
    const c = canvas.current;
    if (!c || width === 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(c);
    const ink = css.getPropertyValue('--ink-data').trim() || '#1f5f66';
    const faint = css.getPropertyValue('--line-strong').trim() || 'rgba(0,0,0,.3)';
    const loud = css.getPropertyValue('--loud').trim() || '#e8501a';
    const text = css.getPropertyValue('--text').trim() || '#111';
    const spanX = (LON[1] - LON[0]) * KX;
    const spanY = LAT[1] - LAT[0];
    const k = Math.min(width / spanX, height / spanY);
    const ox = (width - spanX * k) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const r = width < 360 ? 1.1 : 1.5;
    // Faint first, then lit on top, so matches never hide under the rest.
    ctx.fillStyle = faint;
    for (const p of pts) if (!lit.has(p.id)) ctx.fillRect(ox + p.x * k - r / 2, p.y * k - r / 2, r, r);
    ctx.fillStyle = ink;
    for (const p of pts) {
      if (!lit.has(p.id)) continue;
      ctx.beginPath();
      ctx.arc(ox + p.x * k, p.y * k, r * 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
    const cur = currentId ? pts.find((p) => p.id === currentId) : undefined;
    if (cur) {
      ctx.beginPath();
      ctx.arc(ox + cur.x * k, cur.y * k, 5, 0, Math.PI * 2);
      ctx.fillStyle = loud;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = text;
      ctx.stroke();
    }
  }, [pts, lit, currentId, width, height]);

  return (
    <figure ref={box} className={`nsw-dots ${className}`}>
      <canvas ref={canvas} style={{ width: '100%', height }} aria-hidden="true" data-current={currentId ? '' : undefined} />
      <figcaption className="nsw-dots-caption code">{summary}</figcaption>
    </figure>
  );
}
