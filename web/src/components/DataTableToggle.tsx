import { useId, useState, type ReactNode } from 'react';

/** The text alternative every chart carries: the same numbers as a table. */
export function DataTableToggle({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-3">
      <button type="button" className="btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? 'Hide data table' : 'Show data table'}
      </button>
      <div
        id={id}
        hidden={!open}
        className="mt-3 max-h-96 overflow-auto"
        role="region"
        aria-label={label}
        tabIndex={open ? 0 : -1}
      >
        {open && children}
      </div>
    </div>
  );
}
