// The detail pane of the Finder's master–detail layout: the selected suburb's reference box,
// its figures with n, and the way on. The suburb page's fingerprint joins it in P6.
import { stamp } from '../lib/stamp';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useCompare } from '../hooks/useCompare';
import { MAX_COMPARE, POSTCODE_NOTE, SEGMENT_SHORT } from '../lib/constants';
import { flagsFor } from '../lib/flags';
import { formatAud, formatDecimal, formatPct, formatPrice, titleCase } from '../lib/format';
import { gainStat, priceRange, priceStat, priceToRentStat, priceWindow, rentStat, yieldStat, type Stat } from '../lib/metrics';
import type { Meta, Suburb } from '../types/data';
import { CompareIcon } from './icons';
import { ShortlistButton } from './ShortlistButton';

function Figure({ label, stat, show }: { label: string; stat: Stat; show: (v: number) => string }) {
  return (
    <div className="peek-figure">
      <dt className="label text-muted">{label}</dt>
      <dd>
        {stat.value === null ? (
          <span className="text-sm text-muted">{stat.reason}</span>
        ) : (
          <span className="figure text-xl">{show(stat.value)}</span>
        )}
        {stat.n !== null && <span className="code block text-muted">n={stat.n}</span>}
      </dd>
    </div>
  );
}

export function SuburbPeek({ row, meta, children }: { row: Suburb; meta: Meta; children?: ReactNode }) {
  const compare = useCompare();
  const chosen = compare.ids.includes(row.id);
  const range = priceRange(row, meta);
  const flags = flagsFor(row);
  return (
    <section className="peek sheet" aria-labelledby="peek-title" aria-live="polite">
      <header className="peek-head on-field">
        <h2 id="peek-title" className="display text-2xl">
          {titleCase(row.suburb)}
        </h2>
        <dl className="peek-cells">
          <div>
            <dt className="label">LGA</dt>
            <dd className="code">{row.lga}</dd>
          </div>
          <div>
            <dt className="label">Postcode</dt>
            <dd className="code">{row.postcode}</dd>
          </div>
          <div>
            <dt className="label">Type</dt>
            <dd className="code">{SEGMENT_SHORT[row.segment]}</dd>
          </div>
        </dl>
      </header>
      <dl className="peek-figures">
        <Figure label={`Typical price · ${priceWindow(row)}`} stat={priceStat(row, meta)} show={formatPrice} />
        <Figure label="Weekly rent" stat={rentStat(row, meta)} show={formatAud} />
        <Figure label="Gross yield, before costs" stat={yieldStat(row, meta)} show={(v) => formatPct(v)} />
        <Figure label="Price to rent" stat={priceToRentStat(row, meta)} show={(v) => formatDecimal(v)} />
        <Figure label="Annual resale gain" stat={gainStat(row, meta)} show={(v) => formatPct(v)} />
      </dl>
      {range.low !== null && range.high !== null && (
        <p className="px-4 text-sm">
          The middle half of sales ran from <strong>{formatPrice(range.low)}</strong> to <strong>{formatPrice(range.high)}</strong>{' '}
          <span className="code text-muted">n={range.n}</span>.
        </p>
      )}
      {flags.length > 0 && (
        <p className="flex flex-wrap gap-1 px-4 pt-2">
          {flags.map((f) => (
            <span key={f} className="badge badge-warn">
              {f}
            </span>
          ))}
        </p>
      )}
      {children}
      <p className="px-4 pt-2 text-xs text-muted">{POSTCODE_NOTE}</p>
      <div className="peek-actions">
        <Link to={`/suburb/${row.id}`} className="btn btn-primary">
          Open suburb
        </Link>
        <Link to={`/rent-vs-buy?suburb=${row.id}`} className="btn">
          Rent vs buy
        </Link>
        <button
          type="button"
          className="btn"
          aria-pressed={chosen}
          disabled={!chosen && compare.full}
          title={!chosen && compare.full ? `You can compare up to ${MAX_COMPARE} suburbs` : undefined}
          onClick={(e) => {
            if (!chosen) stamp(e.currentTarget, titleCase(row.suburb), 'compare');
            compare.toggle(row.id);
          }}
        >
          <CompareIcon size={18} active={chosen} />
          {chosen ? 'In compare' : 'Add to compare'}
        </button>
        <ShortlistButton id={row.id} name={titleCase(row.suburb)} />
      </div>
    </section>
  );
}
