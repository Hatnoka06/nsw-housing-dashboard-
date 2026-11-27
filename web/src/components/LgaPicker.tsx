import { X } from 'lucide-react';
import { useState } from 'react';
import { VirtualList } from './Virtual';

export function LgaPicker({ all, selected, onChange }: { all: string[]; selected: string[]; onChange: (next: string[]) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const chosen = new Set(selected);
  const shown = all.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (name: string) => onChange(chosen.has(name) ? selected.filter((x) => x !== name) : [...selected, name]);
  const expanded = open || query !== '';
  return (
    <fieldset
      className="min-w-0 text-sm"
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <legend className="mb-1 font-semibold">Council areas (LGA)</legend>
      <input
        type="search"
        className="field"
        placeholder={selected.length ? `${selected.length} selected. Search to add` : 'Search council areas'}
        aria-label="Search council areas"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {expanded && (
        <div className="mt-2 rounded-2xl border border-line bg-solid p-2" tabIndex={-1}>
          {shown.length === 0 ? (
            <p className="text-muted">No council area matches.</p>
          ) : (
            <VirtualList count={shown.length} rowHeight={44} height={220} label="Council areas">
              {(i) => (
                <label className="flex h-11 items-center gap-2">
                  <input type="checkbox" checked={chosen.has(shown[i]!)} onChange={() => toggle(shown[i]!)} />
                  {shown[i]}
                </label>
              )}
            </VirtualList>
          )}
        </div>
      )}
      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {selected.map((name) => (
            <button key={name} type="button" className="btn !text-xs" onClick={() => toggle(name)} aria-label={`Remove ${name}`}>
              {name} <X size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}
