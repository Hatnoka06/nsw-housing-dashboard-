import { Building2, CircleDollarSign, Percent, Scale, TrendingUp, type LucideIcon } from 'lucide-react';
import { formatDecimal, formatInt, formatPct, formatPrice } from '../lib/format';
import type { Kpi, Kpis } from '../lib/insights';
import { BigNumber } from './BigNumber';
import { Card } from './Card';

interface Tile {
  key: string;
  label: string;
  icon: LucideIcon;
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
      icon: Building2,
      value: kpis.count,
      show: (v) => formatInt(v),
      context: `n=${formatInt(kpis.count)} of ${formatInt(kpis.total)}`,
      delta: null,
    },
    {
      key: 'price',
      label: 'Median typical price',
      icon: CircleDollarSign,
      value: kpis.price.value,
      show: formatPrice,
      context: from(kpis.price.n),
      delta: delta(kpis.price, (d, all) => `${Math.round((d / all) * 100)}%`),
    },
    {
      key: 'yield',
      label: 'Median gross yield (before costs)',
      icon: Percent,
      value: kpis.yield.value,
      show: (v) => formatPct(v),
      context: from(kpis.yield.n),
      delta: delta(kpis.yield, (d) => `${(d * 100).toFixed(1)} pt`),
    },
    {
      key: 'gain',
      label: 'Median annual resale gain',
      icon: TrendingUp,
      value: kpis.gain.value,
      show: (v) => formatPct(v),
      context: from(kpis.gain.n),
      delta: delta(kpis.gain, (d) => `${(d * 100).toFixed(1)} pt`),
    },
    {
      key: 'ptr',
      label: 'Median price to rent',
      icon: Scale,
      value: kpis.ptr.value,
      show: (v) => formatDecimal(v),
      context: from(kpis.ptr.n),
      delta: delta(kpis.ptr, (d) => d.toFixed(1)),
    },
  ];
  return (
    <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 xl:grid-cols-[repeat(5,minmax(0,1fr))]" aria-label="Key figures">
      {tiles.map((t, i) => (
        <li key={t.key} className="grid" data-kpi={t.key}>
          <Card index={i} label={t.label} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-start justify-between gap-1">
              <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
                <t.icon size={18} aria-hidden="true" />
              </span>
              {t.delta && <span className="badge">{t.delta}</span>}
            </div>
            <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t.value === null ? <span className="text-base text-muted">Not available</span> : <BigNumber value={t.value} format={t.show} />}
            </p>
            <p className="text-sm font-semibold">{t.label}</p>
            <p className="text-xs text-muted">{t.context}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
