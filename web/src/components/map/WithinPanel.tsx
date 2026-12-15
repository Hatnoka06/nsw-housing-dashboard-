// "Within 10 km": after the pond ripple, the chosen suburb's neighbours of the same type, with
// price and yield against it. Same rules as everywhere: figures below the minimum sample are not
// shown, missing is never 0.
import { useMemo } from 'react';
import { Link } from 'react-router';
import { neighbourView, NEIGHBOUR_KM } from '../../lib/analysis/neighbours';
import { formatInt, formatPct, formatPrice, titleCase } from '../../lib/format';
import type { Meta, Suburb } from '../../types/data';

const SHOW = 8;

export function WithinPanel({ row, all, meta }: { row: Suburb; all: readonly Suburb[]; meta: Meta }) {
  const view = useMemo(() => neighbourView(row, all, meta), [row, all, meta]);
  const price = view.metrics.find((m) => m.metric === 'price');
  const yld = view.metrics.find((m) => m.metric === 'yield');
  const name = titleCase(row.suburb);
  if (view.reason) {
    return (
      <aside className="vellum within-panel" aria-label={`Within ${NEIGHBOUR_KM} km`}>
        <p className="text-sm">{view.reason}</p>
      </aside>
    );
  }
  const byId = new Map(view.neighbours.map((n) => [n.row.id, n]));
  const listed = view.neighbours.slice(0, SHOW);
  const pv = new Map(price?.values.map((v) => [v.id, v.value]));
  const yv = new Map(yld?.values.map((v) => [v.id, v.value]));
  const diff = (v: number | undefined, own: number | null | undefined) =>
    v === undefined || own === null || own === undefined ? null : v / own - 1;
  return (
    <aside className="vellum within-panel" aria-labelledby="within-title" data-testid="within-panel">
      <h3 id="within-title" className="sheet-mark">
        Within {NEIGHBOUR_KM} km of {name}
      </h3>
      <p className="text-sm text-muted">
        {formatInt(view.neighbours.length)} other {row.segment === 'unit' ? 'unit' : 'house'} suburbs. Price and gross yield (before costs)
        against {name}; a dash means too few sales or bonds to show.
      </p>
      {listed.length > 0 && (
        <table className="table within-table mt-2">
          <thead>
            <tr>
              <th scope="col">Suburb</th>
              <th scope="col" className="num">km</th>
              <th scope="col" className="num">Price</th>
              <th scope="col" className="num">Yield*</th>
            </tr>
          </thead>
          <tbody>
            {listed.map((n) => {
              const p = pv.get(n.row.id);
              const y = yv.get(n.row.id);
              const dp = diff(p, price?.own);
              return (
                <tr key={n.row.id}>
                  <td>
                    <Link to={`/suburb/${n.row.id}`} className="link">
                      {titleCase(n.row.suburb)}
                    </Link>
                  </td>
                  <td className="num">{byId.get(n.row.id)!.km.toFixed(1)}</td>
                  <td className="num">
                    {p === undefined ? '–' : formatPrice(p)}
                    {dp !== null && <span className="text-muted"> ({dp >= 0 ? '+' : '−'}{formatPct(Math.abs(dp), 0)})</span>}
                  </td>
                  <td className="num">{y === undefined ? '–' : formatPct(y)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="mt-1 text-xs text-muted">* Gross yield, before costs. Nearest first{view.neighbours.length > SHOW ? `; ${SHOW} of ${formatInt(view.neighbours.length)} shown` : ''}.</p>
    </aside>
  );
}
