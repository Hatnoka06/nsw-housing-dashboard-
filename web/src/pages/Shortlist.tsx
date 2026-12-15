import { GitCompareArrows, Printer, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Card } from '../components/Card';
import { RowBadges } from '../components/Flags';
import { LineName } from '../components/LineName';
import { measureLines } from '../components/measureLines';
import { PageHeader } from '../components/PageHeader';
import { ReliabilityBadge } from '../components/Stats';
import { SuburbSearch } from '../components/SuburbSearch';
import { useCompare } from '../hooks/useCompare';
import { useData } from '../hooks/useData';
import { useShortlist } from '../hooks/useShortlist';
import { useTitle } from '../hooks/useTitle';
import { compareHref } from '../lib/compare';
import { MAX_COMPARE, NOT_ADVICE, SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { flagsFor } from '../lib/flags';
import { formatDate, formatMonth, titleCase } from '../lib/format';
import { gainStat, priceStat, yieldStat } from '../lib/metrics';
import { MAX_SHORTLIST } from '../lib/savedState';

export default function Shortlist() {
  const { meta, suburbs, byId, hasLocations } = useData();
  const shortlist = useShortlist();
  const compare = useCompare();
  const navigate = useNavigate();
  const rows = shortlist.ids.flatMap((id) => byId.get(id) ?? []);
  const missing = shortlist.ids.filter((id) => !byId.has(id));
  const lines = measureLines(meta, hasLocations);
  useTitle('Shortlist');

  const compareThem = () => {
    const ids = rows.slice(0, MAX_COMPARE).map((r) => r.id);
    compare.replace(ids);
    navigate(compareHref(ids));
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">
      <PageHeader
        title="Shortlist"
        subtitle={`${rows.length} of ${MAX_SHORTLIST} places used. Saved on this device only.`}
        actions={
          <>
            <button type="button" className="btn" onClick={compareThem} disabled={rows.length < 2}>
              <GitCompareArrows size={16} aria-hidden="true" /> Compare {rows.length > MAX_COMPARE ? `first ${MAX_COMPARE}` : ''}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()} disabled={rows.length === 0}>
              <Printer size={16} aria-hidden="true" /> Print or save as PDF
            </button>
          </>
        }
      />

      <section className="print-only text-sm" data-testid="print-summary">
        <p>
          <strong>Lotline shortlist summary (NSW Housing Dashboard).</strong> {NOT_ADVICE}. Screening tool only; medians are not forecasts.
        </p>
        <p>
          Data windows: sales {formatDate(meta.sales_window.start)} to {formatDate(meta.sales_window.end)}; rental bonds{' '}
          {formatMonth(meta.rent_window.start)} to {formatMonth(meta.rent_window.end)}. Data file generated {formatDate(meta.generated_at)}.{' '}
          {YIELD_NOTE}
        </p>
      </section>

      {rows.length < MAX_SHORTLIST && (
        <div className="no-print">
          <Card lift={false} label="Add to the shortlist">
            <SuburbSearch label="Add a suburb" suburbs={suburbs} exclude={shortlist.ids} onPick={shortlist.toggle} />
          </Card>
        </div>
      )}
      {missing.length > 0 && <p className="text-sm">Saved but not in the current data: {missing.join(', ')}.</p>}

      {rows.length === 0 ? (
        <Card lift={false} label="Empty shortlist">
          <p>
            Your shortlist is empty. Use the star in the{' '}
            <Link to="/" className="link tap">
              Finder
            </Link>
            , on the{' '}
            <Link to="/map" className="link tap">
              map
            </Link>{' '}
            or on a suburb page to add up to {MAX_SHORTLIST} suburbs.
          </p>
        </Card>
      ) : (
        <Card lift={false} labelledBy="shortlist-table">
          <h2 id="shortlist-table">Side by side</h2>
          <p className="no-print mb-2 text-xs text-muted sm:hidden">Swipe sideways to see every suburb.</p>
          <div className="swipe mt-2">
            <table className="table table-fixed" style={{ width: `max(100%, ${9 + rows.length * 9}rem)` }}>
              <caption className="sr-only">Shortlisted suburbs with reliability and flags</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-36">
                    Measure
                  </th>
                  {rows.map((r) => (
                    <th key={r.id} scope="col" className="!align-top">
                      <Link to={`/suburb/${r.id}`} className="link tap text-sm">
                        {titleCase(r.suburb)}
                      </Link>
                      <span className="block">{SEGMENT_SHORT[r.segment]}</span>
                      <div className="no-print">
                        <RowBadges row={r} meta={meta} />
                        <button type="button" className="btn mt-2 !text-xs" onClick={() => shortlist.toggle(r.id)} aria-label={`Remove ${titleCase(r.suburb)} ${SEGMENT_SHORT[r.segment]} from shortlist`}>
                          <Trash2 size={14} aria-hidden="true" /> Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Reliability flags</th>
                  {rows.map((r) => (
                    <td key={r.id} data-testid="shortlist-flags">
                      {flagsFor(r).length === 0 ? (
                        'No flags'
                      ) : (
                        <ul className="flex flex-wrap gap-1">
                          {flagsFor(r).map((f) => (
                            <li key={f} className="badge badge-warn !whitespace-normal">
                              {f}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  ))}
                </tr>
                {(
                  [
                    ['Price reliability', priceStat],
                    ['Yield reliability', yieldStat],
                    ['Gain reliability', gainStat],
                  ] as const
                ).map(([label, read]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {rows.map((r) => {
                      const stat = read(r, meta);
                      return (
                        <td key={r.id}>
                          <ReliabilityBadge n={stat.value === null ? null : stat.n} minN={meta.thresholds.min_n} />
                          {stat.n !== null && <span className="ml-1 text-xs text-muted">n={stat.n}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {lines.map((line) => (
                  <tr key={line.label}>
                    <th scope="row">
                      <LineName line={line} />
                    </th>
                    {rows.map((r) => (
                      <td key={r.id}>{line.cell(r)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
