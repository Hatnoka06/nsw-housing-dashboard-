// EXPLORE, the sketchbook wall (Addendum 2 §3). Every suburb's plate on one pannable, zoomable
// wall laid out by geography. Zoomed out, a canvas draws each plate as a small ink square, so NSW
// reads as a map made of plates. Zooming in brings in thumbnails (photo or sketch plate), then
// readable cards with the name, median, n and reliability. Only tiles in view are in the DOM.
import { Minus, Plus, Maximize2 } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { useCurrentSuburb } from '../hooks/useCurrentSuburb';
import { useData } from '../hooks/useData';
import { useTitle } from '../hooks/useTitle';
import { SEGMENT_SHORT } from '../lib/constants';
import { buildWall, tileAt, type WallTile } from '../lib/explore';
import { formatInt, formatPrice, titleCase } from '../lib/format';
import { canvasDpr, sizeCanvas } from '../lib/canvas';
import { addFrame } from '../lib/frameLoop';
import { easeOut, useMotionOK } from '../lib/motion';
import { useCredits } from '../lib/photos';

/** On-screen size of one grid cell, in CSS pixels, at which each layer appears. */
const THUMB_AT = 64;
const CARD_AT = 150;
const MAX_CELL = 260;
/** Cell size a tap or the current suburb flies to: a card with room for its text. */
const FLY_CELL = 200;
/** Plates and pictures join the page a few per frame, centre first. */
const TILES_PER_FRAME = 16;
const IMAGES_PER_FRAME = 4;
const FLY_MS = 600;

type Cam = { x: number; y: number; cell: number };

function inkColours(el: Element) {
  const s = getComputedStyle(el);
  const v = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback;
  return {
    high: v('--ink-data', '#1f5f66'),
    medium: v('--ink-data-soft', '#7aa6a8'),
    low: v('--line-strong', '#9aa5a3'),
    loud: v('--loud', '#e8501a'),
  };
}

