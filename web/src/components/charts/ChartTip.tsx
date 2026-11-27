// Hover card beside the pointer with a mouse; a card at the bottom of the screen on touch.
import { X } from 'lucide-react';
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react';

export interface Tip {
  x: number;
  y: number;
  content: ReactNode;
}

export function useChartTip(coarse: boolean) {
  const [tip, setTip] = useState<Tip | null>(null);
  const show = useCallback((e: MouseEvent<Element>, content: ReactNode) => {
    const host = (e.currentTarget as Element).closest('[data-tip-host]') ?? (e.currentTarget as Element);
    const box = host.getBoundingClientRect();
    setTip({ x: e.clientX - box.left, y: e.clientY - box.top, content });
  }, []);
  const hide = useCallback(() => setTip(null), []);
  useEffect(() => {
    if (!tip) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setTip(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tip]);

  /** Handlers for a mark: hover on desktop, tap on touch (tap runs `act` only with a mouse). */
  const mark = (content: () => ReactNode, act?: () => void) => ({
    onMouseMove: coarse ? undefined : (e: MouseEvent<Element>) => show(e, content()),
    onMouseLeave: coarse ? undefined : hide,
    onClick: (e: MouseEvent<Element>) => {
      e.preventDefault();
      if (coarse || !act) show(e, content());
      else act();
    },
  });

  return { tip, show, hide, mark };
}

export function ChartTip({ tip, coarse, onClose, width }: { tip: Tip | null; coarse: boolean; onClose: () => void; width: number }) {
  if (!tip) return null;
  if (coarse) {
    return (
      <div
        role="dialog"
        aria-label="Details"
        data-testid="tap-card"
        className="fixed inset-x-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 max-h-[55dvh] overflow-y-auto rounded-3xl border border-control bg-solid p-4 shadow-2xl sm:right-4 sm:left-auto sm:w-96"
      >
        <button type="button" className="btn float-right !px-2" aria-label="Close details" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
        {tip.content}
      </div>
    );
  }
  const flip = tip.x > width / 2;
  return (
    <div
      className="pointer-events-none absolute z-40 w-72 rounded-2xl border border-control bg-solid p-3 shadow-xl"
      style={{ left: flip ? undefined : tip.x + 14, right: flip ? width - tip.x + 14 : undefined, top: Math.max(0, tip.y - 40) }}
    >
      {tip.content}
    </div>
  );
}
