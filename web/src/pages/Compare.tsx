import { AnimatePresence, m } from 'framer-motion';
import { lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Card } from '../components/Card';
import { Chapter } from '../components/Chapter';
import { CopyLink } from '../components/CopyLink';
import { FilterBar } from '../components/filters/FilterBar';
import { RowBadges } from '../components/Flags';
import { LineName } from '../components/LineName';
import { measureLines } from '../components/measureLines';
import { PageHeader } from '../components/PageHeader';
import { LazyMount } from '../components/LazyMount';
import { SuburbPages } from '../components/compare/SuburbPages';
import { LETTERS } from '../lib/analysis/compareView';
import { defaultsFor } from '../lib/rvbParams';
import { SuburbSearch } from '../components/SuburbSearch';
import { useCompare } from '../hooks/useCompare';
import { useData } from '../hooks/useData';
import { useFilteredView, useFilters } from '../hooks/useFilters';
import { useTitle } from '../hooks/useTitle';
import { bestColumns, parseCompareIds } from '../lib/compare';
import { MAX_COMPARE, SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { describeFilters } from '../lib/filters';
import { titleCase } from '../lib/format';

const CompareDotsCard = lazy(() => import('../components/charts/CompareDotsCard'));
const FingerprintCard = lazy(() => import('../components/charts/FingerprintCard'));
const WaterfallCard = lazy(() => import('../components/charts/WaterfallCard'));

export default function Compare() {
  const { meta, byId, hasLocations } = useData();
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

  // Trace over and the cost waterfall each pick one suburb by letter.
  const [traceOn, setTraceOn] = useState(false);
  const [traceAt, setTraceAt] = useState(1);
  const [costAt, setCostAt] = useState(0);
  const traced = rows[Math.min(traceAt, rows.length - 1)] ?? null;
  const costRow = rows[Math.min(costAt, rows.length - 1)] ?? null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">
      <PageHeader
        title="Compare suburbs"
        subtitle={`Up to ${MAX_COMPARE} side by side. Search follows your filters: ${describeFilters(filters, meta)}. ${YIELD_NOTE}`}
        actions={<CopyLink />}
      />
      <FilterBar filters={filters} change={change} reset={reset} shared={shared} />

      <Card label="Add a suburb">
        {rows.length < MAX_COMPARE ? (
          <SuburbSearch label="Add a suburb from the filtered list" suburbs={matching} exclude={ids} onPick={(id) => setIds([...rows.map((r) => r.id), id])} />
        ) : (
          <p className="text-sm">You have {MAX_COMPARE} suburbs. Remove one to add another.</p>
        )}
        {unknown.length > 0 && <p className="mt-2 text-sm">Not in the current data: {unknown.join(', ')}.</p>}
      </Card>

      {rows.length === 0 ? (
        <Card label="Nothing to compare">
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
          <SuburbPages rows={rows} />

          <Chapter id="dots" mark="Chapter 1" title="Side by side" note="A is the loud mark, the suburb chosen first. Each row has its own scale, shared by every suburb.">
            <LazyMount height={[1180, 960]}>
              <CompareDotsCard rows={rows} />
            </LazyMount>
          </Chapter>

          {rows.length >= 2 && (
            <Chapter id="trace" mark="Chapter 2" title="Laid over A" field note="Lay another suburb over A on tracing vellum: same scales, open squares.">
            <section className="grid gap-2" aria-label="Trace over">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn" aria-pressed={traceOn} onClick={() => setTraceOn(!traceOn)}>
                  {traceOn ? 'Lift the tracing' : 'Trace over A'}
                </button>
                {traceOn && rows.length > 2 && (
                  <div className="seg" role="group" aria-label="Suburb to trace">
                    {rows.slice(1).map((r, j) => (
                      <button key={r.id} type="button" className="btn" aria-pressed={traced?.id === r.id} onClick={() => setTraceAt(j + 1)}>
                        {LETTERS[j + 1]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <LazyMount height={[620, 439]}>
                <FingerprintCard
                  row={rows[0]!}
                  over={traceOn ? traced : null}
                  title={traceOn && traced ? `${titleCase(traced.suburb)} traced over ${titleCase(rows[0]!.suburb)}` : `Where does A, ${titleCase(rows[0]!.suburb)}, sit in NSW?`}
                />
              </LazyMount>
            </section>
            </Chapter>
          )}

          <Chapter id="table" mark="The table" title="Every figure" note="Marked cells hold the highest or lowest value in their row; best is only marked where one end is better.">
          <Card label="Side by side comparison">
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
                              className={marked ? (directional ? 'cell-best' : 'outline-2 -outline-offset-4 outline-control outline-dashed') : undefined}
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
          </Chapter>

          {rows.length >= 2 && costRow && (
            <Chapter id="costs" mark="Costs" title="The first year" note="Illustrative: the calculator's placeholder rates, before any change in the home's value.">
            <LazyMount height={[610, 536]}>
              <div className="grid gap-2">
                <div className="seg self-start" role="group" aria-label="Suburb for the year one costs">
                  {rows.map((r, i) => (
                    <button key={r.id} type="button" className="btn" aria-pressed={r.id === costRow.id} onClick={() => setCostAt(i)}>
                      {LETTERS[i]} {titleCase(r.suburb)}
                    </button>
                  ))}
                </div>
                <WaterfallCard
                  inputs={defaultsFor(costRow, meta).inputs}
                  id={`wf-${costRow.id}`}
                  title={`Where does the money go in year one in ${titleCase(costRow.suburb)}? (illustrative)`}
                />
              </div>
            </LazyMount>
            </Chapter>
          )}
        </>
      )}
    </div>
  );
}
