// Hover card beside the pointer with a mouse; a card at the bottom of the screen on touch.
import { X } from 'lucide-react';
import { Icon } from '../icons';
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
        className="readout readout-tap"
      >
        <button type="button" className="btn btn-ghost float-right" aria-label="Close details" onClick={onClose}>
          <Icon icon={X} size={18} />
        </button>
        {tip.content}
      </div>
    );
  }
  const flip = tip.x > width / 2;
  return (
    <div
      className="readout readout-hover"
      style={{ left: flip ? undefined : tip.x + 14, right: flip ? width - tip.x + 14 : undefined, top: Math.max(0, tip.y - 40) }}
    >
      {tip.content}
    </div>
  );
}
