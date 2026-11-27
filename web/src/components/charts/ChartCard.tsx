// The frame every Insights chart shares: takeaway, "How to read this", the same numbers
// as a table, PNG export, a hidden row count and a refusal to draw too few rows.
import { Download, HelpCircle, Table2 } from 'lucide-react';
import { useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useData } from '../../hooks/useData';
import { useWidth } from '../../hooks/useSize';
import { ATTRIBUTION, NOT_ADVICE, POSTCODE_NOTE } from '../../lib/constants';
import { exportSvgAsPng } from '../../lib/exportPng';
import { formatDate, formatInt } from '../../lib/format';
import { MIN_CHART_ROWS, TOO_FEW } from '../../lib/insights';
import { Card } from '../Card';

export function HowTo({ sentence, example }: { sentence: string; example: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="btn !text-xs" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <HelpCircle size={15} aria-hidden="true" /> How to read this
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute right-0 z-30 mt-2 w-72 max-w-[80vw] rounded-2xl border border-control bg-solid p-3 text-xs leading-relaxed shadow-xl"
      >
        <p>{sentence}</p>
        <p className="mt-1.5 text-muted">Example: {example}</p>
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
  index?: number;
  className?: string;
}

export function ChartCard({ title, takeaway, how, rows, hidden, controls, table, children, below, overlay, index, className }: Props) {
  const { meta } = useData();
  const id = useId();
  const [box, width] = useWidth();
  const chart = useRef<HTMLDivElement>(null);
  const [showTable, setShowTable] = useState(false);
  const [error, setError] = useState('');
  const enough = rows >= MIN_CHART_ROWS;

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
    <Card labelledBy={id} index={index} className={`flex flex-col ${className ?? ''}`}>
      <div data-testid="chart-card" className="contents">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 id={id} className="min-w-0">
            {title}
          </h2>
          <div className="no-print flex flex-wrap gap-1.5">
            <HowTo {...how} />
            {enough && (
              <button type="button" className="btn !text-xs" onClick={save} aria-label={`Download ${title} as PNG`}>
                <Download size={15} aria-hidden="true" /> PNG
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-sm font-medium" data-testid="takeaway" aria-live="polite">
          {enough ? takeaway : `${TOO_FEW} (${formatInt(rows)} match; at least ${MIN_CHART_ROWS} are needed).`}
        </p>
        {enough && controls && <div className="mt-3 flex flex-wrap items-center gap-2">{controls}</div>}
        <div ref={box} className="relative mt-3 min-w-0">
          {enough ? (
            <div ref={chart}>{width > 0 && children(width)}</div>
          ) : (
            <div className="grid min-h-56 place-items-center rounded-2xl border border-dashed border-control p-4 text-center text-muted">
              {TOO_FEW}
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
          <div className="no-print mt-3">
            <button type="button" className="btn !text-xs" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
              <Table2 size={15} aria-hidden="true" /> {showTable ? 'Hide data table' : 'Show data table'}
            </button>
            {showTable && <div className="mt-3">{table()}</div>}
          </div>
        )}
      </div>
    </Card>
  );
}
