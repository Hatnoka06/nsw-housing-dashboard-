// A photographer's contact sheet: the best-ranked suburbs that have a licensed photograph, as a
// sideways strip of frames, duotone at rest, blooming to colour on hover or focus. Each frame names
// the suburb with its real rank, typical price and n, and opens it. The label says the strip is a
// selection; the full ranking is the list below. When too few matches have a photograph, the top
// matches show with their drawn plans instead.
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useCurrentSuburb } from '../../hooks/useCurrentSuburb';
import { useData } from '../../hooks/useData';
import { SEGMENT_SHORT } from '../../lib/constants';
import { formatInt, formatPrice, titleCase } from '../../lib/format';
import { priceStat } from '../../lib/metrics';
import { photoFor, useCredits } from '../../lib/photos';
import type { ScoredRow } from '../../lib/score';
import { Photo } from '../sketch/Photo';

const DRAWING = { house_urban: 'bungalow', unit: 'units', rural_house: 'eucalypt' } as const;
const FRAMES = 10;
const ENOUGH = 4;

export function ContactSheet({ rows }: { rows: ScoredRow[] }) {
  const { meta } = useData();
  const credits = useCredits();
  const [currentId] = useCurrentSuburb();
  const { frames, photographed } = useMemo(() => {
    const ranked = [...rows].sort((a, b) => a.rank - b.rank);
    const seen = new Set<string>();
    const withPhoto: ScoredRow[] = [];
    for (const s of ranked) {
      const place = `${s.row.suburb}-${s.row.postcode}`;
      if (seen.has(place) || !photoFor(credits, s.row.suburb, s.row.postcode)) continue;
      seen.add(place);
      withPhoto.push(s);
      if (withPhoto.length === FRAMES) break;
    }
    return withPhoto.length >= ENOUGH
      ? { frames: withPhoto, photographed: true }
      : { frames: ranked.slice(0, FRAMES), photographed: false };
  }, [rows, credits]);
  if (rows.length === 0) return null;
  const label = photographed || !credits ? 'Best ranked with a photograph' : 'Top matches, by score';
  return (
    <section className="contact" aria-label={label}>
      <h2 className="contact-title">{label}</h2>
      <ol className="contact-strip">
        {credits
          ? frames.map((s) => {
              const price = priceStat(s.row, meta);
              return (
                <li key={s.row.id} className="contact-frame">
                  <Photo suburb={s.row.suburb} postcode={s.row.postcode} sizes="240px" creditOnly fallback={DRAWING[s.row.segment]} />
                  {/* One link per frame, stretched over the whole frame; the photo credit link sits above it. */}
                  <p className="contact-name">
                    <Link to={`/suburb/${s.row.id}`} className="contact-link kw" data-current={s.row.id === currentId || undefined}>
                      {titleCase(s.row.suburb)}
                      <span className="sr-only">, {SEGMENT_SHORT[s.row.segment].toLowerCase()}</span>
                    </Link>
                  </p>
                  <p className="contact-meta">
                    {price.value === null ? price.reason : formatPrice(price.value)} <span className="text-muted">n={formatInt(price.n)}</span>
                    <span className="block text-muted">
                      {SEGMENT_SHORT[s.row.segment]}, rank {formatInt(s.rank)}
                    </span>
                  </p>
                </li>
              );
            })
          : // Which suburbs have a photograph is not known yet: frames of the final size, no names to swap.
            Array.from({ length: FRAMES }, (_, i) => (
              <li key={i} className="contact-frame" aria-hidden="true">
                <div className="contact-wait" />
              </li>
            ))}
      </ol>
    </section>
  );
}
