// "Pond ripple" (Addendum 2 §4): when a suburb is chosen, survey rings at real distances (5, 10
// and 20 km) spread from its peg across the map. A canvas on top of MapLibre, never a distortion
// of the map. Each ring is a dashed ink circle with its distance label; the peg is loud. Suburbs
// light up as a ring passes them (the map draws that from `onReach`). Reduced motion or "Motion
// off": the rings are drawn at once.
import type { Map as MapLibre } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { canvasDpr, sizeCanvas } from '../../lib/canvas';
import { addFrame } from '../../lib/frameLoop';
import { easeOut } from '../../lib/motion';

export const RIPPLE_KM = [5, 10, 20] as const;
const KM_PER_DEG_LAT = 111.32;
const FONT = '500 11px "Martian Mono Variable", "Martian Mono", ui-monospace, monospace';

interface Props {
  map: MapLibre;
  at: { lon: number; lat: number } | null;
  motion: boolean;
  /** Called with the distance the rings have reached, in km (rises to 20). */
  onReach: (km: number) => void;
}

const css = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export function Ripple({ map, at, motion, onReach }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reach = useRef(onReach);
  reach.current = onReach;

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    let lastKm = -1;
    const DURATION = 900;
    const ink = css('--text', '#12211f');
    const loud = css('--loud', '#e8501a');
    const sheet = css('--sheet', '#f2f4f0');
    const labels = RIPPLE_KM.map((ring) => ({ ring, label: `${ring} km`, w: 0 }));
    let width = 0;
    let height = 0;
    let dpr = 1;
    // Read the size here and on resize only, never inside a frame.
    const size = () => {
      const box = map.getContainer();
      width = box.clientWidth;
      height = box.clientHeight;
      dpr = canvasDpr();
      sizeCanvas(c, width, height, dpr);
      c.style.width = `${width}px`;
      c.style.height = `${height}px`;
      ctx.font = FONT;
      for (const l of labels) l.w = ctx.measureText(l.label).width + 8;
    };
    size();

    const draw = (progress: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!at) return;
      const centre = map.project([at.lon, at.lat]);
      const pxPerKm = Math.abs(map.project([at.lon, at.lat + 1 / KM_PER_DEG_LAT]).y - centre.y);
      const km = 20 * easeOut(progress);
      ctx.lineWidth = 1.25;
      ctx.font = FONT;
      ctx.textAlign = 'center';
      for (const { ring, label, w } of labels) {
        // A ring is drawn once the travelling front has reached it.
        if (km < ring * 0.999 && progress < 1) continue;
        const r = ring * pxPerKm;
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(centre.x, centre.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const y = centre.y - r;
        if (y > 12) {
          ctx.fillStyle = sheet;
          ctx.fillRect(centre.x - w / 2, y - 8, w, 16);
          ctx.fillStyle = ink;
          ctx.fillText(label, centre.x, y + 4);
        }
      }
      if (progress < 1) {
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.35 * (1 - progress);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centre.x, centre.y, km * pxPerKm, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // The peg: a loud dot with one ring, as the survey peg elsewhere.
      ctx.fillStyle = loud;
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = loud;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(centre.x, centre.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      const reached = Math.floor(km);
      if (reached !== lastKm) {
        lastKm = reached;
        reach.current(progress >= 1 ? 20 : reached);
      }
    };

    let done = !(at && motion);
    let stop: (() => void) | undefined;
    if (done) draw(1);
    else
      stop = addFrame((elapsed) => {
        const p = Math.min(1, elapsed / DURATION);
        draw(p);
        done = p >= 1;
        return !done;
      }, c);
    // After the ripple, the rings follow the map as it moves.
    const onMove = () => {
      if (done) draw(1);
    };
    map.on('move', onMove);
    const onResize = () => {
      size();
      onMove();
    };
    map.on('resize', onResize);
    return () => {
      stop?.();
      map.off('move', onMove);
      map.off('resize', onResize);
    };
  }, [map, at, motion]);

  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0" data-testid="ripple" />;
}
