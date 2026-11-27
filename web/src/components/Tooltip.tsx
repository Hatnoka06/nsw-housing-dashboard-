import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

const WIDTH = 260;

/**
 * Explanation that opens on hover, focus or tap and closes with Escape. The bubble is
 * position: fixed so scrolling tables cannot clip it. The text is always in the DOM
 * for screen readers.
 */
export function Tooltip({ text, children, label, hit = 'tip-inline' }: { text: string; children: ReactNode; label?: string; hit?: string }) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const open = () => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const above = box.bottom + 140 > window.innerHeight;
    setAt({
      left: Math.max(8, Math.min(box.left, window.innerWidth - WIDTH - 8)),
      top: above ? box.top - 6 : box.bottom + 6,
      above,
    });
  };
  const close = () => setAt(null);

  useEffect(() => {
    if (!at) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
    };
  }, [at]);

  return (
    <>
      <button
        ref={ref}
        type="button"
        data-no-row-click
        aria-label={label}
        aria-describedby={id}
        className={`${hit} cursor-help rounded text-left underline decoration-dotted underline-offset-2`}
        onMouseEnter={open}
        onMouseLeave={close}
        onFocus={open}
        onBlur={close}
        onClick={open}
      >
        {children}
      </button>
      <span
        id={id}
        role="tooltip"
        className={
          at
            ? 'fixed z-50 rounded-xl border border-control bg-solid p-3 text-left text-xs leading-relaxed font-normal whitespace-normal text-ink shadow-lg'
            : 'sr-only'
        }
        style={at ? { left: at.left, top: at.top, width: WIDTH, transform: at.above ? 'translateY(-100%)' : undefined } : undefined}
      >
        {text}
      </span>
    </>
  );
}

export function InfoTip({ text, label }: { text: string; label: string }) {
  return (
    <Tooltip text={text} label={label} hit="inline-flex min-h-6 min-w-6 items-center justify-center align-middle max-lg:min-h-11 max-lg:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
      <span aria-hidden="true" className="inline-grid size-4 place-items-center rounded-full border border-control text-[0.65rem]">
        i
      </span>
    </Tooltip>
  );
}
