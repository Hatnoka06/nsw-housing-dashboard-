// PEEL THE CORNER (Addendum 2 §5): a data plate's corner is folded. Tap it, press Enter, or drag it
// down-left, and it lifts to show the method note underneath on vellum: source, basis, window, n and
// formula. The same content as "How to read this"; this is another way in. A one-time hint on the
// first plate a visitor meets makes it discoverable.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const HINT_KEY = "peel-seen";
let hintClaimed = false;

export interface PeelNote {
  source: string;
  basis?: string;
  window?: string;
  n?: string;
  formula?: string;
}

export function Peel({
  label,
  note,
  extra,
}: {
  label: string;
  note: PeelNote;
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  const id = useId();
  const start = useRef<{ x: number; y: number } | null>(null);
  const corner = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // One plate per visit shows the hint, and only until the visitor has peeled once.
    let seen = true;
    try {
      seen = localStorage.getItem(HINT_KEY) === "1";
    } catch {
      // Storage blocked: no hint.
    }
    if (!seen && !hintClaimed) {
      hintClaimed = true;
      setHint(true);
    }
  }, []);

  const toggle = (next = !open) => {
    setOpen(next);
    // The note unmounts on close, so focus goes back to the corner that opened it.
    if (!next) corner.current?.focus();
    if (next) {
      setHint(false);
      try {
        localStorage.setItem(HINT_KEY, "1");
      } catch {
        // Storage blocked.
      }
    }
  };

  const rows: [string, string | undefined][] = [
    ["Source", note.source],
    ["Basis", note.basis],
    ["Window", note.window],
    ["Sample", note.n],
    ["Formula", note.formula],
  ];

  return (
    <>
      <button
        ref={corner}
        type="button"
        className={`peel-corner no-print ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Method note for ${label}`}
        onClick={() => toggle()}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = start.current;
          start.current = null;
          // A drag down and to the left peels it, as a finger would.
          if (s && s.x - e.clientX > 16 && e.clientY - s.y > 16 && !open) {
            e.preventDefault();
            toggle(true);
          }
        }}
      >
        <span className="peel-fold" aria-hidden="true" />
      </button>
      {hint && !open && (
        <span className="peel-hint no-print" aria-hidden="true">
          Peel for the method
        </span>
      )}
      {/* Rendered only while open, so closed notes add no duplicate text to the page. */}
      {open && (
        <div
          id={id}
          className="peel-note vellum"
          onKeyDown={(e) => e.key === "Escape" && toggle(false)}
        >
          <p className="mono-label">Method note</p>
          <dl className="peel-dl">
            {rows
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
          {extra}
          <button
            type="button"
            className="btn btn-ghost mt-2 text-sm"
            onClick={() => toggle(false)}
          >
            Fold it back
          </button>
        </div>
      )}
    </>
  );
}
