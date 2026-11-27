import { useId, useMemo, useState } from 'react';
import { SEGMENT_SHORT } from '../lib/constants';
import { titleCase } from '../lib/format';
import type { Suburb } from '../types/data';

const LIMIT = 8;

/** Type part of a suburb name or postcode, then pick a result. */
export function SuburbSearch({
  suburbs,
  exclude,
  onPick,
  label,
}: {
  suburbs: Suburb[];
  exclude: string[];
  onPick: (id: string) => void;
  label: string;
}) {
  const [query, setQuery] = useState('');
  const id = useId();
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const skip = new Set(exclude);
    const hit = suburbs.filter((r) => !skip.has(r.id) && (r.suburb.toLowerCase().includes(q) || r.postcode.startsWith(q)));
    const starts = (r: Suburb) => (r.suburb.toLowerCase().startsWith(q) ? 0 : 1);
    return hit.sort((a, b) => starts(a) - starts(b) || a.suburb.localeCompare(b.suburb) || a.segment.localeCompare(b.segment)).slice(0, LIMIT);
  }, [query, suburbs, exclude]);

  return (
    <div className="max-w-md">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="search"
        className="field"
        placeholder="Suburb name or postcode"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p className="sr-only" aria-live="polite">
        {query.trim().length >= 2 ? `${matches.length} suggestions shown` : ''}
      </p>
      {matches.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {matches.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onPick(r.id);
                  setQuery('');
                }}
              >
                {titleCase(r.suburb)} {r.postcode} · {SEGMENT_SHORT[r.segment]}
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && matches.length === 0 && <p className="mt-2 text-sm text-muted">No suburb matches.</p>}
    </div>
  );
}
