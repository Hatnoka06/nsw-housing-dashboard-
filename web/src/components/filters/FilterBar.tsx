import { Bookmark, ChevronDown, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useData } from '../../hooks/useData';
import type { SharedView } from '../../hooks/useFilters';
import { useMedia, usePhone } from '../../hooks/useMedia';
import {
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
import { Card } from '../Card';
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

function Presets({ filters, change }: { filters: Filters; change: (p: Partial<Filters>) => void }) {
  const [presets, setPresets] = useState<Preset[]>(() => parsePresets(read(KEYS.presets)));
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const store = (next: Preset[]) => {
    setPresets(next);
    setNote(write(KEYS.presets, next) ? '' : 'This browser would not save it; it lasts until you leave.');
  };
  return (
    <details className="w-full rounded-2xl border border-line px-3 py-1">
      <summary className="disclosure flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <Bookmark size={15} aria-hidden="true" /> Saved filters ({presets.length})
      </summary>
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
          <li key={p.name} className="flex gap-1">
            <button type="button" className="btn" onClick={() => change(parseFilters(new URLSearchParams(p.query)))}>
              {p.name}
            </button>
            <button type="button" className="btn !px-2" aria-label={`Delete saved filters ${p.name}`} onClick={() => store(presets.filter((x) => x.name !== p.name))}>
              <Trash2 size={15} aria-hidden="true" />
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
  const { meta } = useData();
  const phone = usePhone();
  const desktop = useMedia('(min-width: 1024px)');
  const [mode, setMode] = useMode();
  const [expanded, setExpanded] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<Filters | null>(null);
  const { view, applied, amenities } = shared;
  const chips = chipsFor(filters, meta, amenities?.stations);
  // The station chip should show while the station list is still loading.
  if (filters.nearStation && !amenities) {
    chips.push({ id: 'near', label: `Near ${filters.nearStation} station`, clear: { nearStation: null } });
  }
  const worst = view.rows.length === 0 ? mostRestrictive(view) : null;
  // Open by default where there is room for it.
  const open = expanded ?? desktop;
  const count = `${formatInt(view.rows.length)} of ${formatInt(view.total)} suburbs`;
  const modePills = (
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
      <Card lift={false} label="Filters" className="no-print relative z-20">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="text-lg font-bold" aria-live="polite" data-testid="live-count">
            {count}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            {!phone && modePills}
            {!phone && (
              <button type="button" className="btn" aria-expanded={open} onClick={() => setExpanded(!open)}>
                <SlidersHorizontal size={16} aria-hidden="true" /> Filters
                <ChevronDown size={16} aria-hidden="true" className={open ? 'rotate-180' : ''} />
              </button>
            )}
            <button type="button" className="btn" onClick={reset}>
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
          </div>
        </div>

        {!phone && open && (
          <div className="mt-4 grid gap-4">
            <FilterControls filters={filters} change={change} mode={mode} />
            <Presets filters={filters} change={change} />
          </div>
        )}

        {chips.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.id}>
                <button type="button" className="btn !text-xs" aria-label={`Remove filter: ${chip.label}`} onClick={() => change(chip.clear)}>
                  {chip.label} <X size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {filters.nearStation && !amenities && <p className="mt-2 text-sm text-muted">Loading the station list…</p>}

        {view.hiddenTotal > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted" data-testid="hidden-counts">
            <span>{formatInt(view.hiddenTotal)} more hidden to keep rankings reliable:</span>
            {QUALITY_IDS.filter((id) => view.hidden[id] > 0).map((id) => (
              <button key={id} type="button" className="link tap" onClick={() => change(INCLUDE[id])}>
                show {formatInt(view.hidden[id])} {QUALITY_LABEL[id]}
              </button>
            ))}
          </div>
        )}

        {view.rows.length === 0 && (
          <div role="status" className="mt-3 rounded-2xl border border-line bg-solid p-4" data-testid="zero-result">
            <p className="font-bold">No suburb matches these filters.</p>
            {worst ? (
              <>
                <p className="mt-1 text-sm">
                  The most restrictive filter is <strong>{worst.label}</strong>: without it, {formatInt(worst.gain)} would show.
                </p>
                <button type="button" className="btn btn-primary mt-2" onClick={() => change(worst.clear)}>
                  Remove that filter
                </button>
              </>
            ) : (
              <p className="mt-1 text-sm">No single filter explains it: at least two of them rule everything out together.</p>
            )}
          </div>
        )}
      </Card>

      {phone && (
        <>
          <button
            type="button"
            className="btn btn-primary no-print fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 shadow-xl"
            aria-haspopup="dialog"
            onClick={() => setDraft(filters)}
          >
            <SlidersHorizontal size={17} aria-hidden="true" /> Filters ({chips.length})
          </button>
          <Sheet
            open={draft !== null}
            onClose={() => setDraft(null)}
            title="Filters"
            footer={
              <>
                <button type="button" className="btn flex-1" onClick={() => setDraft({ ...DEFAULT_FILTERS })}>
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
                  Apply
                </button>
              </>
            }
          >
            {draft && (
              <div className="grid gap-4">
                {modePills}
                <FilterControls filters={draft} change={(patch) => setDraft((d) => (d ? { ...d, ...patch } : d))} mode={mode} />
                <Presets filters={draft} change={(patch) => setDraft((d) => (d ? { ...d, ...patch } : d))} />
                <p className="text-sm text-muted">
                  Showing {formatInt(view.rows.length)} suburbs now (applied filters: {chipsFor(applied, meta, amenities?.stations).length}).
                </p>
              </div>
            )}
          </Sheet>
        </>
      )}
    </>
  );
}
