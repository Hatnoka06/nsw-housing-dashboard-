// A photographer's contact sheet of the top matches (design escalation §5): a horizontal strip of
// mounted frames, duotone at rest, blooming to colour on hover or focus. Each frame names the
// suburb with its typical price and n, and opens it. Without a licensed photo the drawn plan shows.
import { Link } from 'react-router';
import { useCurrentSuburb } from '../../hooks/useCurrentSuburb';
import { useData } from '../../hooks/useData';
import { SEGMENT_SHORT } from '../../lib/constants';
import { formatInt, formatPrice, titleCase } from '../../lib/format';
import { priceStat } from '../../lib/metrics';
import type { ScoredRow } from '../../lib/score';
import { Photo } from '../sketch/Photo';

const DRAWING = { house_urban: 'bungalow', unit: 'units', rural_house: 'eucalypt' } as const;

export function ContactSheet({ rows, label = 'Top matches' }: { rows: ScoredRow[]; label?: string }) {
  const { meta } = useData();
  const [currentId] = useCurrentSuburb();
  if (rows.length === 0) return null;
  return (
    <section className="contact" aria-label={label}>
      <div className="contact-head">
        <p className="mono-label">{label}, by score</p>
        <p className="mono-label">
          {formatInt(rows.length)} frames · scroll sideways
        </p>
      </div>
      <ol className="contact-strip">
        {rows.map((s, i) => {
          const price = priceStat(s.row, meta);
          return (
            <li key={s.row.id} className="contact-frame">
              <span className="contact-no code" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <Photo suburb={s.row.suburb} postcode={s.row.postcode} sizes="240px" className="photo-bloomable" fallback={DRAWING[s.row.segment]} />
              {/* One link per frame, stretched over the whole frame; the photo credit link sits above it. */}
              <p className="contact-name">
                <Link to={`/suburb/${s.row.id}`} className="contact-link kw" data-current={s.row.id === currentId || undefined}>
                  <span className="sr-only">{i + 1}. </span>
                  {titleCase(s.row.suburb)}
                  <span className="sr-only">, {SEGMENT_SHORT[s.row.segment].toLowerCase()}</span>
                </Link>
              </p>
              <p className="code text-muted">
                {SEGMENT_SHORT[s.row.segment]} · {price.value === null ? price.reason : formatPrice(price.value)} n={formatInt(price.n)}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
