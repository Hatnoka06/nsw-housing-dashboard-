import { ArrowDownUp, Scale } from 'lucide-react';
import { lazy, useCallback, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { NarratorPanel } from '../components/NarratorPanel';
import { narrateBudget } from '../lib/narrate';
import { rememberCurrent, useCurrentSuburb, withCurrent } from '../hooks/useCurrentSuburb';
import { Card } from '../components/Card';
import { CopyLink } from '../components/CopyLink';
import { FilterBar } from '../components/filters/FilterBar';
import { LazyMount } from '../components/LazyMount';
import { Onboarding } from '../components/Onboarding';
import { PageHeader } from '../components/PageHeader';
import { PostcodeNote } from '../components/PostcodeNote';
import { Pager } from '../components/Pager';
import { ResultsTable, suburbName } from '../components/ResultsTable';
import { ScoreKey } from '../components/ScoreStack';
import { SuburbPeek } from '../components/SuburbPeek';
import { useData } from '../hooks/useData';
import { useFilteredView, useFilters } from '../hooks/useFilters';
import { useMedia, usePhone } from '../hooks/useMedia';
import { useTitle } from '../hooks/useTitle';
import { PAGE_SIZE, SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { describeFilters, type Brush } from '../lib/filters';
import { activeWeights, parseTableState, writeTableState, type TableState } from '../lib/finderParams';
import { formatInt, formatPrice } from '../lib/format';
import { priceN, priceStat, rentStat, yieldStat } from '../lib/metrics';
import { DEFAULT_DIR, finderLists, paginate, scoreRows, SORT_KEYS, sortRanked, type ScoredRow, type SortKey } from '../lib/score';
import type { Meta, Suburb } from '../types/data';

const EcdfCard = lazy(() => import('../components/charts/EcdfCard'));
const ScatterCard = lazy(() => import('../components/charts/ScatterCard'));

const SORT_LABEL: Record<SortKey, string> = {
  score: 'Score',
  suburb: 'Suburb',
  lga: 'LGA',
  price: 'Typical price',
  rent: 'Weekly rent',
  yield: 'Gross yield',
  ptr: 'Price to rent',
  gain: 'Resale gain',
  n: 'Sales (n)',
};

/** Why a row is listed but not ranked, with the sample sizes that caused it. */
function unrankedReason(row: Suburb, meta: Meta): string {
  const price = priceStat(row, meta);
  if (price.value === null) return `${price.reason} (n=${formatInt(price.n)} sales)`;
  if (row.low_sample_yield === true) {
    const rent = rentStat(row, meta);
    if (rent.value === null) return `${rent.reason ?? 'Not enough rental bonds'} (n=${formatInt(row.n_rent ?? 0)} bonds)`;
    return `${yieldStat(row, meta).reason ?? 'Not enough sales'} (n=${formatInt(row.n_price_12m ?? 0)} sales in 12 months, n=${formatInt(row.n_rent ?? 0)} bonds)`;
  }
  return `No data for the measures that carry weight (n=${formatInt(priceN(row))} sales)`;
}

function UnrankedList({ rows, meta, page, onPage }: { rows: Suburb[]; meta: Meta; page: number; onPage: (p: number) => void }) {
  const view = paginate(rows, page, PAGE_SIZE);
  return (
    <Card labelledBy="unranked-title">
      <h2 id="unranked-title">Listed but not ranked ({formatInt(rows.length)})</h2>
      <p className="mt-1 text-sm text-muted">
        Fewer than {meta.thresholds.min_n} sales or rental bonds, or none of the weighted measures. These are never ranked.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="table table-stack text-muted">
          <thead>
            <tr>
              <th scope="col">Suburb</th>
              <th scope="col">Type</th>
              <th scope="col">LGA</th>
              <th scope="col">Why it is not ranked</th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((row) => (
              <tr key={row.id}>
                <th scope="row">
                  <Link to={`/suburb/${row.id}`} className="tap hover:underline">
                    {suburbName(row)}
                  </Link>{' '}
                  <span className="font-normal">{row.postcode}</span>
                </th>
                <td data-label="Type">{SEGMENT_SHORT[row.segment]}</td>
                <td data-label="LGA">{row.lga}</td>
                <td data-label="Why">{unrankedReason(row, meta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager label="Unranked pages" page={view.page} pages={view.pages} onPage={onPage} />
    </Card>
  );
}

export default function Finder() {
  const { meta, byId, suburbs } = useData();
  const phone = usePhone();
  const { filters, change, reset } = useFilters();
  const shared = useFilteredView(filters);
  const { view, applied } = shared;
  const [params, setParams] = useSearchParams();
  const table = useMemo(() => parseTableState(params), [params]);
  // The selection is the current suburb (?s=), shared with every other tab.
  const [selectedId, setSelectedId] = useCurrentSuburb();
  const results = useRef<HTMLDivElement>(null);

  const setTable = useCallback(
    (patch: Partial<TableState>) => {
      setParams((current) => writeTableState({ ...parseTableState(current), ...patch }, current), { replace: true });
    },
    [setParams],
  );

  const weights = useMemo(() => activeWeights(applied), [applied]);
  const lists = useMemo(() => {
    const matches = finderLists(view, applied.budget, meta);
    const within = scoreRows(matches.within, weights, meta);
    const stretch = scoreRows(matches.stretch, weights, meta);
    const unranked = [...matches.unranked, ...within.unscored].sort(
      (a, b) => a.suburb.localeCompare(b.suburb) || a.segment.localeCompare(b.segment),
    );
    // The ladder's own counts (before scoring), so the narrator quotes what the ladder shows.
    return { within: within.ranked, stretch: stretch.ranked, unranked, fit: matches.within, reach: matches.stretch };
  }, [view, applied.budget, meta, weights]);

  const sorted = useMemo(() => sortRanked(lists.within, table.sort, table.dir, meta), [lists.within, table.sort, table.dir, meta]);
  const sortedStretch = useMemo(
    () => sortRanked(lists.stretch, table.sort, table.dir, meta),
    [lists.stretch, table.sort, table.dir, meta],
  );
  const main = paginate<ScoredRow>(sorted, table.page, PAGE_SIZE);
  const stretch = paginate<ScoredRow>(sortedStretch, table.stretchPage, PAGE_SIZE);

  // A new order starts on the first page.
  const onSort = (sort: SortKey) =>
    setTable({
      sort,
      dir: sort === table.sort ? (table.dir === 'asc' ? 'desc' : 'asc') : DEFAULT_DIR[sort],
      page: 1,
      stretchPage: 1,
    });

  const onBrush = useCallback((brush: Brush | null) => change({ brush }), [change]);
  const latest = useRef(sorted);
  latest.current = sorted;
  const select = useCallback(
    (id: string) => {
      // One URL write for both, so neither overwrites the other.
      rememberCurrent(id);
      const index = latest.current.findIndex((x) => x.row.id === id);
      setParams(
        (current) => {
          const next = withCurrent(current, id);
          return index >= 0 ? writeTableState({ ...parseTableState(next), page: Math.floor(index / PAGE_SIZE) + 1 }, next) : next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const selected = selectedId && lists.within.some((x) => x.row.id === selectedId) ? byId.get(selectedId) : undefined;
  // Master–detail from 1180 px (iPad landscape and up): a row click shows the suburb beside the list.
  const split = useMedia('(min-width: 1180px)');
  const detail = split ? (selected ?? main.items[0]?.row) : undefined;

  useTitle('Suburb finder');

  const sortControl = phone && (
    <div className="mt-3 flex gap-2">
      <label className="flex-1 text-sm">
        <span className="sr-only">Sort by</span>
        <select
          className="field"
          value={table.sort}
          onChange={(e) => {
            const sort = e.target.value as SortKey;
            setTable({ sort, dir: DEFAULT_DIR[sort], page: 1, stretchPage: 1 });
          }}
        >
          {SORT_KEYS.map((k) => (
            <option key={k} value={k}>
              Sort by {SORT_LABEL[k].toLowerCase()}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="btn" onClick={() => onSort(table.sort)}>
        <ArrowDownUp size={16} aria-hidden="true" /> {table.dir === 'asc' ? 'Low to high' : 'High to low'}
      </button>
    </div>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">
      <PageHeader
        title="Which NSW suburbs deserve a closer look?"
        subtitle={`${describeFilters(filters, meta)}. ${YIELD_NOTE}`}
        actions={
          <>
            <CopyLink label="Copy link to this search" />
            <Link to="/rent-vs-buy" className="btn">
              <Scale size={16} aria-hidden="true" /> Rent or buy?
            </Link>
          </>
        }
      />

      <Onboarding filters={filters} change={change} />
      <FilterBar filters={filters} change={change} reset={reset} shared={shared} />

      <NarratorPanel tab="finder" lead={applied.budget === null ? undefined : narrateBudget(applied.budget, lists.fit, lists.reach, suburbs, meta)} />

      <LazyMount height={340}>
        <EcdfCard budget={applied.budget} />
      </LazyMount>

      <LazyMount height={420}>
        <ScatterCard
          title="Gross yield against annual gain on resales"
          view={view}
          filters={applied}
          onBrush={onBrush}
          selectedId={selectedId}
          onSelect={select}
        />
      </LazyMount>

      <div ref={results} className={detail ? 'master-detail' : undefined}>
        <Card labelledBy="within-title">
          <h2 id="within-title" aria-live="polite">
            {applied.budget === null
              ? `${formatInt(lists.within.length)} ranked, any budget`
              : `Within budget: ${formatInt(lists.within.length)} ranked at or under ${formatPrice(applied.budget)}`}
          </h2>
          {selected && !split && (
            <p className="mt-2 text-sm">
              Selected:{' '}
              <Link to={`/suburb/${selected.id}`} className="link tap font-semibold">
                {suburbName(selected)} ({SEGMENT_SHORT[selected.segment]})
              </Link>{' '}
              <button type="button" className="link tap" onClick={() => setSelectedId(null)}>
                Clear selection
              </button>
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <ScoreKey weights={weights} />
            <PostcodeNote />
          </div>
          {sortControl}
          {main.items.length === 0 ? (
            <p className="mt-3">No ranked suburb matches. Raise the budget or relax the filters.</p>
          ) : (
            <div className="mt-2">
              <ResultsTable
                caption="Suburbs within budget"
                rows={main.items}
                meta={meta}
                weights={weights}
                sort={table.sort}
                dir={table.dir}
                onSort={onSort}
                selectedId={detail?.id ?? selectedId}
                budget={applied.budget}
                onSelect={split ? setSelectedId : undefined}
              />
            </div>
          )}
          <Pager label="Result pages" page={main.page} pages={main.pages} onPage={(page) => setTable({ page })} />
        </Card>
        {detail && (
          <div className="master-detail-pane">
            <SuburbPeek row={detail} meta={meta} />
          </div>
        )}
      </div>

      {lists.stretch.length > 0 && (
        <LazyMount height={420}>
        <Card labelledBy="stretch-title">
          <h2 id="stretch-title">Stretch: {formatInt(lists.stretch.length)} just out of reach</h2>
          <p className="mt-1 mb-2 text-sm text-muted">
            The typical price is above your budget, but about a quarter or more of the suburb's sales were still at or below it.
            Scores here rank these suburbs against each other only.
          </p>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <ScoreKey weights={weights} />
            <PostcodeNote />
          </div>
          <ResultsTable
            caption="Stretch suburbs"
            rows={stretch.items}
            meta={meta}
            weights={weights}
            sort={table.sort}
            dir={table.dir}
            onSort={onSort}
            budget={applied.budget}
          />
          <Pager label="Stretch pages" page={stretch.page} pages={stretch.pages} onPage={(stretchPage) => setTable({ stretchPage })} />
        </Card>
        </LazyMount>
      )}

      {lists.unranked.length > 0 && (
        <LazyMount height={320}>
          <UnrankedList rows={lists.unranked} meta={meta} page={table.unrankedPage} onPage={(unrankedPage) => setTable({ unrankedPage })} />
        </LazyMount>
      )}

    </div>
  );
}
