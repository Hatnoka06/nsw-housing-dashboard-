// The top-bar chip for the current suburb: a small title block with its survey peg (the one place
// the loud colour marks "you are here" in the chrome).
import { Link } from 'react-router';
import { useCurrentSuburb } from '../hooks/useCurrentSuburb';
import { SEGMENT_SHORT } from '../lib/constants';
import { titleCase } from '../lib/format';
import type { Suburb } from '../types/data';

export function CurrentChip({ byId }: { byId: Map<string, Suburb> }) {
  const [id, setCurrent] = useCurrentSuburb();
  const row = id ? byId.get(id) : undefined;
  if (!row) return null;
  return (
    <div className="current-chip" data-current>
      <Link to={`/suburb/${row.id}`} className="current-chip-name" title={`Current suburb: ${titleCase(row.suburb)}`} aria-label={`Current suburb: ${titleCase(row.suburb)}, ${SEGMENT_SHORT[row.segment]}. Open its page`}>
        <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true" className="current-peg">
          <path d="M5 13V6" stroke="var(--text)" strokeWidth="1.4" />
          <circle cx="5" cy="4.5" r="3.6" fill="var(--loud)" stroke="var(--text)" strokeWidth="1" />
        </svg>
        <span className="current-chip-title">{titleCase(row.suburb)}</span>
        <span className="code current-chip-meta">
          {row.postcode} · {SEGMENT_SHORT[row.segment]}
        </span>
      </Link>
      <button type="button" className="current-chip-clear" aria-label="Clear current suburb" onClick={() => setCurrent(null)}>
        ×
      </button>
    </div>
  );
}
