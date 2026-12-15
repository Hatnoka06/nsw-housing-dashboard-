import { formatDecimal, formatInt, formatPct, formatPrice } from '../lib/format';
import type { Kpi, Kpis } from '../lib/insights';
import { BigNumber } from './BigNumber';
import { Peel } from './Peel';

interface Tile {
  key: string;
  label: string;
  value: number | null;
  show: (v: number) => string;
  context: string;
  delta: string | null;
}

const arrow = (d: number) => (d > 0 ? '▲' : '▼');

/** The difference from the same median over every eligible suburb in NSW. */
function delta(k: Kpi, show: (difference: number, all: number) => string): string | null {
  if (k.value === null || k.all === null) return null;
  const d = k.value - k.all;
  return Math.abs(d) < 1e-9 ? 'Same as NSW' : `${arrow(d)} ${show(Math.abs(d), k.all)} vs NSW`;
}

export function KpiStrip({ kpis }: { kpis: Kpis }) {
  const from = (n: number) => `Median of ${formatInt(n)} suburbs, n=${formatInt(n)}`;
  const tiles: Tile[] = [
    {
      key: 'count',
      label: 'Suburbs in view',
      value: kpis.count,
      show: (v) => formatInt(v),
      context: `n=${formatInt(kpis.count)} of ${formatInt(kpis.total)}`,
      delta: null,
    },
    {
      key: 'price',
      label: 'Median typical price',
      value: kpis.price.value,
      show: formatPrice,
      context: from(kpis.price.n),
      delta: delta(kpis.price, (d, all) => `${Math.round((d / all) * 100)}%`),
    },
    {
      key: 'yield',
      label: 'Median gross yield (before costs)',
      value: kpis.yield.value,
      show: (v) => formatPct(v),
      context: from(kpis.yield.n),
      delta: delta(kpis.yield, (d) => `${(d * 100).toFixed(1)} pt`),
    },
    {
      key: 'gain',
      label: 'Median annual resale gain',
      value: kpis.gain.value,
      show: (v) => formatPct(v),
      context: from(kpis.gain.n),
      delta: delta(kpis.gain, (d) => `${(d * 100).toFixed(1)} pt`),
    },
    {
      key: 'ptr',
      label: 'Median price to rent',
      value: kpis.ptr.value,
      show: (v) => formatDecimal(v),
      context: from(kpis.ptr.n),
      delta: delta(kpis.ptr, (d) => d.toFixed(1)),
    },
  ];
  // One ruled plate: the typical price dominates; the rest run beside it as a ledger.
  const lead = tiles.find((t) => t.key === 'price')!;
  const rest = tiles.filter((t) => t.key !== 'price');
  const value = (t: Tile, cls: string) => (
    <p className={cls}>{t.value === null ? <span className="text-base text-muted">Not available</span> : <BigNumber value={t.value} format={t.show} />}</p>
  );
  return (
    <section className="kpi-plate peel-host" aria-label="Key figures">
      <Peel
        label="the key figures"
        note={{
          source: 'NSW Valuer General sales and NSW Fair Trading rental bonds, by suburb and dwelling type.',
          basis: 'Each figure is the median of the suburb medians in view, compared with the same median over every eligible NSW suburb.',
          n: `${formatInt(kpis.count)} suburbs in view; a suburb figure needs at least 20 sales or bonds.`,
          formula: 'Gross yield = 52 × weekly rent ÷ price, before costs.',
        }}
      />
      <ul className="kpi-plate-grid">
        <li className="kpi-lead" data-kpi={lead.key}>
          <p className="mono-label">{lead.label}</p>
          {value(lead, 'kpi-lead-value')}
          <p className="code">{lead.context}</p>
          {lead.delta && <p className="code kpi-delta">{lead.delta}</p>}
        </li>
        {rest.map((t) => (
          <li key={t.key} className="kpi-row" data-kpi={t.key}>
            <p className="kpi-row-label">{t.label}</p>
            {value(t, 'kpi-row-value')}
            <p className="code text-muted kpi-row-context">
              {t.context}
              {t.delta && <span className="kpi-delta"> · {t.delta}</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
