// The budget ladder: a live histogram of typical prices for the current filters (budget aside)
// on the same log scale as the budget slider beneath it. Bars left of the budget are solid,
// the rest faint; "Within budget" and "Stretch" counts label the two zones.
import { useId, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useWidth } from '../../hooks/useSize';
import { applyFilters, BUDGET_MAX, BUDGET_MIN, type Filters } from '../../lib/filters';
import { formatInt } from '../../lib/format';
import { isRankableRow, priceStat } from '../../lib/metrics';
import { finderLists } from '../../lib/score';
import { SEGMENTS, type Segment } from '../../types/data';
import { barStyle } from '../charts/colours';
import { Hatch } from '../charts/kit';
import { Pour } from './Pour';

const BINS = 40;
const H = 56;
/** Half a range thumb: the slider's track starts and ends this far in. */
const INSET = 9;

const t = (price: number) => Math.min(1, Math.max(0, Math.log(price / BUDGET_MIN) / Math.log(BUDGET_MAX / BUDGET_MIN)));

export function BudgetLadder({ filters }: { filters: Filters }) {
  const { suburbs, meta } = useData();
  const [box, width] = useWidth();
  const hatch = `hatch${useId().replace(/:/g, '')}`;
  const data = useMemo(() => {
    const open = applyFilters(suburbs, { ...filters, budget: null }, meta);
    const counts = SEGMENTS.map(() => new Array<number>(BINS).fill(0));
    for (const row of open.rows) {
      const price = priceStat(row, meta).value;
      // A row with no reliable price has no place on a price axis.
      if (price === null || !isRankableRow(row, meta)) continue;
      const bin = Math.min(BINS - 1, Math.floor(t(price) * BINS));
      counts[SEGMENTS.indexOf(row.segment)]![bin]!++;
    }
    let total = 0;
    for (const c of counts) for (const v of c) total += v;
    let within = 0;
    let stretch = 0;
    if (filters.budget !== null) {
      const lists = finderLists(applyFilters(suburbs, filters, meta), filters.budget, meta);
      within = lists.within.length;
      stretch = lists.stretch.length;
    }
    return { counts, within, stretch, total };
  }, [suburbs, meta, filters]);

  const present = SEGMENTS.filter((_, i) => data.counts[i]!.some((c) => c > 0));
  const max = Math.max(1, ...data.counts.flat());
  const track = Math.max(0, width - 2 * INSET);
  const binW = track / BINS;
  const budgetX = filters.budget === null ? null : INSET + t(filters.budget) * track;
  const barW = Math.max(1, binW / Math.max(1, present.length) - 0.5);

  return (
    <div ref={box} className="budget-ladder">
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label={ladderLabel(filters.budget, data.within, data.stretch)}>
          <Hatch id={hatch} />
          {present.map((segment: Segment, k) => {
            const counts = data.counts[SEGMENTS.indexOf(segment)]!;
            return counts.map((c, i) => {
              if (!c) return null;
              const x = INSET + i * binW + k * (barW + 0.5);
              const h = Math.max(1, (c / max) * (H - 6));
              const inside = budgetX === null || x + barW <= budgetX;
              const st = barStyle(segment, hatch);
              return (
                <rect
                  key={`${segment}-${i}`}
                  x={x + 0.5}
                  y={H - h + 0.5}
                  width={Math.max(0.5, barW - 1)}
                  height={Math.max(0.5, h - 1)}
                  fill={st.fill}
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeDasharray={st.strokeDasharray}
                  opacity={inside ? 1 : 0.3}
                />
              );
            });
          })}
          <line x1={INSET} x2={width - INSET} y1={H - 0.5} y2={H - 0.5} stroke="var(--text)" />
          {budgetX !== null && (
            <line aria-hidden="true" x1={budgetX} x2={budgetX} y1={0} y2={H} stroke="var(--loud-text)" strokeWidth={2} />
          )}
        </svg>
      )}
      {filters.budget !== null && <Pour within={data.within} stretch={data.stretch} total={Math.max(data.total, data.within + data.stretch)} />}
    </div>
  );
}

function ladderLabel(budget: number | null, within: number, stretch: number): string {
  const base = 'Histogram of typical prices for the current filters, houses and units as separate bars, on the slider scale.';
  if (budget === null) return base;
  return `${base} ${formatInt(within)} suburbs within budget; ${formatInt(stretch)} more within stretch, where at least a quarter of sales were at or under the budget.`;
}
