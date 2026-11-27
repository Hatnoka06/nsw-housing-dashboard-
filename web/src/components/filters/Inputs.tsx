import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';

/** Applies its value on Enter or blur, so typing is never clamped half way. */
export function DraftNumber({
  value,
  onCommit,
  allowNegative = false,
  ...props
}: { value: number | null; onCommit: (v: number | null) => void; allowNegative?: boolean } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
>) {
  const text = value === null ? '' : String(value);
  const [draft, setDraft] = useState(text);
  useEffect(() => setDraft(text), [text]);
  const commit = () => {
    const n = Number(draft);
    const valid = draft.trim() !== '' && Number.isFinite(n) && (allowNegative || n > 0);
    const next = valid ? n : null;
    setDraft(next === null ? '' : String(next));
    if (next !== value) onCommit(next);
  };
  return (
    <input
      {...props}
      type="number"
      inputMode="decimal"
      step="any"
      className="field"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

export function RangeFields({
  legend,
  hint,
  min,
  max,
  onChange,
  allowNegative,
  children,
}: {
  legend: string;
  /** The range of the current data. */
  hint: string;
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
  allowNegative?: boolean;
  children?: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 text-sm">
      <legend className="mb-1 font-semibold">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        <DraftNumber
          value={min}
          placeholder="Min"
          aria-label={`${legend}: minimum`}
          allowNegative={allowNegative}
          onCommit={(v) => onChange(v, max)}
        />
        <DraftNumber
          value={max}
          placeholder="Max"
          aria-label={`${legend}: maximum`}
          allowNegative={allowNegative}
          onCommit={(v) => onChange(min, v)}
        />
      </div>
      {children}
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </fieldset>
  );
}

export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="pills">
        {options.map(([key, label]) => (
          <button key={key} type="button" className="btn" aria-pressed={value === key} onClick={() => onChange(key)}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-0.5" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}
