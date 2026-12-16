// COMPARE signature "SKETCHBOOK SPREAD + PAGE FLIP" (Addendum 1 §E.5). From 1180px the suburbs
// are pages of an open sketchbook side by side, each with its photo or plate. Narrower, one page
// shows at a time and swiping (or the buttons) turns it with a CSS 3D page turn whose fold shadow
// is an ink hatch; reduced motion slides instead. Every figure keeps its n.
import { useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { useData } from '../../hooks/useData';
import { useMedia } from '../../hooks/useMedia';
import { LETTERS } from '../../lib/analysis/compareView';
import { SEGMENT_SHORT } from '../../lib/constants';
import { formatAud, formatInt, formatPct, formatPrice, titleCase } from '../../lib/format';
import { gainStat, priceStat, rentStat, yieldStat, type Stat } from '../../lib/metrics';
import type { Suburb } from '../../types/data';
import { LetterMark } from '../charts/CompareDotsCard';
import { Photo } from '../sketch/Photo';

function Figure({ label, stat, format }: { label: string; stat: Stat; format: (v: number) => string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">
        {stat.value === null ? <span className="text-sm font-normal text-muted">{stat.reason}</span> : format(stat.value)}
        {stat.n !== null && <span className="ml-1 text-xs font-normal text-muted">n={formatInt(stat.n)}</span>}
      </dd>
    </div>
  );
}

function Page({ row, i }: { row: Suburb; i: number }) {
  const { meta } = useData();
  return (
    <article className="sketch-page" aria-label={`${LETTERS[i]}: ${titleCase(row.suburb)}`}>
      <Photo suburb={row.suburb} postcode={row.postcode} creditOnly sizes="(min-width: 1180px) 25vw, 100vw" />
      <header className="sketch-page-head">
        <svg width={18} height={18} aria-hidden="true">
          <LetterMark i={i} x={9} y={9} r={7} />
        </svg>
        <span className="code text-xs">{LETTERS[i]}</span>
        <h3 className="min-w-0 flex-1 truncate">
          <Link to={`/suburb/${row.id}`} className="link tap">
            {titleCase(row.suburb)}
          </Link>
        </h3>
      </header>
      <p className="text-xs text-muted">
        {SEGMENT_SHORT[row.segment]} · {row.lga} · {row.postcode}
      </p>
      <dl className="sketch-page-figures">
        <Figure label="Typical price" stat={priceStat(row, meta)} format={formatPrice} />
        <Figure label="Weekly rent" stat={rentStat(row, meta)} format={formatAud} />
        <Figure label="Gross yield, before costs" stat={yieldStat(row, meta)} format={(v) => formatPct(v, 2)} />
        <Figure label="Annual gain on resales" stat={gainStat(row, meta)} format={(v) => formatPct(v)} />
      </dl>
    </article>
  );
}

export function SuburbPages({ rows }: { rows: Suburb[] }) {
  const spread = useMedia('(min-width: 1180px)');
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<'next' | 'prev' | null>(null);
  const start = useRef<number | null>(null);
  const page = Math.min(at, rows.length - 1);

  if (spread) {
    return (
      <section className="sketch-spread" aria-label="Suburbs side by side" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((r, i) => (
          <Page key={r.id} row={r} i={i} />
        ))}
      </section>
    );
  }

  const go = (to: number) => {
    if (to < 0 || to >= rows.length || to === page) return;
    setTurn(to > page ? 'next' : 'prev');
    setAt(to);
  };
  const down = (e: PointerEvent) => {
    start.current = e.clientX;
  };
  const up = (e: PointerEvent) => {
    if (start.current === null) return;
    const dx = e.clientX - start.current;
    start.current = null;
    if (Math.abs(dx) > 48) go(dx < 0 ? page + 1 : page - 1);
  };

  return (
    <section className="sketch-flip" aria-roledescription="carousel" aria-label="Suburbs, one page at a time">
      <div className="sketch-flip-stage" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (start.current = null)}>
        <div key={rows[page]!.id} className={`sketch-flip-page ${turn ? `turn-${turn}` : ''}`} aria-live="polite">
          <Page row={rows[page]!} i={page} />
        </div>
      </div>
      <nav className="sketch-flip-nav" aria-label="Turn the page">
        <button type="button" className="btn" onClick={() => go(page - 1)} disabled={page === 0}>
          Previous
        </button>
        <ol className="sketch-flip-dots">
          {rows.map((r, i) => (
            <li key={r.id}>
              <button
                type="button"
                className="btn btn-ghost"
                aria-current={i === page ? 'true' : undefined}
                aria-label={`Show ${LETTERS[i]}, ${titleCase(r.suburb)}`}
                onClick={() => go(i)}
              >
                {LETTERS[i]}
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="btn" onClick={() => go(page + 1)} disabled={page === rows.length - 1}>
          Next
        </button>
      </nav>
    </section>
  );
}
