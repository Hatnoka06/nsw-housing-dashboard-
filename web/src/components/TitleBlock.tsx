// Every page header is a survey-plan title block: a ruled box on the harbour field, the title on
// the left and the plan's reference cells on the right (data window, count, segment).
import type { ReactNode } from 'react';
import type { DrawingName } from '../lib/illustrations';
import { Drawing } from './ink/Drawing';
import { formatMonth } from '../lib/format';
import type { Meta } from '../types/data';

export interface Cell {
  label: string;
  value: ReactNode;
  /** Shown to screen readers instead of the visible value. */
  spoken?: string;
}

const short = (iso: string) => formatMonth(iso).replace(/ (\d\d)(\d\d)$/, ' $2');

/** The two windows every figure comes from, as title-block cells. */
export function windowCells(meta: Meta): Cell[] {
  return [
    {
      label: 'Sales',
      value: `${short(meta.sales_window.start)}–${short(meta.sales_window.end)}`,
      spoken: `Sales ${formatMonth(meta.sales_window.start)} to ${formatMonth(meta.sales_window.end)}`,
    },
    {
      label: 'Bonds',
      value: `${short(meta.rent_window.start)}–${short(meta.rent_window.end)}`,
      spoken: `Rental bonds ${formatMonth(meta.rent_window.start)} to ${formatMonth(meta.rent_window.end)}`,
    },
  ];
}

export function TitleBlock({
  title,
  kicker,
  subtitle,
  actions,
  cells = [],
  meta,
  children,
  name,
  className = '',
  sheet,
  art,
}: {
  title: ReactNode;
  /** A short code above the title, such as the page's place in the journey. */
  kicker?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  cells?: Cell[];
  /** Adds the data window cells. */
  meta?: Meta | null;
  children?: ReactNode;
  /** view-transition-name for the shared-element morph into this block. */
  name?: string;
  className?: string;
  /** The survey-sheet mark, e.g. "Sheet 1 / 8". */
  sheet?: string;
  /** The chapter plate's ink drawing. */
  art?: DrawingName;
}) {
  const all = [...cells, ...(meta ? windowCells(meta) : [])];
  return (
    <header className={`title-block on-field survey-grid ${className}`} style={name ? { viewTransitionName: name } : undefined}>
      <span className="tb-rule tb-rule-x" aria-hidden="true" />
      <span className="tb-rule tb-rule-y" aria-hidden="true" />
      <div className="tb-main">
        {sheet && <p className="sheet-mark text-on-field-muted">{sheet}</p>}
        {kicker && <p className="label text-on-field-muted">{kicker}</p>}
        <h1 className="tb-title chapter-q ink-bleed">{title}</h1>
        {subtitle && <div className="tb-sub measure">{subtitle}</div>}
        {children}
        {actions && <div className="no-print mt-5 flex flex-wrap gap-2">{actions}</div>}
      </div>
      {art && (
        <div className="tb-art" aria-hidden="true">
          <Drawing name={art} />
        </div>
      )}
      {all.length > 0 && (
        <dl className="tb-cells" aria-label="Plan reference">
          {all.map((c) => (
            <div key={c.label} className="tb-cell">
              <dt className="label text-on-field-muted">{c.label}</dt>
              <dd className="code text-on-field">
                {c.spoken ? (
                  <>
                    <span aria-hidden="true">{c.value}</span>
                    <span className="sr-only">{c.spoken}</span>
                  </>
                ) : (
                  c.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}
