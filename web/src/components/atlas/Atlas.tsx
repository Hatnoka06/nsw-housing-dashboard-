// THE ATLAS (Addendum 1 §1): every suburb row as one dot on the harbour field, drawn on canvas
// (DPR capped at 2, typed arrays; the loop sleeps when idle and while offscreen). Layouts morph
// with a stagger by distance from the centre (≤1100ms; shorter on low-power devices; instant when
// motion is off). Missing figures glide into a labelled "Not enough data" tray, never to 0.
// Filtered-out dots dim and shrink. Hover or touch-drag shows the survey crosshair snapped to the
// nearest dot with a mono readout (name, value, n); click or tap opens the suburb; arrow keys move
// between dots and Enter opens. "View as list" gives the same rows as a table.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useWidth } from '../../hooks/useSize';
import { usePhone } from '../../hooks/useMedia';
import { atlasLayout, LAYOUT_LABEL, type AtlasLayout, type Layout } from '../../lib/atlas';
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

type Box = { x: number; y: number; w: number; h: number };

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
  const [hover, setHover] = useState<number | null>(null);
  const [list, setList] = useState(false);
  const [live, setLive] = useState('');

  // Positions: start, target, now, and a per-dot delay.
  const st = useRef({ sx: new Float32Array(0), sy: new Float32Array(0), tx: new Float32Array(0), ty: new Float32Array(0), cx: new Float32Array(0), cy: new Float32Array(0), delay: new Float32Array(0), t0: 0, dur: 0, raf: 0, visible: true, ready: false });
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

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c || width === 0) return;
    const s = st.current;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(width * dpr) || c.height !== Math.round(height * dpr)) {
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
    }
    const css = getComputedStyle(c);
    const ink = css.getPropertyValue('--atlas-dot').trim() || '#8fb8b4';
    const muted = css.getPropertyValue('--on-field-muted').trim() || '#9bb';
    const text = css.getPropertyValue('--on-field').trim() || '#eef';
    const loud = css.getPropertyValue('--loud').trim() || '#ff6a2b';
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

    // Dots: dimmed first, then lit, then the current suburb.
    const r = phone ? 1.6 : 2.1;
    const n = rows.length;
    for (const pass of [0, 1]) {
      for (let i = 0; i < n; i++) {
        const isLit = lit.has(rows[i]!.id);
        if ((pass === 1) !== isLit) continue;
        const x = s.cx[i]!;
        const y = s.cy[i]!;
        const rr = isLit ? r : r * 0.7;
        ctx.globalAlpha = isLit ? (current.tray[i] ? 0.5 : 0.95) : 0.22;
        const seg = rows[i]!.segment;
        if (seg === 'unit') {
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, rr, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = ink;
          ctx.beginPath();
          ctx.arc(x, y, seg === 'rural_house' ? rr * 0.8 : rr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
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
  }, [width, height, current, phone, rows, lit, currentIndex, hover]);

  // Morph to the new targets when the layout or size changes.
  useEffect(() => {
    if (width === 0) return;
    const s = st.current;
    const { tx, ty } = targets();
    const n = rows.length;
    const first = !s.ready || s.cx.length !== n;
    s.sx = first ? tx.slice() : s.cx.slice();
    s.sy = first ? ty.slice() : s.cy.slice();
    s.tx = tx;
    s.ty = ty;
    s.cx = first ? tx.slice() : s.cx;
    s.cy = first ? ty.slice() : s.cy;
    s.ready = true;
    const low = isLowPower();
    const maxDelay = low ? 200 : 500;
    const dur = low ? 400 : 600;
    s.delay = new Float32Array(n);
    // Stagger by distance of the destination from the centre: the shape opens outwards.
    const ccx = width / 2;
    const ccy = height / 2;
    const far = Math.hypot(ccx, ccy) || 1;
    for (let i = 0; i < n; i++) s.delay[i] = (Math.hypot(tx[i]! - ccx, ty[i]! - ccy) / far) * maxDelay;
    s.dur = dur;
    s.t0 = performance.now();
    cancelAnimationFrame(s.raf);
    if (first || !motion || !s.visible) {
      s.cx = tx.slice();
      s.cy = ty.slice();
      draw();
      return;
    }
    const tick = (now: number) => {
      let busy = false;
      for (let i = 0; i < n; i++) {
        const p = Math.min(1, Math.max(0, (now - s.t0 - s.delay[i]!) / s.dur));
        if (p < 1) busy = true;
        const k = easeOut(p);
        s.cx[i] = s.sx[i]! + (s.tx[i]! - s.sx[i]!) * k;
        s.cy[i] = s.sy[i]! + (s.ty[i]! - s.sy[i]!) * k;
      }
      draw();
      if (busy && s.visible) s.raf = requestAnimationFrame(tick);
      else if (!busy) return;
      else {
        // Scrolled away mid-morph: finish at once and sleep.
        s.cx = s.tx.slice();
        s.cy = s.ty.slice();
        draw();
      }
    };
    s.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(s.raf);
    // draw is read fresh each frame through the ref-free closure; targets covers layout and size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets, motion]);

  // Repaint for anything that does not move dots: filters, hover, theme.
  useEffect(() => {
    draw();
  }, [draw]);

  // Sleep offscreen.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const io = new IntersectionObserver(([e]) => {
      st.current.visible = !!e?.isIntersecting;
    });
    io.observe(c);
    return () => io.disconnect();
  }, []);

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