export default function Explore() {
  useTitle('Explore');
  const { suburbs, meta } = useData();
  const wall = useMemo(() => buildWall(suburbs, meta), [suburbs, meta]);
  const [current] = useCurrentSuburb();
  const credits = useCredits();
  const motion = useMotionOK();
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, cell: 4 });
  const size = useRef({ w: 0, h: 0 });
  const frame = useRef(0);
  // Read once, and again only when the theme changes.
  const ink = useRef<ReturnType<typeof inkColours> | null>(null);
  // The camera the DOM layer was last laid out for; React state changes only when it must.
  const [view, setView] = useState<Cam & { w: number; h: number }>({ x: 0, y: 0, cell: 4, w: 0, h: 0 });
  const settle = useRef(0);
  // Stops a flight to a tile: any new gesture takes over from where the camera is.
  const land = useRef<(() => void) | null>(null);
  // Same-coloured tiles together, so a frame changes the fill three times instead of thousands.
  const inked = useMemo(() => [...wall.tiles].sort((a, b) => String(a.reliability).localeCompare(String(b.reliability))), [wall]);
  const engaged = useRef(false);
  const [hint, setHint] = useState(false);
  const currentSlug = useMemo(() => wall.tiles.find((t) => t.id === current || current?.startsWith(`${t.slug}-`))?.slug ?? null, [wall, current]);

  const fit = useCallback(() => {
    const { w, h } = size.current;
    const cell = Math.max(1, Math.min(w / wall.cols, h / wall.rows));
    cam.current = { cell, x: (wall.cols * cell - w) / 2, y: (wall.rows * cell - h) / 2 };
  }, [wall]);

  const draw = useCallback(() => {
    frame.current = 0;
    const c = canvas.current;
    const el = box.current;
    if (!c || !el) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const { w, h } = size.current;
    const dpr = canvasDpr();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const { x, y, cell } = cam.current;
    ink.current ??= inkColours(el);
    const colours = ink.current;
    const gap = cell >= 6 ? Math.min(4, cell * 0.12) : cell >= 3 ? 0.5 : 0;
    const c0 = Math.floor(x / cell) - 1;
    const r0 = Math.floor(y / cell) - 1;
    const c1 = Math.ceil((x + w) / cell) + 1;
    const r1 = Math.ceil((y + h) / cell) + 1;
    let loud: WallTile | null = null;
    let fill = '';
    for (const t of inked) {
      if (t.col < c0 || t.col > c1 || t.row < r0 || t.row > r1) continue;
      if (t.slug === currentSlug) loud = t;
      const want = t.reliability === 'High' ? colours.high : t.reliability === 'Medium' ? colours.medium : colours.low;
      if (want !== fill) ctx.fillStyle = fill = want;
      ctx.fillRect(t.col * cell - x + gap / 2, t.row * cell - y + gap / 2, cell - gap, cell - gap);
    }
    if (loud) {
      ctx.strokeStyle = colours.loud;
      ctx.lineWidth = 2;
      const pad = Math.max(2, cell * 0.08);
      ctx.strokeRect(loud.col * cell - x - pad, loud.row * cell - y - pad, cell + pad * 2, cell + pad * 2);
    }
    // The DOM layer follows by transform every frame; its contents are re-laid only when the
    // view settles, so panning never re-renders React.
    const l = layer.current;
    if (l) {
      const v = viewRef.current;
      const s = cell / v.cell;
      // While zooming the layer is hidden and the canvas carries the motion: scaling a layer of
      // photos and plates re-rasters them every frame. Panning is a plain composited translate.
      const zooming = Math.abs(s - 1) > 0.001;
      // A hidden element drops focus to the page; keep it on the wall so the keys keep working.
      if (zooming && l.contains(document.activeElement)) el.focus({ preventScroll: true });
      l.style.visibility = zooming ? 'hidden' : '';
      if (!zooming) l.style.transform = `translate3d(${v.x - x}px, ${v.y - y}px, 0)`;
    }
  }, [inked, currentSlug]);

  const viewRef = useRef(view);
  viewRef.current = view;

  const schedule = useCallback(() => {
    if (layer.current) layer.current.style.willChange = 'transform';
    if (!frame.current) frame.current = requestAnimationFrame(draw);
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const { w, h } = size.current;
      if (layer.current) layer.current.style.willChange = '';
      setView({ ...cam.current, w, h });
    }, 120);
  }, [draw]);

  const clamp = useCallback(() => {
    const c = cam.current;
    const { w, h } = size.current;
    const min = Math.max(1, Math.min(w / wall.cols, h / wall.rows) * 0.8);
    c.cell = Math.min(MAX_CELL, Math.max(min, c.cell));
    const ww = wall.cols * c.cell;
    const wh = wall.rows * c.cell;
    c.x = ww <= w ? (ww - w) / 2 : Math.min(ww - w * 0.5, Math.max(-w * 0.5, c.x));
    c.y = wh <= h ? (wh - h) / 2 : Math.min(wh - h * 0.5, Math.max(-h * 0.5, c.y));
  }, [wall]);

  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      const c = cam.current;
      const next = Math.min(MAX_CELL, Math.max(0.5, c.cell * factor));
      const k = next / c.cell;
      c.x = (c.x + px) * k - px;
      c.y = (c.y + py) * k - py;
      c.cell = next;
      clamp();
      schedule();
    },
    [clamp, schedule],
  );

  /** Moves the camera to a tile at card size (animated unless motion is off). */
  const flyTo = useCallback(
    (t: WallTile, cell = FLY_CELL) => {
      const { w, h } = size.current;
      land.current?.();
      const from = { ...cam.current };
      const to = { cell, x: (t.col + 0.5) * cell - w / 2, y: (t.row + 0.5) * cell - h / 2 };
      if (!motion) {
        cam.current = to;
        clamp();
        schedule();
        return;
      }
      land.current = addFrame((elapsed) => {
        const p = Math.min(1, elapsed / FLY_MS);
        const e = easeOut(p);
        // Zoom in log space so the move feels even; the point under the target stays centred.
        const cellNow = from.cell * Math.pow(to.cell / from.cell, e);
        const cx = ((from.x + w / 2) / from.cell) * (1 - e) + (t.col + 0.5) * e;
        const cy = ((from.y + h / 2) / from.cell) * (1 - e) + (t.row + 0.5) * e;
        cam.current = { cell: cellNow, x: cx * cellNow - w / 2, y: cy * cellNow - h / 2 };
        clamp();
        draw();
        if (p >= 1) schedule();
        return p < 1;
      }, box.current);
    },
    [motion, clamp, schedule, draw],
  );

  // Size, first fit (or the current suburb), and redraw on resize.
  useEffect(() => {
    const el = box.current;
    const c = canvas.current;
    if (!el || !c) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      size.current = { w, h };
      sizeCanvas(c, w, h, canvasDpr());
      if (first) {
        first = false;
        fit();
        const t = currentSlug ? wall.tiles.find((x) => x.slug === currentSlug) : null;
        if (t) {
          const cell = FLY_CELL;
          cam.current = { cell, x: (t.col + 0.5) * cell - w / 2, y: (t.row + 0.5) * cell - h / 2 };
        }
      }
      clamp();
      // Lay the DOM out for this camera before drawing, so a resize never hides the layer.
      const next = { ...cam.current, w, h };
      viewRef.current = next;
      draw();
      setView(next);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      land.current?.();
      cancelAnimationFrame(frame.current);
      window.clearTimeout(settle.current);
    };
    // Only on mount: later camera moves are the user's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wall]);

  // Redraw when the theme or the current suburb changes.
  useEffect(() => {
    draw();
    const mo = new MutationObserver(() => {
      ink.current = null;
      draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => mo.disconnect();
  }, [draw]);

  // Wheel and trackpad: zoom about the pointer. Must be non-passive to keep the page still.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // A plain wheel scrolls the page until the wall is engaged (pressed or focused), so the
      // wall never traps the page; a trackpad pinch (ctrlKey) always zooms.
      if (!e.ctrlKey && !engaged.current) {
        setHint(true);
        return;
      }
      e.preventDefault();
      land.current?.();
      const r = el.getBoundingClientRect();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(dy)) {
        cam.current.x += e.deltaX;
        clamp();
        schedule();
        return;
      }
      zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.002)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, clamp, schedule]);

  // Drag to pan, pinch to zoom, tap to go to a plate.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; pinch: number | null }>({ moved: 0, pinch: null });
  const onPointerDown = (e: React.PointerEvent) => {
    engaged.current = true;
    setHint(false);
    land.current?.();
    if ((e.target as Element).closest('a')) return;
    box.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) gesture.current = { moved: 0, pinch: null };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointers.current;
    const prev = p.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    if (p.size === 1) {
      cam.current.x -= next.x - prev.x;
      cam.current.y -= next.y - prev.y;
      gesture.current.moved += Math.abs(next.x - prev.x) + Math.abs(next.y - prev.y);
      p.set(e.pointerId, next);
      clamp();
      schedule();
      return;
    }
    p.set(e.pointerId, next);
    const [a, b] = [...p.values()];
    if (!a || !b) return;
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const g = gesture.current;
    g.moved += 10;
    if (g.pinch) {
      const r = box.current!.getBoundingClientRect();
      zoomAt(dist / g.pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    }
    g.pinch = dist;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = pointers.current;
    if (!p.has(e.pointerId)) return;
    p.delete(e.pointerId);
    if (p.size < 2) gesture.current.pinch = null;
    if (p.size === 0 && gesture.current.moved < 8 && e.type === 'pointerup') {
      // A tap on a small plate flies in to it; cards are links and open the suburb themselves.
      const r = box.current!.getBoundingClientRect();
      const c = cam.current;
      const t = tileAt(wall, Math.floor((e.clientX - r.left + c.x) / c.cell), Math.floor((e.clientY - r.top + c.y) / c.cell));
      if (t) flyTo(t);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.target as Element).closest('a')) {
      if (!['+', '=', '-', '0'].includes(e.key)) return;
    }
    const { w, h } = size.current;
    const step = Math.round(Math.min(w, h) * 0.2);
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[e.key];
    land.current?.();
    if (m) {
      cam.current.x += m[0];
      cam.current.y += m[1];
      clamp();
      schedule();
    } else if (e.key === '+' || e.key === '=') zoomAt(1.5, w / 2, h / 2);
    else if (e.key === '-') zoomAt(1 / 1.5, w / 2, h / 2);
    else if (e.key === '0') {
      fit();
      schedule();
    } else return;
    e.preventDefault();
  };

  // The DOM layer: tiles in view (plus a margin), laid out for the settled camera.
  const visible = useMemo(() => {
    if (view.cell < THUMB_AT || !view.w) return [];
    const m = view.cell;
    const out: WallTile[] = [];
    for (const t of wall.tiles) {
      const x = t.col * view.cell - view.x;
      const y = t.row * view.cell - view.y;
      if (x > -m * 2 && y > -m * 2 && x < view.w + m && y < view.h + m) out.push(t);
    }
    // Centre first, so the plates being looked at load before the margins.
    const cx = (view.x + view.w / 2) / view.cell;
    const cy = (view.y + view.h / 2) / view.cell;
    return out.sort((a, b) => Math.hypot(a.col - cx, a.row - cy) - Math.hypot(b.col - cx, b.row - cy));
  }, [wall, view]);

  // Images mount a few per frame, never all at once: decoding a screenful of photos and plates in
  // one frame is the wall's worst jank on WebKit.
  const [tick, setTick] = useState(0);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    // Plates already on screen keep their picture; only new ones queue.
    const now = new Set(visible.map((t) => t.slug));
    seen.current = new Set([...seen.current].filter((s) => now.has(s)));
    setTick(0);
    if (!visible.length) return;
    return addFrame(() => {
      setTick((n) => n + 1);
      let added = 0;
      for (const t of visible) {
        if (seen.current.has(t.slug)) continue;
        seen.current.add(t.slug);
        if (++added >= IMAGES_PER_FRAME) return true;
      }
      return false;
    });
  }, [visible]);
  const mounted = (tick + 1) * TILES_PER_FRAME;

  useEffect(() => {
    // The layer was just laid out for this camera: reset its transform to match.
    draw();
  }, [visible, draw]);

  const level = view.cell >= CARD_AT ? 'cards' : view.cell >= THUMB_AT ? 'thumbs' : 'map';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Explore"
        subtitle={`Every suburb's plate on one wall, placed by where it is. ${formatInt(wall.tiles.length)} suburbs${wall.unplaced ? `; ${formatInt(wall.unplaced)} without a position are left off` : ''}.`}
        actions={
          <div className="flex gap-2" role="group" aria-label="Zoom the wall">
            <button type="button" className="btn" aria-label="Zoom in" onClick={() => zoomAt(1.6, size.current.w / 2, size.current.h / 2)}>
              <Plus size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.6, size.current.w / 2, size.current.h / 2)}>
              <Minus size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                fit();
                schedule();
              }}
            >
              <Maximize2 size={16} aria-hidden="true" /> All of NSW
            </button>
          </div>
        }
      />
      <div
        ref={box}
        className="explore-wall"
        data-testid="explore-wall"
        data-level={level}
        tabIndex={0}
        role="application"
        aria-roledescription="wall of suburb plates"
        aria-label="Suburb plates by location. Drag or use the arrow keys to move, plus and minus to zoom, 0 for all of NSW. Zoom in to read a plate; each card opens its suburb."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onFocus={() => {
          engaged.current = true;
          setHint(false);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) engaged.current = false;
        }}
        onPointerLeave={() => {
          if (document.activeElement !== box.current && !box.current?.contains(document.activeElement)) engaged.current = false;
        }}
      >
        <canvas ref={canvas} className="explore-canvas" aria-hidden="true" />
        <div ref={layer} className="explore-layer">
          {visible.slice(0, mounted).map((t) => (
            <WallCard
              key={t.slug}
              tile={t}
              view={view}
              cards={level === 'cards'}
              current={t.slug === currentSlug}
              photo={Boolean(credits?.[t.slug])}
              image={seen.current.has(t.slug)}
              minN={meta.thresholds.min_n}
              navigate={navigate}
            />
          ))}
        </div>
        {hint && (
          <p className="explore-hint" aria-hidden="true">
            Click the wall to zoom with the wheel, or pinch
          </p>
        )}
        <p className="explore-key" aria-hidden="true">
          <span className="explore-swatch is-high" /> High
          <span className="explore-swatch is-medium" /> Medium
          <span className="explore-swatch is-low" /> Low or too few sales
        </p>
      </div>
      <p className="text-sm text-muted measure">
        Each square is one suburb, shaded by how reliable its median price is (how many sales it rests on). Positions are nudged so every plate
        fits; the <Link to="/map" className="link">Map</Link> shows true positions.
      </p>
    </div>
  );
}

