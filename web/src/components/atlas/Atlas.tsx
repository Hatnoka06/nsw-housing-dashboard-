// THE ATLAS (Addendum 1 §1): every suburb row as one dot on the harbour field, drawn on canvas
// (DPR capped at 2, typed arrays; the loop sleeps when idle and while offscreen). Layouts morph
// with a stagger by distance from the centre (≤900ms; shorter on low-power devices; instant when
// motion is off). Missing figures glide into a labelled "Not enough data" tray, never to 0.
// Filtered-out dots dim and shrink. Hover or touch-drag shows the survey crosshair snapped to the
// nearest dot with a mono readout (name, value, n); click or tap opens the suburb; arrow keys move
// between dots and Enter opens. "View as list" gives the same rows as a table.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useWidth } from '../../hooks/useSize';
import { usePhone } from '../../hooks/useMedia';
import { atlasLayout, LAYOUT_LABEL, LAYOUTS, type AtlasLayout, type Layout } from '../../lib/atlas';
import { canvasDpr, sizeCanvas } from '../../lib/canvas';
import { addFrame } from '../../lib/frameLoop';
import { isLowPower } from '../../lib/lowPower';
import { easeOut, useMotionOK } from '../../lib/motion';
import { rowName } from '../../lib/insights';
import type { Meta, Suburb } from '../../types/data';
import { VirtualTable } from '../Virtual';
import { Download } from 'lucide-react';
import { HowTo } from '../charts/ChartCard';
import { exportCanvasAsPng } from '../../lib/exportPng';
import { ATTRIBUTION, NOT_ADVICE } from '../../lib/constants';

interface Props {
  rows: readonly Suburb[];
  meta: Meta;
  layout: Layout;
  /** Ids that pass the page's filters; the rest dim. */
  lit: ReadonlySet<string>;
  currentId: string | null;
  /** Height over width on a wide screen. */
  aspect?: number;
}

/** Side of one dot's cell in the sprite, in CSS pixels. */
const CELL = 6;

type Box = { x: number; y: number; w: number; h: number };

interface Art {
  key: string;
  /** The axes and labels, as pixels: every frame starts as a copy of them. */
  axes: Uint8ClampedArray;
  out: ImageData;
  /** The inked pixels of the six dot shapes, one after another: where (from the cell's corner) and how much (0 to 1). */
  at: Int32Array;
  cover: Float32Array;
  /** Where each shape starts in those lists; the seventh entry is the end. */
  from: Uint32Array;
  cell: number;
  ink: readonly [number, number, number];
  text: string;
  loud: string;
}

/** Blends every dot into the frame's pixels: one upload per frame instead of 3,000 drawing calls. */
function blend(a: Art, order: Uint16Array, kind: Uint8Array, alphaOf: (j: number, i: number) => number, cx: Float32Array, cy: Float32Array, dpr: number): void {
  const { out, at, cover, from, cell, ink } = a;
  const { data, width, height } = out;
  data.set(a.axes);
  const [r, g, b] = ink;
  const n = Math.min(order.length, cx.length);
  for (let j = 0; j < n; j++) {
    const i = order[j]!;
    const alpha = alphaOf(j, i);
    const x0 = Math.round(cx[i]! * dpr - cell / 2);
    const y0 = Math.round(cy[i]! * dpr - cell / 2);
    if (x0 < 0 || y0 < 0 || x0 + cell > width || y0 + cell > height) continue;
    const p0 = (y0 * width + x0) * 4;
    const end = from[kind[i]! + 1]!;
    for (let k = from[kind[i]!]!; k < end; k++) {
      const p = p0 + at[k]!;
      const sa = cover[k]! * alpha;
      const da = data[p + 3]! / 255;
      const oa = sa + da * (1 - sa);
      const t = sa / oa;
      data[p] = data[p]! + (r - data[p]!) * t;
      data[p + 1] = data[p + 1]! + (g - data[p + 1]!) * t;
      data[p + 2] = data[p + 2]! + (b - data[p + 2]!) * t;
      data[p + 3] = oa * 255;
    }
  }
}

