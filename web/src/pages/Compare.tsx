import { AnimatePresence, m } from 'framer-motion';
import { lazy, Suspense, useCallback, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Card } from '../components/Card';
import { CopyLink } from '../components/CopyLink';
import { FilterBar } from '../components/filters/FilterBar';
import { RowBadges } from '../components/Flags';
import { LineName } from '../components/LineName';
import { measureLines } from '../components/measureLines';
import { PageHeader } from '../components/PageHeader';
import { SuburbSearch } from '../components/SuburbSearch';
import { useCompare } from '../hooks/useCompare';
import { useData } from '../hooks/useData';
import { useFilteredView, useFilters } from '../hooks/useFilters';
import { useTitle } from '../hooks/useTitle';
import { bestColumns, parseCompareIds } from '../lib/compare';
import { MAX_COMPARE, SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { describeFilters } from '../lib/filters';
import { titleCase } from '../lib/format';
import { gainStat, priceStat, yieldStat } from '../lib/metrics';
import { positionsFor } from '../lib/position';

const CompareChart = lazy(() => import('../components/CompareChart'));

export default function Compare() {
  const { meta, suburbs, byId, hasLocations } = useData();
  const compare = useCompare();
  const { filters, change, reset } = useFilters();
  const shared = useFilteredView(filters);
  const [params, setParams] = useSearchParams();
  const raw = params.get('ids');
  const ids = useMemo(() => parseCompareIds(raw), [raw]);
  const rows = useMemo(() => ids.flatMap((id) => byId.get(id) ?? []), [ids, byId]);
  const unknown = ids.filter((id) => !byId.has(id));
  useTitle('Compare suburbs');

  // The filters stay in the address; only the chosen suburbs change.
  const writeIds = useCallback(
    (next: readonly string[]) =>
      setParams(
        (current) => {
          const p = new URLSearchParams(current);
          if (next.length) p.set('ids', next.join(','));
          else p.delete('ids');
          return p;
        },
        { replace: true },
      ),
    [setParams],
  );
  const setIds = (next: string[]) => {
    compare.replace(next);
    writeIds(next);
  };

  // The URL wins when it names suburbs; otherwise show the current selection.
  const { replace, ids: chosen } = compare;
  useEffect(() => {
    if (raw !== null) replace(parseCompareIds(raw).filter((id) => byId.has(id)));
    else if (chosen.length) writeIds(chosen);
  }, [raw, chosen, byId, replace, writeIds]);

  const matching = shared.view.rows;
  const inFilters = useMemo(() => new Set(matching.map((r) => r.id)), [matching]);
  const lines = measureLines(meta, hasLocations);

  const series = useMemo(
    () =>
      rows.map((r) => {
        const p = positionsFor(r, suburbs, meta);
        const price = p.price.nsw.percentile;
        return {
          id: r.id,
          name: `${titleCase(r.suburb)} (${SEGMENT_SHORT[r.segment]})`,
          values: [p.yield.nsw.percentile, p.gain.nsw.percentile, price === null ? null : 100 - price],
          samples: [yieldStat(r, meta).n, gainStat(r, meta).n, priceStat(r, meta).n],
        };
      }),
    [rows, suburbs, meta],
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">
      <PageHeader
        title="Compare suburbs"
        subtitle={`Up to ${MAX_COMPARE} side by side. Search follows your filters: ${describeFilters(filters, meta)}. ${YIELD_NOTE}`}
        actions={<CopyLink />}
      />
      <FilterBar filters={filters} change={change} reset={reset} shared={shared} />

      <Card lift={false} label="Add a suburb">
        {rows.length < MAX_COMPARE ? (
          <SuburbSearch label="Add a suburb from the filtered list" suburbs={matching} exclude={ids} onPick={(id) => setIds([...rows.map((r) => r.id), id])} />
        ) : (
          <p className="text-sm">You have {MAX_COMPARE} suburbs. Remove one to add another.</p>
        )}
        {unknown.length > 0 && <p className="mt-2 text-sm">Not in the current data: {unknown.join(', ')}.</p>}
      </Card>

      {rows.length === 0 ? (
        <Card lift={false} label="Nothing to compare">
          <p>
            Nothing to compare yet. Search above, or tick suburbs in the{' '}
            <Link to="/" className="link tap">
              Finder
            </Link>
            .
          </p>
        </Card>
      ) : (
        <>
          <Card lift={false} label="Side by side comparison">
            <p className="mb-2 text-xs text-muted sm:hidden">Swipe sideways to see every suburb.</p>
            <div className="swipe" data-testid="compare-swipe">
              <table className="table table-fixed" style={{ width: `max(100%, ${9 + rows.length * 10}rem)` }}>
                <caption className="sr-only">Suburbs side by side. Marked cells hold the highest or lowest value in their row.</caption>
                <thead>
                  <tr>
                    <th scope="col" className="w-36">
                      Measure
                    </th>
                    <AnimatePresence initial={false}>
                      {rows.map((r) => (
                        <m.th key={r.id} scope="col" className="!align-top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
                          <Link to={`/suburb/${r.id}`} className="link tap text-sm">
                            {titleCase(r.suburb)}
                          </Link>
                          <RowBadges row={r} meta={meta} />
                          {!inFilters.has(r.id) && <span className="badge mt-1">Outside current filters</span>}
                          <button
                            type="button"
                            className="btn mt-2 !flex !text-xs"
                            onClick={() => setIds(rows.filter((x) => x.id !== r.id).map((x) => x.id))}
                            aria-label={`Remove ${titleCase(r.suburb)} ${SEGMENT_SHORT[r.segment]}`}
                          >
                            Remove
                          </button>
                        </m.th>
                      ))}
                    </AnimatePresence>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => {
                    const best = line.best ? bestColumns(rows.map(line.best.value), line.best.prefer) : new Set<number>();
                    return (
                      <tr key={line.label}>
                        <th scope="row">
                          <LineName line={line} />
                        </th>
                        {rows.map((r, i) => {
                          const marked = best.has(i);
                          const directional = line.best?.directional === true;
                          return (
                            <td
                              key={r.id}
                              className={marked ? (directional ? 'row-selected' : 'outline-2 -outline-offset-4 outline-control outline-dashed') : undefined}
                            >
                              {line.cell(r)}
                              {marked && (
                                <span className={`badge mt-1 ${directional ? 'badge-info' : ''}`}>
                                  {line.best!.prefer === 'max' ? 'Highest' : 'Lowest'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card lift={false} labelledBy="pct-title">
            <h2 id="pct-title">Percentile among NSW suburbs of the same type</h2>
            <p className="mt-1 text-sm text-muted">
              100 is the highest yield, the highest resale gain and the most affordable. Each suburb is placed within its own
              dwelling type. A missing bar means that figure is not ranked.
            </p>
            <Suspense fallback={<p className="mt-3 text-muted">Loading chart…</p>}>
              <CompareChart series={series} />
            </Suspense>
          </Card>
        </>
      )}
    </div>
  );
}
