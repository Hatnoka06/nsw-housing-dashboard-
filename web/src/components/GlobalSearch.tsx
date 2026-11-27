import { Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { SEGMENT_SHORT } from '../lib/constants';
import { titleCase } from '../lib/format';
import { searchSuburbs } from '../lib/search';
import type { Suburb } from '../types/data';

/** Jump to any suburb. "/" or Ctrl+K focuses the box. */
export function GlobalSearch({
  suburbs,
  loading = false,
  onFocus,
  autoFocus,
  onDone,
}: {
  suburbs: Suburb[];
  /** The suburbs have not arrived yet. */
  loading?: boolean;
  /** Called when the box is first used, so the data can be fetched. */
  onFocus?: () => void;
  autoFocus?: boolean;
  onDone?: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // A box focused on opening does not always report a focus event.
  const asked = useRef(onFocus);
  asked.current = onFocus;
  useEffect(() => {
    if (autoFocus) asked.current?.();
  }, [autoFocus]);
  const id = useId();
  const matches = useMemo(() => searchSuburbs(suburbs, query), [suburbs, query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest('input,textarea,select,[contenteditable]');
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pick = (row: Suburb) => {
    navigate(`/suburb/${row.id}`);
    setQuery('');
    setOpen(false);
    input.current?.blur();
    onDone?.();
  };
  const expanded = open && query.trim().length >= 2;

  return (
    <div className="relative w-full max-w-xl">
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Search all suburbs by name or postcode"
        aria-expanded={expanded}
        aria-controls={id}
        aria-autocomplete="list"
        aria-activedescendant={expanded && matches[active] ? `${id}-${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        className="field !rounded-full !pr-12 !pl-9"
        placeholder="Search suburb or postcode"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          onFocus?.();
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && matches[active]) pick(matches[active]);
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-line px-1.5 text-xs text-muted lg:block">
        /
      </kbd>
      <ul
        id={id}
        role="listbox"
        aria-label="Matching suburbs"
        hidden={!expanded}
        className={`${autoFocus ? 'mt-2' : 'absolute top-full right-0 left-0 z-50 mt-2 shadow-xl'} max-h-80 overflow-y-auto rounded-2xl border border-line bg-solid p-1`}
      >
        {matches.map((row, i) => (
          <li
            key={row.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === active}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm ${i === active ? 'bg-accent-soft' : ''}`}
            onMouseEnter={() => setActive(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(row)}
          >
            <span className="font-semibold">{titleCase(row.suburb)}</span>
            <span className="text-muted">
              {row.postcode} · {SEGMENT_SHORT[row.segment]}
            </span>
          </li>
        ))}
        {expanded && matches.length === 0 && (
          <li className="px-3 py-2 text-sm text-muted">{loading ? 'Loading suburbs…' : 'No suburb matches.'}</li>
        )}
      </ul>
    </div>
  );
}
