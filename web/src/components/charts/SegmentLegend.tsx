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
        <button key={s} type="button" className="btn btn-ghost key-toggle text-sm" aria-pressed={!off.has(s)} onClick={() => onToggle(s)}>
          {/* A filled dot when shown, a hollow ring when hidden: the state never rests on colour. */}
          <svg width={12} height={12} aria-hidden="true">
            <circle cx={6} cy={6} r={4.5} fill={off.has(s) ? 'none' : SEGMENT_COLOUR[s]} stroke={SEGMENT_COLOUR[s]} strokeWidth={1.5} />
          </svg>
          <span className={off.has(s) ? 'text-muted line-through' : ''}>{SEGMENT_SHORT[s]}</span>
        </button>
      ))}
    </div>
  );
}
