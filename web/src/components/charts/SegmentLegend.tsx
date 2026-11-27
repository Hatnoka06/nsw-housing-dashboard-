import { SEGMENT_SHORT } from '../../lib/constants';
import type { Segment } from '../../types/data';
import { SEGMENT_COLOUR } from './colours';

/** Colour key that doubles as show and hide chips. */
export function SegmentLegend({
  segments,
  off,
  onToggle,
}: {
  segments: Segment[];
  off: ReadonlySet<Segment>;
  onToggle: (s: Segment) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show or hide dwelling types on this chart">
      {segments.map((s) => (
        <button
          key={s}
          type="button"
          className="btn !border-line !text-xs"
          style={{ background: 'var(--glass-strong)', color: 'var(--text)', opacity: off.has(s) ? 0.6 : 1 }}
          aria-pressed={!off.has(s)}
          onClick={() => onToggle(s)}
        >
          <span aria-hidden="true" className="size-3 rounded-full" style={{ background: off.has(s) ? 'transparent' : SEGMENT_COLOUR[s], border: `2px solid ${SEGMENT_COLOUR[s]}` }} />
          <span className={off.has(s) ? 'line-through' : ''}>{SEGMENT_SHORT[s]}</span>
        </button>
      ))}
    </div>
  );
}