// Memoised: an image batch or a pan re-renders only the tiles whose props changed.
const WallCard = memo(function WallCard({
  tile: t,
  view,
  cards,
  current,
  photo,
  image,
  minN,
  navigate,
}: {
  image: boolean;
  tile: WallTile;
  view: Cam;
  cards: boolean;
  current: boolean;
  photo: boolean;
  minN: number;
  navigate: (to: string) => void;
}) {
  const base = import.meta.env.BASE_URL;
  const name = titleCase(t.suburb);
  const style = {
    width: view.cell,
    height: view.cell,
    transform: `translate(${t.col * view.cell - view.x}px, ${t.row * view.cell - view.y}px)`,
  };
  const px = Math.round(view.cell);
  // Photos sit in the same duotone as everywhere else (Addendum 3); the current suburb's blooms.
  const thumb = !image ? null : photo ? (
    <picture className="explore-photo">
      <source type="image/avif" srcSet={`${base}photos/${t.slug}/3x2-400.avif`} />
      <img src={`${base}photos/${t.slug}/3x2-800.webp`} alt="" width={px} height={px} decoding="async" draggable={false} />
    </picture>
  ) : (
    <img src={`${base}plates/${t.slug}.svg`} alt="" width={px} height={px} decoding="async" draggable={false} className="is-plate" />
  );
  if (!cards) {
    return (
      <div className={`explore-tile ${current ? 'is-current' : ''}`} style={style} aria-hidden="true">
        {thumb}
      </div>
    );
  }
  return (
    <Link
      to={`/suburb/${t.id}`}
      className={`explore-tile explore-card ${current ? 'is-current' : ''}`}
      style={style}
      draggable={false}
      onClick={(e) => {
        e.preventDefault();
        navigate(`/suburb/${t.id}`);
      }}
    >
      <span className="explore-thumb">{thumb}</span>
      <span className="explore-name kw">{name}</span>
      <span className="explore-figure">
        {t.price === null ? (
          <>Too few sales{t.n !== null && <span className="explore-n"> (n={formatInt(t.n)})</span>}</>
        ) : (
          <>
            {formatPrice(t.price)}
            <span className="explore-n"> n={formatInt(t.n!)}</span>
          </>
        )}
      </span>
      <span className="explore-rel">
        {SEGMENT_SHORT[t.segment]}
        {t.reliability ? ` · ${t.reliability} reliability` : ` · below ${minN} sales`}
      </span>
    </Link>
  );
});

