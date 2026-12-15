// Shortlist (n) and Compare (n) in the top bar: what you have picked so far and the next step,
// one tap away.
import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useCompare } from '../hooks/useCompare';
import { useShortlist } from '../hooks/useShortlist';
import { compareHref } from '../lib/compare';
import { MAX_COMPARE, SEGMENT_SHORT } from '../lib/constants';
import { titleCase } from '../lib/format';
import { MAX_SHORTLIST } from '../lib/savedState';
import type { Suburb } from '../types/data';
import { CompareIcon, Icon, ShortlistIcon } from './icons';

function Tray({
  name,
  label,
  count,
  icon,
  children,
  compactLabel = false,
  className = '',
}: {
  name: 'shortlist' | 'compare';
  label: string;
  count: number;
  icon: ReactNode;
  children: (close: () => void) => ReactNode;
  /** Hide the word on narrow screens (Compare only; Shortlist always keeps its label). */
  compactLabel?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        className="btn tray-button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}, ${count} suburbs`}
        onClick={() => setOpen(!open)}
      >
        {icon}
        <span className={compactLabel ? 'hidden md:inline' : ''}>{label}</span>
        <span className="tray-count code" data-tray={name}>
          {count}
        </span>
      </button>
      <div id={id} hidden={!open} className="tray-panel sheet" role="group" aria-label={label}>
        {open && children(() => setOpen(false))}
      </div>
    </div>
  );
}

function Rows({ rows, onRemove, extra }: { rows: Suburb[]; onRemove: (id: string) => void; extra?: (row: Suburb) => ReactNode }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-2 py-1">
          <Link to={`/suburb/${row.id}`} className="tap min-w-0 flex-1 font-semibold">
            <span className="truncate">{titleCase(row.suburb)}</span>
            <span className="code ml-2 text-muted">{SEGMENT_SHORT[row.segment]}</span>
          </Link>
          {extra?.(row)}
          <button type="button" className="btn btn-ghost" aria-label={`Remove ${titleCase(row.suburb)} ${SEGMENT_SHORT[row.segment]}`} onClick={() => onRemove(row.id)}>
            <Icon icon={X} size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Trays({ byId }: { byId: Map<string, Suburb> }) {
  const shortlist = useShortlist();
  const compare = useCompare();
  const navigate = useNavigate();
  const listed = shortlist.ids.flatMap((id) => byId.get(id) ?? []);
  const comparing = compare.ids.flatMap((id) => byId.get(id) ?? []);
  const empty = (text: string) => <p className="py-2 text-sm text-muted">{text}</p>;

  return (
    <div className="flex items-center gap-2">
      <Tray name="compare" label="Compare" count={compare.ids.length} icon={<CompareIcon size={20} active={compare.ids.length > 0} />} compactLabel>
        {(close) => (
          <>
            <p className="label text-muted">
              Compare · {compare.ids.length} of {MAX_COMPARE}
            </p>
            {comparing.length ? <Rows rows={comparing} onRemove={compare.toggle} /> : empty('Add suburbs from the Finder or a suburb page.')}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary flex-1"
                disabled={comparing.length < 2}
                onClick={() => {
                  close();
                  navigate(compareHref(compare.ids));
                }}
              >
                Compare these
              </button>
              {comparing.length > 0 && (
                <button type="button" className="btn" onClick={() => compare.replace([])}>
                  Clear
                </button>
              )}
            </div>
          </>
        )}
      </Tray>
      {/* On a phone the Shortlist tab carries the label and count instead. */}
      <Tray
        name="shortlist"
        label="Shortlist"
        count={shortlist.ids.length}
        icon={<ShortlistIcon size={20} active={shortlist.ids.length > 0} />}
        className="hidden sm:block"
      >
        {(close) => (
          <>
            <p className="label text-muted">
              Shortlist · {shortlist.ids.length} of {MAX_SHORTLIST}
            </p>
            {listed.length ? (
              <Rows
                rows={listed}
                onRemove={shortlist.toggle}
                extra={(row) => (
                  <Link to={`/rent-vs-buy?suburb=${encodeURIComponent(row.id)}`} className="btn btn-ghost text-xs" title={`Rent vs buy for ${titleCase(row.suburb)}`}>
                    Rent vs buy
                  </Link>
                )}
              />
            ) : (
              empty('Pin suburbs with the peg in the Finder, on the map or on a suburb page.')
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary flex-1"
                disabled={listed.length < 2}
                onClick={() => {
                  const ids = listed.slice(0, MAX_COMPARE).map((r) => r.id);
                  compare.replace(ids);
                  close();
                  navigate(compareHref(ids));
                }}
              >
                Compare these{listed.length > MAX_COMPARE ? ` (first ${MAX_COMPARE})` : ''}
              </button>
              <Link to="/shortlist" className="btn" onClick={close}>
                Open shortlist
              </Link>
            </div>
          </>
        )}
      </Tray>
    </div>
  );
}
