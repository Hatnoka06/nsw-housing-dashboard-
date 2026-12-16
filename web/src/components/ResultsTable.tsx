import { m } from 'framer-motion';
import { stamp } from '../lib/stamp';
import { useLayoutEffect, useMemo, type KeyboardEvent, type MouseEvent } from 'react';
import { DURATION, EASE_IN_OUT } from '../lib/motion';
import { markOpened, takeOpened } from '../lib/pageTurn';
import { Link, useNavigate } from 'react-router';
import { useCompare } from '../hooks/useCompare';
import { usePhone } from '../hooks/useMedia';
import { MAX_COMPARE, POSTCODE_NOTE, SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { formatAud, formatDecimal, formatInt, formatPct, formatPrice, titleCase } from '../lib/format';
import { gainStat, priceBasisText, priceN, priceStat, priceToRentStat, priceWindow, rentStat, yieldBasisText, yieldStat } from '../lib/metrics';
import type { ScoredRow, SortDir, SortKey, Weights } from '../lib/score';
import type { Meta, Suburb } from '../types/data';
import { RowBadges } from './Flags';
import { ShortlistButton } from './ShortlistButton';
import { PriceBullet, priceScale } from './PriceBullet';
import { ScoreStack } from './ScoreStack';
import { StatValue } from './Stats';
import { InfoTip } from './Tooltip';

export const suburbName = (row: Suburb) => titleCase(row.suburb);

export function gainLabel(meta: Meta): string {
  const years = meta.sales_window.months / 12;
  return `Typical annual gain on homes resold in the last ${years} years`;
}

interface Column {
  key: SortKey;
  label: string;
  /** Shown on a tablet, where the full label would wrap to three lines; an asterisk points to the footnote. */
  short?: string;
  numeric?: boolean;
  tip?: string;
}

function columns(meta: Meta): Column[] {
  return [
    { key: 'score', label: 'Score', tip: 'Weighted percentile rank within these results, from 0 to 100.' },
    { key: 'suburb', label: 'Suburb' },
    { key: 'lga', label: 'LGA' },
    { key: 'price', label: 'Typical price', short: 'Price', numeric: true, tip: `Median sale price. ${POSTCODE_NOTE} Each value shows its sample size and whether it covers 12 or 24 months.` },
    { key: 'rent', label: 'Weekly rent', short: 'Rent', numeric: true, tip: 'Median weekly rent on new rental bonds in the postcode.' },
    { key: 'yield', label: 'Gross yield (before costs)', short: 'Yield*', numeric: true, tip: `${YIELD_NOTE} ${POSTCODE_NOTE}` },
    { key: 'ptr', label: 'Price to rent', short: 'P/R', numeric: true, tip: 'Median price divided by a year of median rent.' },
    { key: 'gain', label: 'Annual gain on resales', short: 'Gain†', numeric: true, tip: `${gainLabel(meta)}.` },
    { key: 'n', label: 'Sales (n)', short: 'n', numeric: true, tip: 'Number of sales behind the typical price.' },
  ];
}

interface Props {
  caption: string;
  rows: ScoredRow[];
  meta: Meta;
  weights: Weights;
  sort: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  selectedId?: string | null;
  /** Drawn on every price bullet. */
  budget?: number | null;
  /** Set in master–detail: a row click selects it instead of opening the suburb page. */
  onSelect?: (id: string) => void;
}

export function ResultsTable({ caption, rows, meta, weights, sort, dir, onSort, selectedId, budget = null, onSelect }: Props) {
  const navigate = useNavigate();
  const compare = useCompare();
  const phone = usePhone();
  const scale = useMemo(() => priceScale(rows.map((r) => r.row), meta, budget), [rows, meta, budget]);

  // SHARED ELEMENT (§9.3): the row's name becomes the suburb page's title. Only the row being
  // opened carries the transition name, and only for this navigation.
  const lift = (name: HTMLElement | null | undefined, id: string) => {
    if (name) name.style.viewTransitionName = 'suburb-name';
    markOpened(id);
  };
  const open = (row: Element | null, id: string) => {
    lift(row?.querySelector<HTMLElement>('[data-row-name]'), id);
    navigate(`/suburb/${id}`);
  };
  // Coming back: the same row's name takes the title again, for the length of that turn.
  useLayoutEffect(() => {
    const id = takeOpened();
    const name = id ? document.querySelector<HTMLElement>(`tr[data-id="${CSS.escape(id)}"] [data-row-name]`) : null;
    if (!name) return;
    name.style.viewTransitionName = 'suburb-name';
    const done = window.setTimeout(() => name.style.removeProperty('view-transition-name'), 600);
    return () => window.clearTimeout(done);
  }, []);

  const onRowClick = (e: MouseEvent, id: string) => {
    if ((e.target as HTMLElement).closest('a,button,input,label,[data-no-row-click]')) return;
    if (onSelect) onSelect(id);
    else open(e.currentTarget as Element, id);
  };

  // Arrows move between rows, Enter opens, Space adds to compare.
  const onRowKey = (e: KeyboardEvent<HTMLTableRowElement>, id: string) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter') {
      if (onSelect) onSelect(id);
      else open(e.currentTarget, id);
    }
    else if (e.key === ' ') {
      e.preventDefault();
      compare.toggle(id);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = e.key === 'ArrowDown' ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling;
      (next as HTMLElement | null)?.focus();
    }
  };

  return (
    <div className="results-wrap relative overflow-x-auto">
      <table className="table table-stack min-w-[64rem]">
        <caption className="sr-only">
          {caption}. Use the column buttons to sort. On a focused row, arrow keys move, Enter opens the suburb and Space adds it
          to compare.
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Compare and shortlist</span>
            </th>
            {columns(meta).map((c) => (
              <th
                key={c.key}
                scope="col"
                className={c.numeric ? 'num !whitespace-normal' : undefined}
                aria-sort={sort === c.key ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                <button type="button" className="tap font-semibold hover:underline" onClick={() => onSort(c.key)}>
                  {c.short ? (
                    <>
                      <span className="th-full">{c.label}</span>
                      <span className="th-short" aria-hidden="true">
                        {c.short}
                      </span>
                    </>
                  ) : (
                    c.label
                  )}
                  <span aria-hidden="true">{sort === c.key ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
                </button>
                {c.tip && (
                  <span className="ml-1 font-normal">
                    <InfoTip label={`About ${c.label}`} text={c.tip} />
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => {
            const { row } = item;
            const checked = compare.ids.includes(row.id);
            const basis = priceBasisText(row);
            return (
              <m.tr
                key={row.id}
                layout={phone ? false : 'position'}
                transition={{ duration: DURATION.base, ease: EASE_IN_OUT }}
                tabIndex={0}
                data-id={row.id}
                aria-current={onSelect && selectedId === row.id ? true : undefined}
                className={`row-link cursor-pointer ${selectedId === row.id ? 'row-selected' : ''}`}
                onClick={(e) => onRowClick(e, row.id)}
                onKeyDown={(e) => onRowKey(e, row.id)}
              >
                <td>
                  <div className="row-actions flex items-center gap-2 sm:flex-col">
                    <label className="flex items-center justify-center gap-2 text-xs sm:min-w-11">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!checked && compare.full}
                        title={!checked && compare.full ? `You can compare up to ${MAX_COMPARE} suburbs` : undefined}
                        aria-label={`Compare ${suburbName(row)} ${SEGMENT_SHORT[row.segment]}`}
                        onChange={(e) => {
                          if (!checked) stamp(e.currentTarget, suburbName(row), 'compare');
                          compare.toggle(row.id);
                        }}
                      />
                      <span className="sm:hidden">Compare</span>
                    </label>
                    <ShortlistButton compact id={row.id} name={suburbName(row)} />
                  </div>
                </td>
                <td>
                  <span className="sr-only">Rank {item.rank}, </span>
                  <ScoreStack item={item} weights={weights} />
                </td>
                <th scope="row" className="stack-first !text-sm">
                  <Link
                    to={`/suburb/${row.id}`}
                    data-row-name
                    onClick={(e) => lift(e.currentTarget, row.id)}
                    className="kw tap font-semibold hover:underline"
                    data-current={row.id === selectedId || undefined}
                  >
                    {suburbName(row)}
                  </Link>
                  <span className="block text-xs font-normal text-muted">
                    {SEGMENT_SHORT[row.segment]} · {row.postcode} · rank {item.rank}
                  </span>
                  <RowBadges row={row} meta={meta} partial={item.partial} />
                </th>
                <td data-label="LGA">{row.lga}</td>
                <td className="num" data-label="Typical price">
                  <div>
                    <StatValue stat={priceStat(row, meta)} format={formatPrice} suffix={priceWindow(row)} tip={basis} />
                  </div>
                  {scale && <PriceBullet row={row} meta={meta} scale={scale} budget={budget} />}
                </td>
                <td className="num" data-label="Weekly rent">
                  <div>
                    <StatValue stat={rentStat(row, meta)} format={formatAud} />
                  </div>
                </td>
                <td className="num" data-label="Gross yield (before costs)">
                  <div>
                    <StatValue stat={yieldStat(row, meta)} format={(v) => formatPct(v)} tip={yieldBasisText(row)} />
                  </div>
                </td>
                <td className="num" data-label="Price to rent">
                  <div>
                    <StatValue stat={priceToRentStat(row, meta)} format={(v) => formatDecimal(v)} />
                  </div>
                </td>
                <td className="num" data-label="Annual gain on resales">
                  <div>
                    <StatValue stat={gainStat(row, meta)} format={(v) => formatPct(v)} />
                  </div>
                </td>
                <td className="num" data-label="Sales (n)">
                  {formatInt(priceN(row))}
                </td>
              </m.tr>
            );
          })}
        </tbody>
      </table>
      <p className="th-footnote text-xs text-muted">
        * Gross yield, before costs. † Typical annual gain on resales. P/R: price to rent. n: sales behind the price.
      </p>
    </div>
  );
}
