// The facts every hover or tap card shows: price, yield, gain, their n and any flags.
import type { ReactNode } from 'react';
import { POSTCODE_NOTE, SEGMENT_SHORT } from '../lib/constants';
import { formatInt, formatPct, formatPrice, titleCase } from '../lib/format';
import { flagsFor } from '../lib/flags';
import { gainStat, priceStat, priceWindow, rankableYield, yieldStat, type Stat } from '../lib/metrics';
import { spread } from '../lib/stats';
import type { Meta, Suburb } from '../types/data';

function Line({ label, stat, show }: { label: string; stat: Stat; show: (v: number) => string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">
        <span className="font-semibold">{stat.value === null ? stat.reason : show(stat.value)}</span>
        {stat.n !== null && <span className="text-muted"> n={stat.n}</span>}
      </dd>
    </div>
  );
}

/** The same facts for a group of suburbs, such as a bar or a council area. */
export function GroupSummary({ title, rows, meta }: { title: string; rows: readonly Suburb[]; meta: Meta }) {
  const stat = (read: (r: Suburb) => number | null): Stat => {
    const s = spread(rows.map(read));
    return { value: s.median, n: s.n, reason: s.n ? null : 'No figure' };
  };
  const flagged = rows.filter((r) => flagsFor(r).length > 0).length;
  return (
    <div className="min-w-56 text-xs">
      <p className="text-sm font-bold">
        {title} <span className="font-normal text-muted">{formatInt(rows.length)} suburbs</span>
      </p>
      <dl className="mt-1 grid gap-0.5">
        <Line label="Median typical price" stat={stat((r) => priceStat(r, meta).value)} show={formatPrice} />
        <Line label="Median yield (before costs)" stat={stat((r) => rankableYield(r, meta))} show={(v) => formatPct(v)} />
        <Line label="Median resale gain" stat={stat((r) => gainStat(r, meta).value)} show={(v) => formatPct(v)} />
      </dl>
      <p className="mt-1.5">
        {flagged === 0 ? (
          <span className="text-muted">No flags</span>
        ) : (
          <span className="badge badge-warn">{formatInt(flagged)} carry a flag</span>
        )}
      </p>
      <p className="mt-1 text-muted">n counts the suburbs behind each median.</p>
    </div>
  );
}

export function RowSummary({ row, meta, children }: { row: Suburb; meta: Meta; children?: ReactNode }) {
  const flags = flagsFor(row);
  return (
    <div className="min-w-56 text-xs">
      <p className="text-sm font-bold">
        {titleCase(row.suburb)}{' '}
        <span className="font-normal text-muted">
          {row.postcode} · {SEGMENT_SHORT[row.segment]}
        </span>
      </p>
      <dl className="mt-1 grid gap-0.5">
        <Line label="Typical price" stat={priceStat(row, meta)} show={formatPrice} />
        <Line label="Gross yield (before costs)" stat={yieldStat(row, meta)} show={(v) => formatPct(v)} />
        <Line label="Annual resale gain" stat={gainStat(row, meta)} show={(v) => formatPct(v)} />
      </dl>
      <p className="mt-1 text-muted">
        {POSTCODE_NOTE} Price basis {priceWindow(row)}.
      </p>
      <p className="mt-1.5 flex flex-wrap gap-1">
        {flags.length === 0 ? (
          <span className="text-muted">No flags</span>
        ) : (
          flags.map((f) => (
            <span key={f} className="badge badge-warn">
              {f}
            </span>
          ))
        )}
      </p>
      {children}
    </div>
  );
}