function frame(width: number, height: number, l: AtlasLayout, phone: boolean) {
  const trayH = l.trayCount > 0 ? (phone ? 44 : 52) : 0;
  const m = { top: 16, right: 16, bottom: (l.xTicks.length ? 40 : 12) + trayH, left: l.lanes.length ? (phone ? 12 : 120) : l.yTicks.length ? 48 : 16 };
  let plot: Box = { x: m.left, y: m.top, w: width - m.left - m.right, h: height - m.top - m.bottom };
  if (l.aspect !== null) {
    // Keep the shape of NSW: fit inside, centred.
    const w = Math.min(plot.w, plot.h / l.aspect);
    const h = w * l.aspect;
    plot = { x: plot.x + (plot.w - w) / 2, y: plot.y + (plot.h - h) / 2, w, h };
  }
  const tray: Box = { x: m.left, y: height - trayH + 18, w: width - m.left - m.right, h: trayH - 22 };
  return { plot, tray, trayH };
}

const LAYOUT_HOW: Record<Layout, string> = {
  geo: 'Geography places each dot at its suburb, so the dots form NSW.',
  ladder: 'The price ladder places each dot by its typical price (log scale, cheapest on the left), one lane per dwelling type.',
  yg: 'Yield × gain puts gross yield (before costs) across and the typical annual resale gain up.',
  reliability: 'Evidence places each dot by the sales behind its typical price (log scale), one lane per reliability level.',
};

