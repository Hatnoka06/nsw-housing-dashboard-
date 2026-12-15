// The frame every Insights chart shares: takeaway, "How to read this", the same numbers
// as a table, PNG export, a hidden row count and a refusal to draw too few rows.
import { Download, HelpCircle, Table2 } from 'lucide-react';
import { Icon } from '../icons';
import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useData } from '../../hooks/useData';
import { useWidth } from '../../hooks/useSize';
import { ATTRIBUTION, NOT_ADVICE, POSTCODE_NOTE } from '../../lib/constants';
import { exportSvgAsPng } from '../../lib/exportPng';
import { formatDate, formatInt, formatMonth } from '../../lib/format';
import { MIN_CHART_ROWS, TOO_FEW } from '../../lib/insights';
import { Card } from '../Card';
import { motionOK } from '../../lib/motion';
import { Peel } from '../Peel';

export function HowTo({ sentence, example }: { sentence: string; example: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="btn btn-ghost text-sm" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Icon icon={HelpCircle} size={16} /> How to read this
      </button>
      <div id={id} hidden={!open} className="popover">
        <p>{sentence}</p>
        <p className="mt-2 text-muted">
          <span className="label">Example</span> {example}
        </p>
      </div>
    </div>
  );
}

interface Props {
  title: string;
  takeaway: string;
  how: { sentence: string; example: string };
  /** Rows behind the chart; below the minimum nothing is drawn. */
  rows: number;
  /** Rows kept out by the data quality defaults, or a fuller sentence. */
  hidden?: number | string;
  controls?: ReactNode;
  table: () => ReactNode;
  /** Draws the SVG at the given width. */
  children: (width: number) => ReactElement;
  below?: ReactNode;
  overlay?: ReactNode;
  className?: string;
  /** Marks a chart built on a derived metric (Addendum 4), with a one-line formula. */
  derived?: string;
  /** Charts of a chosen few (Compare, one suburb's costs) set their own minimum; distributions keep the default. */
  minRows?: number;
}

export function ChartCard({ title, takeaway, how, rows, hidden, controls, table, children, below, overlay, className, derived, minRows = MIN_CHART_ROWS }: Props) {
  const { meta } = useData();
  const id = useId();
  const [box, width] = useWidth(640, { deferOffscreen: true });
  const chart = useRef<HTMLDivElement>(null);
  const [showTable, setShowTable] = useState(false);
  const [error, setError] = useState('');
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const enough = rows >= minRows;
  // One readout for every mark that carries a data-tip: hover with a mouse, tap on touch.
  const showTip = (e: React.PointerEvent) => {
    const t = (e.target as Element).getAttribute?.('data-tip');
    const host = chart.current?.getBoundingClientRect();
    if (!t || !host) {
      if (e.type !== 'pointermove') setTip(null);
      return;
    }
    setTip({ text: t, x: e.clientX - host.left, y: e.clientY - host.top });
  };

  // EVIDENCE RULES (§9.8): the dashed and dotted lines (medium and low evidence) draw in once, the
  // first time the chart is seen, after the solid marks. Set by script only, so without it (or in
  // print, or with motion off) every line simply shows.
  useEffect(() => {
    const el = chart.current;
    if (!el || !motionOK() || typeof IntersectionObserver === 'undefined') return;
    el.dataset.evidence = 'pending';
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        el.dataset.evidence = 'drawn';
        io.disconnect();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [enough]);

  const save = async () => {
    const svg = chart.current?.querySelector<SVGSVGElement>('svg[data-chart]');
    if (!svg) return;
    try {
      setError('');
      await exportSvgAsPng(
        svg,
        {
          title,
          takeaway,
          footer: `${ATTRIBUTION}. Sales ${formatDate(meta.sales_window.start)} to ${formatDate(meta.sales_window.end)}. Gross yield is before costs. ${POSTCODE_NOTE} ${NOT_ADVICE}.`,
        },
        `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`,
      );
    } catch (e) {
      console.warn(e);
      setError('The image could not be saved in this browser.');
    }
  };

  const hiddenLine =
    typeof hidden === 'string' ? hidden : hidden !== undefined ? `${formatInt(hidden)} hidden: low sample or flagged.` : null;

  return (
    <Card labelledBy={id} className={`peel-host flex flex-col ${className ?? ''}`}>
      <Peel
        label={title}
        note={{
          source: 'NSW Valuer General sales and NSW Fair Trading rental bonds, by suburb and dwelling type.',
          basis: POSTCODE_NOTE,
          window: `Sales ${formatDate(meta.sales_window.start)} to ${formatDate(meta.sales_window.end)}; bonds ${formatMonth(meta.rent_window.start)} to ${formatMonth(meta.rent_window.end)}.`,
          n: `${formatInt(rows)} suburbs in this chart; a figure needs at least ${meta.thresholds.min_n} sales or bonds.`,
          formula: derived,
        }}
        extra={
          <p className="mt-2">
            {how.sentence} <span className="text-muted">For example, {how.example}</span>
          </p>
        }
      />
      <div data-testid="chart-card" className="contents">
        <div className="chart-head">
          <h2 id={id} className="min-w-0">
            {title}
            {derived && (
              <span className="badge badge-derived ml-2 align-middle" title={derived}>
                Derived
              </span>
            )}
          </h2>
          <div className="no-print flex flex-wrap gap-1">
            <HowTo {...how} />
            {enough && (
              <button type="button" className="btn btn-ghost text-sm" onClick={save} aria-label={`Download ${title} as PNG`}>
                <Icon icon={Download} size={16} /> PNG
              </button>
            )}
          </div>
        </div>
        <p className="takeaway" data-testid="takeaway" aria-live="polite">
          {enough ? takeaway : `${TOO_FEW} (${formatInt(rows)} match; at least ${minRows} are needed).`}
        </p>
        {enough && controls && <div className="mt-3 flex flex-wrap items-center gap-2">{controls}</div>}
        <div ref={box} className="chart-measure relative mt-3 min-w-0">
          {enough ? (
            <div ref={chart} onPointerOver={showTip} onPointerDown={showTip} onPointerLeave={() => setTip(null)}>
              {width > 0 && children(width)}
              {tip && (
                <p
                  className="chart-tip code"
                  role="status"
                  style={{ left: Math.max(0, Math.min(tip.x + 12, width - 240)), top: Math.max(0, tip.y - 44) }}
                >
                  {tip.text}
                </p>
              )}
            </div>
          ) : (
            <div className="too-few">
              <p className="font-semibold">{TOO_FEW}</p>
              <p className="code text-muted">
                n={formatInt(rows)} · needs {minRows}
              </p>
            </div>
          )}
          {overlay}
        </div>
        {enough && below}
        {hiddenLine && (
          <p className="mt-2 text-xs text-muted" data-testid="chart-hidden">
            {hiddenLine}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-1 text-xs">
            {error}
          </p>
        )}
        {rows > 0 && (
          <div className="no-print mt-3 border-t border-line pt-1">
            <button type="button" className="btn btn-ghost text-sm" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
              <Icon icon={Table2} size={16} /> {showTable ? 'Hide data table' : 'Show data table'}
            </button>
            {showTable && <div className="mt-3">{table()}</div>}
          </div>
        )}
      </div>
    </Card>
  );
}
