// One filter bar for Finder, Insights, Map and Compare (BUILD_SPEC 5.7). On a phone it becomes a
// bottom sheet whose sticky button says how many suburbs the draft would show.
import { ChevronDown, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../hooks/useData';
import type { SharedView } from '../../hooks/useFilters';
import { useMedia, usePhone } from '../../hooks/useMedia';
import {
  applyFilters,
  chipsFor,
  DEFAULT_FILTERS,
  mostRestrictive,
  parseFilters,
  QUALITY_IDS,
  QUALITY_LABEL,
  writeFilters,
  type Filters,
  type QualityId,
} from '../../lib/filters';
import { formatInt } from '../../lib/format';
import { KEYS, parseMode, parsePresets, read, savePreset, write, type FilterMode, type Preset } from '../../lib/savedState';
import { Icon } from '../icons';
import { Odometer } from '../Odometer';
import { Sheet } from '../Sheet';
import { FilterControls } from './FilterControls';
import { Segmented } from './Inputs';

const INCLUDE: Record<QualityId, Partial<Filters>> = {
  low: { includeLow: true },
  prestige: { includePrestige: true },
  suspect: { includeSuspect: true },
  unstable: { includeUnstable: true },
  spanning: { includeSpanning: true },
};

function useMode(): [FilterMode, (m: FilterMode) => void] {
  const [mode, setMode] = useState<FilterMode>(() => parseMode(read(KEYS.mode)));
  return [
    mode,
    (next) => {
      write(KEYS.mode, next);
      setMode(next);
    },
  ];
}

/** Screen readers hear the count at most once a second while a slider moves. */
function useThrottled(text: string, ms = 1000): string {
  const [said, setSaid] = useState(text);
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, last.current + ms - Date.now());
    const timer = window.setTimeout(() => {
      last.current = Date.now();
      setSaid(text);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [text, ms]);
  return said;
}

function Presets({ filters, change }: { filters: Filters; change: (p: Partial<Filters>) => void }) {
  const [presets, setPresets] = useState<Preset[]>(() => parsePresets(read(KEYS.presets)));
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const store = (next: Preset[]) => {
    setPresets(next);
    setNote(write(KEYS.presets, next) ? '' : 'This browser would not save it; it lasts until you leave.');
  };
  return (
    <details className="w-full border-t border-line pt-1">
      <summary className="disclosure flex cursor-pointer items-center gap-2 text-sm font-semibold">Saved filters ({presets.length})</summary>
      <form
        className="flex flex-wrap gap-2 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          store(savePreset(presets, name, writeFilters(filters).toString()));
          setName('');
        }}
      >
        <input className="field !w-56" value={name} placeholder="Name this filter set" aria-label="Name for the saved filters" onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn" disabled={!name.trim()}>
          Save current
        </button>
      </form>
      {note && <p className="pb-2 text-xs text-muted">{note}</p>}
      <ul className="flex flex-wrap gap-2 pb-2">
        {presets.map((p) => (
          <li key={p.name} className="flex">
            <button type="button" className="btn rounded-r-none" onClick={() => change(parseFilters(new URLSearchParams(p.query)))}>
              {p.name}
            </button>
            <button type="button" className="btn -ml-px rounded-l-none" aria-label={`Delete saved filters ${p.name}`} onClick={() => store(presets.filter((x) => x.name !== p.name))}>
              <Icon icon={Trash2} size={16} />
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function FilterBar({
  filters,
  change,
  reset,
  shared,
}: {
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
  reset: () => void;
  shared: SharedView;
}) {
  const { meta, suburbs } = useData();
  const phone = usePhone();
  // Audit M5: the floating Filters button would cover this section's own links, so it shows only
  // once the section has scrolled away (the filters are on screen while it is in view).
  const section = useRef<HTMLElement>(null);
  const [sectionInView, setSectionInView] = useState(true);
  // While the button is pressed it must not move (park or float), or the release lands on whatever
  // took its place and the tap is lost (seen on WebKit when a tap follows a scroll). So the observer's
  // answer settles for a moment first, and waits while a press on the button is in progress.
  const pressing = useRef(false);
  useEffect(() => {
    const el = section.current;
    if (!phone || !el || typeof IntersectionObserver === 'undefined') return;
    let pending: boolean | null = null;
    let timer = 0;
    const apply = () => {
      if (pressing.current || pending === null) return;
      setSectionInView(pending);
      pending = null;
    };
    const io = new IntersectionObserver(([e]) => {
      pending = Boolean(e?.isIntersecting);
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, 120);
    });
    io.observe(el);
    const press = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('.filter-fab')) pressing.current = true;
    };
    const release = () => {
      if (!pressing.current) return;
      // After the click event has been dispatched.
      window.setTimeout(() => {
        pressing.current = false;
        apply();
      }, 0);
    };
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
    };
  }, [phone]);
  const roomy = useMedia('(min-width: 1024px)');
  const [mode, setMode] = useMode();
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<Filters | null>(null);
  const { view, amenities } = shared;
  const chips = chipsFor(filters, meta, amenities?.stations);
  // The station chip should show while the station list is still loading.
  if (filters.nearStation && !amenities) {
    chips.push({ id: 'near', label: `Near ${filters.nearStation} station`, clear: { nearStation: null } });
  }
  const worst = view.rows.length === 0 ? mostRestrictive(view) : null;
  const open = expanded ?? roomy;
  const shown = view.rows.length;
  const count = `${formatInt(shown)} of ${formatInt(view.total)} suburbs`;
  const spoken = useThrottled(count);
  // What the phone sheet would show if applied now.
  const draftCount = useMemo(
    () => (draft ? applyFilters(suburbs, draft, meta, amenities?.stations ?? undefined).rows.length : 0),
    [draft, suburbs, meta, amenities],
  );
  const modeControl = (
    <Segmented<FilterMode>
      legend="Filter mode"
      options={[
        ['simple', 'Simple'],
        ['advanced', 'Advanced'],
      ]}
      value={mode}
      onChange={setMode}
    />
  );

  return (
    <>
      <section ref={section} aria-label="Filters" className="filter-bar sheet no-print">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <p data-testid="live-count">
            <span className="figure text-2xl">
              <Odometer value={shown} format={formatInt} />
            </span>{' '}
            <span className="text-sm text-muted">of {formatInt(view.total)} suburbs</span>
          </p>
          <p className="sr-only" aria-live="polite">
            {spoken}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            {!phone && modeControl}
            {!phone && (
              <button type="button" className="btn" aria-expanded={open} onClick={() => setExpanded(!open)}>
                <Icon icon={SlidersHorizontal} size={16} /> Filters
                <Icon icon={ChevronDown} size={16} className={open ? 'rotate-180' : ''} />
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={reset}>
              <Icon icon={RotateCcw} size={16} /> Reset
            </button>
          </div>
        </div>

        {!phone && open && (
          <div className="mt-5 grid gap-4 border-t border-line pt-5">
            <FilterControls filters={filters} change={change} mode={mode} />
            <Presets filters={filters} change={change} />
          </div>
        )}

        {chips.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.id}>
                <button type="button" className="chip" aria-label={`Remove filter: ${chip.label}`} onClick={() => change(chip.clear)}>
                  {chip.label} <Icon icon={X} size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {filters.nearStation && !amenities && <p className="mt-2 text-sm text-muted">Loading the station list…</p>}

        {view.hiddenTotal > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 text-sm text-muted" data-testid="hidden-counts">
            <span>{formatInt(view.hiddenTotal)} more hidden to keep rankings reliable:</span>
            {QUALITY_IDS.filter((id) => view.hidden[id] > 0).map((id) => (
              <button key={id} type="button" className="link tap" onClick={() => change(INCLUDE[id])}>
                show {formatInt(view.hidden[id])} {QUALITY_LABEL[id]}
              </button>
            ))}
          </div>
        )}

        {view.rows.length === 0 && (
          <div role="status" className="mt-4 border-t-2 border-ink pt-3" data-testid="zero-result">
            <p className="font-semibold">No suburb matches these filters.</p>
            {worst ? (
              <>
                <p className="mt-1 text-sm">
                  The most restrictive filter is <strong>{worst.label}</strong>: without it, {formatInt(worst.gain)} would show.
                </p>
                <button type="button" className="btn btn-primary mt-3" onClick={() => change(worst.clear)}>
                  Remove that filter
                </button>
              </>
            ) : (
              <p className="mt-1 text-sm">No single filter explains it: at least two of them rule everything out together.</p>
            )}
          </div>
        )}
        {phone && (
          // A slot of fixed height, so the page never shifts when the button starts floating.
          <div className="filter-fab-slot">
            <button
              type="button"
              className={`btn btn-ink filter-fab no-print ${sectionInView ? 'is-parked' : ''}`}
              aria-haspopup="dialog"
              onClick={() => setDraft(filters)}
            >
              <Icon icon={SlidersHorizontal} size={18} /> Filters ({chips.length})
            </button>
          </div>
        )}
      </section>

      {phone && (
        <>
          <Sheet
            open={draft !== null}
            onClose={() => setDraft(null)}
            title="Filters"
            footer={
              <>
                <button type="button" className="btn" onClick={() => setDraft({ ...DEFAULT_FILTERS })}>
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-primary flex-1"
                  onClick={() => {
                    // Taps blur the active field first, so its value is already in the draft.
                    if (draft) change(draft);
                    setDraft(null);
                  }}
                >
                  Show {formatInt(draftCount)} suburbs
                </button>
              </>
            }
          >
            {draft && (
              <div className="grid gap-5">
                {modeControl}
                <FilterControls filters={draft} change={(patch) => setDraft((d) => (d ? { ...d, ...patch } : d))} mode={mode} />
                <Presets filters={draft} change={(patch) => setDraft((d) => (d ? { ...d, ...patch } : d))} />
              </div>
            )}
          </Sheet>
        </>
      )}
    </>
  );
}
