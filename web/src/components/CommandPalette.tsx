// The command palette (/ or Ctrl/⌘K): suburbs, postcodes, council areas and pages, with
// keyboard navigation and the last places opened.
import { X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { SEGMENT_SHORT } from '../lib/constants';
import { titleCase } from '../lib/format';
import { readRecent, remember, type RecentItem } from '../lib/recent';
import { searchSuburbs } from '../lib/search';
import type { Suburb } from '../types/data';
import { CommandIcon, Icon } from './icons';

export const PAGES: { path: string; label: string; detail: string; keys?: string }[] = [
  { path: '/', label: 'Finder', detail: 'Suburbs that fit a budget and goal', keys: 'g f' },
  { path: '/insights', label: 'Insights', detail: 'The market under your filters', keys: 'g i' },
  { path: '/map', label: 'Map', detail: 'Where the suburbs are', keys: 'g m' },
  { path: '/compare', label: 'Compare', detail: 'Up to four suburbs side by side' },
  { path: '/shortlist', label: 'Shortlist', detail: 'Your saved suburbs' },
  { path: '/rent-vs-buy', label: 'Rent vs buy', detail: 'Should you rent or buy here?' },
  { path: '/method', label: 'Method and data quality', detail: 'Sources, windows and limits' },
];

interface Option {
  key: string;
  group: string;
  label: string;
  detail: string;
  go: () => void;
  item: RecentItem;
}

export function CommandPalette({
  open,
  onClose,
  suburbs,
  loading,
  onNeedSuburbs,
}: {
  open: boolean;
  onClose: () => void;
  suburbs: Suburb[];
  loading: boolean;
  onNeedSuburbs?: () => void;
}) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<RecentItem[]>([]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      setQuery('');
      setActive(0);
      setRecent(readRecent());
      onNeedSuburbs?.();
      input.current?.focus();
    }
    if (!open && el.open) el.close();
  }, [open, onNeedSuburbs]);

  const lgas = useMemo(() => [...new Set(suburbs.map((s) => s.lga))].sort(), [suburbs]);

  const options = useMemo<Option[]>(() => {
    const q = query.trim().toLowerCase();
    const go = (item: RecentItem) => () => {
      setRecent(remember(item));
      onClose();
      if (item.kind === 'suburb') navigate(`/suburb/${item.id}`);
      else if (item.kind === 'lga') navigate({ pathname: '/', search: `?lga=${encodeURIComponent(item.id)}` });
      else navigate(item.id);
    };
    const make = (group: string, item: RecentItem): Option => ({
      key: `${group}-${item.kind}-${item.id}`,
      group,
      label: item.label,
      detail: item.detail ?? '',
      go: go(item),
      item,
    });
    const pages = PAGES.filter((p) => !q || p.label.toLowerCase().includes(q)).map((p) =>
      make('Pages', { kind: 'page', id: p.path, label: p.label, detail: p.detail }),
    );
    if (!q) return [...recent.map((r) => make('Recent', r)), ...pages];
    const places = searchSuburbs(suburbs, q, 8).map((row) =>
      make('Suburbs and postcodes', {
        kind: 'suburb',
        id: row.id,
        label: titleCase(row.suburb),
        detail: `${row.postcode} · ${SEGMENT_SHORT[row.segment]} · ${row.lga}`,
      }),
    );
    const councils =
      q.length < 2
        ? []
        : lgas
            .filter((l) => l.toLowerCase().includes(q))
            .slice(0, 4)
            .map((l) => make('Council areas', { kind: 'lga', id: l, label: l, detail: 'Open the Finder for this council' }));
    return [...places, ...councils, ...pages];
  }, [query, suburbs, lgas, recent, navigate, onClose]);

  const current = Math.min(active, Math.max(0, options.length - 1));
  const listId = `${id}-list`;
  let lastGroup = '';

  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label="Search suburbs, council areas and pages"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-center gap-2 border-b border-line-strong px-4">
            <CommandIcon size={20} className="shrink-0 text-muted" />
            <input
              ref={input}
              type="search"
              role="combobox"
              aria-label="Search all suburbs by name or postcode"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={options[current] ? `${id}-${current}` : undefined}
              autoComplete="off"
              spellCheck={false}
              className="min-h-14 w-full min-w-0 bg-transparent text-base outline-none"
              placeholder="Suburb, postcode, council or page"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, options.length - 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === 'Enter' && options[current]) {
                  e.preventDefault();
                  options[current].go();
                }
              }}
            />
            <button type="button" className="btn btn-ghost shrink-0" onClick={onClose} aria-label="Close search">
              <Icon icon={X} />
            </button>
          </div>
          <ul id={listId} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto py-2">
            {options.map((o, i) => {
              const header = o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              return (
                <li key={o.key} role="presentation">
                  {header && (
                    <p className="label px-4 pt-3 pb-1 text-muted" aria-hidden="true">
                      {header}
                    </p>
                  )}
                  <div
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === current}
                    className={`mx-2 flex min-h-11 cursor-pointer items-baseline justify-between gap-4 px-3 py-2 ${i === current ? 'stamp' : ''}`}
                    onMouseMove={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={o.go}
                  >
                    <span className="font-semibold">{o.label}</span>
                    <span className={`code truncate text-right ${i === current ? '' : 'text-muted'}`}>{o.detail}</span>
                  </div>
                </li>
              );
            })}
            {options.length === 0 && (
              <li className="px-4 py-3 text-sm text-muted">{loading ? 'Loading suburbs…' : `Nothing matches “${query.trim()}”.`}</li>
            )}
          </ul>
          <p className="label hidden border-t border-line px-4 py-2 text-muted sm:block" aria-hidden="true">
            ↑↓ to move · Enter to open · Esc to close · ? for shortcuts
          </p>
        </div>
      )}
    </dialog>
  );
}
