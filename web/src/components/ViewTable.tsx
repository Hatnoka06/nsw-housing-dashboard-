// The suburbs currently in view, ordered by the Finder score. Follows the chart selection.
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useData } from '../hooks/useData';
import type { FilteredView, Filters } from '../lib/filters';
import { activeWeights } from '../lib/finderParams';
import { flagsFor } from '../lib/flags';
import { formatInt, formatPct, formatPrice } from '../lib/format';
import { rowName } from '../lib/insights';
import { gainStat, isRankableRow, priceBasisText, priceStat, priceWindow, yieldBasisText, yieldStat, type Stat } from '../lib/metrics';
import { scoreRows } from '../lib/score';
import { Card } from './Card';
import { PostcodeNote } from './PostcodeNote';
import { ShortlistButton } from './ShortlistButton';
import { Tooltip } from './Tooltip';
import { VirtualTable } from './Virtual';

const figure = (s: Stat, show: (v: number) => string, tip?: string, suffix?: string) => {
  const sample = s.n === null ? null : `n=${formatInt(s.n)}${suffix ? ` \u00b7 ${suffix}` : ''}`;
  return (
    <>
      <span className="font-semibold">{s.value === null ? '–' : show(s.value)}</span>
      {sample && <span className="text-xs text-muted"> {tip ? <Tooltip text={tip}>{sample}</Tooltip> : sample}</span>}
    </>
  );
};

export function ViewTable({ view, filters }: { view: FilteredView; filters: Filters }) {
  const { meta } = useData();
  const items = useMemo(() => {
    const rankable = view.rows.filter((r) => isRankableRow(r, meta));
    const { ranked, unscored } = scoreRows(rankable, activeWeights(filters), meta);
    return [
      ...ranked.map((s) => ({ row: s.row, score: Math.round(s.score) as number | null, partial: s.partial })),
      ...unscored.map((row) => ({ row, score: null, partial: false })),
      ...view.rows.filter((r) => !isRankableRow(r, meta)).map((row) => ({ row, score: null, partial: false })),
    ];
  }, [view, filters, meta]);

  return (
    <Card labelledBy="view-table-title">
      <h2 id="view-table-title">
        {filters.brush ? 'Suburbs in the selection' : 'Suburbs in view'} ({formatInt(items.length)})
      </h2>
      <p className="mt-1 text-sm text-muted">Ordered by the Finder score; suburbs that miss a part of it follow the complete ones. Gross yield is before costs.</p>
      <PostcodeNote className="mt-1" />
      <div className="mt-3" data-testid="view-table">
        {items.length === 0 ? (
          <p className="text-sm">No suburb matches.</p>
        ) : (
          <VirtualTable
            label="Suburbs in view"
            rows={items}
            rowKey={(i) => i.row.id}
            height={360}
            rowHeight={56}
            columns={[
              {
                header: 'Suburb',
                cell: (i) => (
                  <Link to={`/suburb/${i.row.id}`} className="kw link tap font-semibold">
                    {rowName(i.row)}
                  </Link>
                ),
              },
              { header: 'Score', numeric: true, cell: (i) => (i.score === null ? 'Not ranked' : i.partial ? `${i.score} (partial)` : i.score) },
              { header: 'LGA', cell: (i) => i.row.lga },
              { header: 'Typical price', numeric: true, cell: (i) => figure(priceStat(i.row, meta), formatPrice, priceBasisText(i.row), priceWindow(i.row)) },
              { header: 'Gross yield (before costs)', numeric: true, cell: (i) => figure(yieldStat(i.row, meta), formatPct, yieldBasisText(i.row)) },
              { header: 'Resale gain', numeric: true, cell: (i) => figure(gainStat(i.row, meta), formatPct) },
              { header: 'Flags', cell: (i) => flagsFor(i.row).join(', ') || 'None' },
              { header: 'Shortlist', cell: (i) => <ShortlistButton compact id={i.row.id} name={rowName(i.row)} /> },
            ]}
          />
        )}
      </div>
    </Card>
  );
}