export function Atlas({ rows, meta, layout, lit, currentId, aspect = 0.72 }: Props) {
  const navigate = useNavigate();
  const phone = usePhone();
  const motion = useMotionOK();
  const [box, width] = useWidth();
  const canvas = useRef<HTMLCanvasElement>(null);
  const savePng = () => {
    if (!canvas.current) return;
    const shown = rows.filter((r) => lit.has(r.id)).length;
    void exportCanvasAsPng(
      canvas.current,
      {
        title: `Atlas: ${LAYOUT_LABEL[layout].toLowerCase()}`,
        takeaway: `${shown.toLocaleString('en-AU')} of ${rows.length.toLocaleString('en-AU')} suburb rows match your filters.`,
        footer: `${ATTRIBUTION}. Gross yield is before costs. ${NOT_ADVICE}.`,
      },
      `atlas-${layout}.png`,
    ).catch((e) => console.warn(e));
  };
  const uid = useId();
  const height = Math.round(phone ? Math.max(260, width * 0.78) : Math.max(360, width * aspect));
  const layouts = useMemo(() => new Map<Layout, AtlasLayout>(), [rows, meta]);
  const get = useCallback(
    (k: Layout) => {
      let l = layouts.get(k);
      if (!l) {
        l = atlasLayout(rows, meta, k);
        layouts.set(k, l);
      }
      return l;
    },
    [layouts, rows, meta],
  );
  const current = get(layout);
  // Work out the other layouts one at a time while the browser is idle, so the first morph to each
  // does not stall on it.
  useEffect(() => {
    const todo = LAYOUTS.filter((k) => !layouts.has(k));
    let id = 0;
    const later: (f: () => void) => number = 'requestIdleCallback' in window ? (f) => window.requestIdleCallback(f, { timeout: 2000 }) : (f) => setTimeout(f, 200) as unknown as number;
    const next = () => {
      const k = todo.shift();
      if (!k) return;
      get(k);
      id = later(next);
    };
    id = later(next);
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, [get, layouts]);
  const [hover, setHover] = useState<number | null>(null);
  const [list, setList] = useState(false);
  const [live, setLive] = useState('');

  // Positions: start, target, now, and a per-dot delay.
  const st = useRef({ sx: new Float32Array(0), sy: new Float32Array(0), tx: new Float32Array(0), ty: new Float32Array(0), cx: new Float32Array(0), cy: new Float32Array(0), delay: new Float32Array(0), ready: false });
  // What each dot looks like, worked out once per filter change instead of once per dot per frame:
  // the drawing order (dimmed first), and 0 to 2 for house, rural house and unit, plus 3 when dimmed.
  const look = useMemo(() => {
    const order = new Uint16Array(rows.length);
    const kind = new Uint8Array(rows.length);
    let dim = 0;
    let top = rows.length;
    rows.forEach((r, i) => {
      const base = r.segment === 'unit' ? 2 : r.segment === 'rural_house' ? 1 : 0;
      const on = lit.has(r.id);
      kind[i] = on ? base : base + 3;
      if (on) order[--top] = i;
      else order[dim++] = i;
    });
    return { order, kind, dim };
  }, [rows, lit]);
  // Painted once and reused: the axes and labels, the six dot shapes, and the theme's colours.
  const art = useRef<Art | null>(null);
  const [theme, setTheme] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => setTheme((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    // The labels are set in a web font: repaint them once it has arrived.
    let live = true;
    void document.fonts?.ready.then(() => live && setTheme((t) => t + 1));
    return () => {
      live = false;
      mo.disconnect();
    };
  }, []);
  const currentIndex = useMemo(() => rows.findIndex((r) => r.id === currentId), [rows, currentId]);

  const targets = useCallback(() => {
    const { plot, tray } = frame(width, height, current, phone);
    const n = rows.length;
    const tx = new Float32Array(n);
    const ty = new Float32Array(n);
    const cols = Math.max(1, Math.floor(tray.w / 5));
    let k = 0;
    for (let i = 0; i < n; i++) {
      if (current.tray[i]) {
        tx[i] = tray.x + (k % cols) * 5 + 2;
        ty[i] = tray.y + Math.floor(k / cols) * 5 + 2;
        k++;
      } else {
        tx[i] = plot.x + current.x[i]! * plot.w;
        ty[i] = plot.y + current.y[i]! * plot.h;
      }
    }
    return { tx, ty };
  }, [width, height, current, phone, rows.length]);

  /** The still parts of the picture, painted again only when the layout, size or theme changes. */
  const prepare = useCallback(() => {
    const dpr = canvasDpr();
    const key = `${layout}|${width}|${height}|${dpr}|${phone}|${theme}|${current.trayCount}`;
    if (art.current?.key === key) return art.current;
    const css = getComputedStyle(canvas.current!);
    const ink = css.getPropertyValue('--atlas-dot').trim() || '#8fb8b4';
    const muted = css.getPropertyValue('--on-field-muted').trim() || '#9bb';
    const text = css.getPropertyValue('--on-field').trim() || '#eef';
    const loud = css.getPropertyValue('--loud').trim() || '#ff6a2b';
    const axes = document.createElement('canvas');
    // The six dot shapes, drawn once by the browser and read back as coverage.
    const dots = document.createElement('canvas');
    const cell = Math.ceil(CELL * dpr);
    dots.width = cell * 6;
    dots.height = cell;
    const d = dots.getContext('2d', { willReadFrequently: true })!;
    d.fillStyle = ink;
    d.strokeStyle = ink;
    d.lineWidth = dpr;
    const r = (phone ? 1.6 : 2.1) * dpr;
    for (let k = 0; k < 6; k++) {
      const rr = (k >= 3 ? r * 0.7 : r) * (k % 3 === 1 ? 0.8 : 1);
      d.beginPath();
      d.arc(k * cell + cell / 2, cell / 2, rr, 0, Math.PI * 2);
      if (k % 3 === 2) d.stroke();
      else d.fill();
    }
    const px = d.getImageData(0, 0, cell * 6, cell).data;
    const inked: number[] = [];
    const covers: number[] = [];
    const from = new Uint32Array(7);
    const stride = Math.round(width * dpr);
    let solid = 0;
    for (let k = 0; k < 6; k++) {
      from[k] = inked.length;
      for (let v = 0; v < cell; v++)
        for (let u = 0; u < cell; u++) {
          const p = (v * cell * 6 + k * cell + u) * 4;
          if (px[p + 3]! > px[solid + 3]!) solid = p;
          if (px[p + 3] === 0) continue;
          inked.push((v * stride + u) * 4);
          covers.push(px[p + 3]! / 255);
        }
    }
    from[6] = inked.length;
    sizeCanvas(axes, width, height, dpr);
    const ctx = axes.getContext('2d', { willReadFrequently: true })!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { plot, tray, trayH } = frame(width, height, current, phone);
    ctx.font = '11px "Martian Mono", ui-monospace, monospace';
    ctx.fillStyle = muted;
    ctx.strokeStyle = muted;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    for (const t of current.xTicks) {
      const x = Math.round(plot.x + t.at * plot.w) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, plot.y);
      ctx.lineTo(x, plot.y + plot.h);
      ctx.stroke();
    }
    for (const t of current.yTicks) {
      const y = Math.round(plot.y + t.at * plot.h) + 0.5;
      ctx.beginPath();
      ctx.moveTo(plot.x, y);
      ctx.lineTo(plot.x + plot.w, y);
      ctx.stroke();
    }
    for (const lane of current.lanes) {
      const y = Math.round(plot.y + lane.from * plot.h) + 0.5;
      ctx.beginPath();
      ctx.moveTo(plot.x - (phone ? 0 : 110), y);
      ctx.lineTo(plot.x + plot.w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    for (const t of current.xTicks) ctx.fillText(t.label, plot.x + t.at * plot.w, plot.y + plot.h + 6);
    if (current.xLabel) {
      ctx.textAlign = 'right';
      ctx.fillText(current.xLabel, plot.x + plot.w, plot.y + plot.h + 22);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const t of current.yTicks) ctx.fillText(t.label, plot.x - 6, plot.y + t.at * plot.h);
    if (current.yLabel) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(current.yLabel, plot.x + 4, plot.y + 2);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const lane of current.lanes) ctx.fillText(lane.label, phone ? plot.x + 2 : 8, plot.y + lane.from * plot.h + 6);
    if (trayH > 0) {
      ctx.fillText(`Not enough data · ${current.trayCount.toLocaleString('en-AU')}`, tray.x, tray.y - 16);
    }

    const still = ctx.getImageData(0, 0, axes.width, axes.height);
    return (art.current = {
      key,
      axes: still.data,
      out: ctx.createImageData(axes.width, axes.height),
      at: Int32Array.from(inked),
      cover: Float32Array.from(covers),
      from,
      cell,
      ink: [px[solid]!, px[solid + 1]!, px[solid + 2]!],
      text,
      loud,
    });
  }, [layout, width, height, current, phone, theme]);

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c || width === 0) return;
    const s = st.current;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = canvasDpr();
    sizeCanvas(c, width, height, dpr);
    const a = prepare();
    const { text, loud } = a;
    // Dimmed first, then lit, then the current suburb on top.
    const { order, kind, dim } = look;
    blend(a, order, kind, (j, i) => (j < dim ? 0.22 : current.tray[i] ? 0.5 : 0.95), s.cx, s.cy, dpr);
    ctx.putImageData(a.out, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    if (currentIndex >= 0) {
      const x = s.cx[currentIndex]!;
      const y = s.cy[currentIndex]!;
      ctx.fillStyle = loud;
      ctx.strokeStyle = text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (hover !== null && s.ready) {
      const x = s.cx[hover]!;
      const y = s.cy[hover]!;
      ctx.strokeStyle = loud;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, height);
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(width, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.strokeStyle = text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [width, height, current, prepare, look, currentIndex, hover]);
  const paint = useRef(draw);
  paint.current = draw;

  // Morph to the new targets when the layout or size changes.
  useEffect(() => {
    if (width === 0) return;
    const s = st.current;
    const { tx, ty } = targets();
    const n = rows.length;
    const first = !s.ready || s.cx.length !== n;
    if (first) {
      s.sx = tx.slice();
      s.sy = ty.slice();
      s.cx = tx.slice();
      s.cy = ty.slice();
      s.delay = new Float32Array(n);
    } else {
      // From wherever each dot is now, so a new layout can interrupt a morph.
      s.sx.set(s.cx);
      s.sy.set(s.cy);
    }
    s.tx = tx;
    s.ty = ty;
    s.ready = true;
    if (first || !motion) {
      s.cx.set(tx);
      s.cy.set(ty);
      paint.current();
      return;
    }
    const low = isLowPower();
    const maxDelay = low ? 150 : 300;
    const dur = low ? 400 : 600;
    // Stagger by distance of the destination from the centre: the shape opens outwards.
    const ccx = width / 2;
    const ccy = height / 2;
    const far = Math.hypot(ccx, ccy) || 1;
    for (let i = 0; i < n; i++) s.delay[i] = (Math.hypot(tx[i]! - ccx, ty[i]! - ccy) / far) * maxDelay;
    return addFrame((elapsed) => {
      for (let i = 0; i < n; i++) {
        const k = easeOut(Math.min(1, Math.max(0, (elapsed - s.delay[i]!) / dur)));
        s.cx[i] = s.sx[i]! + (s.tx[i]! - s.sx[i]!) * k;
        s.cy[i] = s.sy[i]! + (s.ty[i]! - s.sy[i]!) * k;
      }
      paint.current();
      return elapsed < maxDelay + dur;
    }, canvas.current);
    // Everything that moves a dot is in targets; the painting is read fresh through the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets, motion]);

  // Repaint for anything that does not move dots: filters, hover, theme.
  useEffect(() => {
    draw();
  }, [draw]);

  const nearest = (px: number, py: number, maxD = 28): number | null => {
    const s = st.current;
    let best = -1;
    let bd = maxD * maxD;
    for (let i = 0; i < s.cx.length; i++) {
      const d = (s.cx[i]! - px) ** 2 + (s.cy[i]! - py) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best < 0 ? null : best;
  };

  const announce = (i: number | null) => setLive(i === null ? '' : current.readout(rows[i]!));

  const down = useRef<{ x: number; y: number; id: number } | null>(null);
  const local = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  const step = (dx: number, dy: number) => {
    const s = st.current;
    const from = hover ?? (currentIndex >= 0 ? currentIndex : 0);
    const ox = s.cx[from]!;
    const oy = s.cy[from]!;
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < s.cx.length; i++) {
      if (i === from) continue;
      const vx = s.cx[i]! - ox;
      const vy = s.cy[i]! - oy;
      const along = vx * dx + vy * dy;
      if (along <= 0.5) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const score = along + across * 2;
      if (score < bd) {
        bd = score;
        best = i;
      }
    }
    if (best >= 0) {
      setHover(best);
      announce(best);
    }
  };

  const readoutRow = hover === null ? null : rows[hover]!;
  const hx = hover === null ? 0 : st.current.cx[hover]!;
  const hy = hover === null ? 0 : st.current.cy[hover]!;

  return (
    <div className="atlas" data-layout={layout}>
      <div ref={box} className="atlas-stage relative">
        <canvas
          ref={canvas}
          className="atlas-canvas"
          style={{ width: '100%', height, touchAction: 'pan-y' }}
          tabIndex={0}
          role="application"
          aria-roledescription="atlas"
          aria-label={`Atlas of ${rows.length.toLocaleString('en-AU')} suburb rows, ${LAYOUT_LABEL[layout].toLowerCase()} layout. Arrow keys move between dots, Enter opens the suburb. View as list gives the same rows as a table.`}
          aria-describedby={`${uid}-live`}
          onPointerMove={(e) => {
            const [x, y] = local(e);
            if (e.pointerType !== 'mouse' && !down.current) return;
            const i = nearest(x, y, e.pointerType === 'mouse' ? 24 : 40);
            setHover(i);
          }}
          onPointerDown={(e) => {
            const [x, y] = local(e);
            down.current = { x, y, id: e.pointerId };
            if (e.pointerType !== 'mouse') setHover(nearest(x, y, 40));
          }}
          onPointerUp={(e) => {
            const d = down.current;
            down.current = null;
            if (!d) return;
            const [x, y] = local(e);
            if (Math.hypot(x - d.x, y - d.y) > 8) return;
            const i = nearest(x, y, e.pointerType === 'mouse' ? 24 : 40);
            if (i !== null) navigate(`/suburb/${rows[i]!.id}`);
          }}
          onPointerCancel={() => (down.current = null)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
          onKeyDown={(e) => {
            const dirs: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            const d = dirs[e.key];
            if (d) {
              e.preventDefault();
              step(d[0], d[1]);
            } else if (e.key === 'Enter' && hover !== null) {
              navigate(`/suburb/${rows[hover]!.id}`);
            } else if (e.key === 'Escape') {
              setHover(null);
              announce(null);
            }
          }}
          onFocus={() => {
            if (hover === null) {
              const i = currentIndex >= 0 ? currentIndex : 0;
              setHover(i);
              announce(i);
            }
          }}
        />
        {readoutRow && (
          <div
            className={`atlas-readout code ${phone ? 'atlas-readout-dock' : ''}`}
            style={phone ? undefined : { left: Math.min(width - 280, Math.max(0, hx + 12)), top: Math.max(0, hy - 52) }}
            aria-hidden="true"
          >
            <span key={readoutRow.id} className="atlas-readout-name kw kw-in">
              {rowName(readoutRow)}
            </span>
            <span>{current.readout(readoutRow).split(' · ').slice(1).join(' · ')}</span>
          </div>
        )}
        <p id={`${uid}-live`} className="sr-only" aria-live="polite">
          {live}
        </p>
      </div>
      <div className="atlas-foot">
        <ul className="legend atlas-legend" aria-label="Key">
          <li>
            <svg width={12} height={12} aria-hidden="true">
              <circle cx={6} cy={6} r={4} fill="currentColor" />
            </svg>
            House
          </li>
          <li>
            <svg width={12} height={12} aria-hidden="true">
              <circle cx={6} cy={6} r={4} fill="none" stroke="currentColor" strokeWidth={1.25} />
            </svg>
            Unit
          </li>
          <li>
            <svg width={12} height={12} aria-hidden="true">
              <circle cx={6} cy={6} r={5} fill="var(--loud)" />
            </svg>
            Current suburb
          </li>
          <li className="text-muted">Faint: outside your filters</li>
        </ul>
        <div className="flex flex-wrap items-center gap-1">
          <HowTo
            sentence={`Every dot is one suburb and dwelling type: filled for houses, a ring for units. ${LAYOUT_HOW[layout]} Faint dots are outside your filters; the loud dot is the current suburb. Rows without the figure for this layout sit in the "Not enough data" tray, never at zero.`}
            example="hover or tap a dot to read its name, value and n; Enter opens it."
          />
          <button type="button" className="btn btn-ghost text-sm" onClick={savePng}>
            <Download size={16} aria-hidden="true" /> PNG
          </button>
          <button type="button" className="btn btn-ghost text-sm" aria-expanded={list} onClick={() => setList(!list)}>
            {list ? 'Hide list' : 'View as list'}
          </button>
        </div>
      </div>
      {list && (
        <div className="atlas-list mt-3">
          <VirtualTable
            label={`Atlas rows, ${LAYOUT_LABEL[layout].toLowerCase()}`}
            rows={rows.filter((r) => lit.has(r.id))}
            rowKey={(r) => r.id}
            columns={[
              { header: 'Suburb', cell: (r) => rowName(r) },
              { header: LAYOUT_LABEL[layout], cell: (r) => current.readout(r).split(' · ').slice(1).join(' · ') },
            ]}
          />
        </div>
      )}
    </div>
  );
}
