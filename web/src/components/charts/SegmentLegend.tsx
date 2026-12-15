import { SEGMENT_SHORT } from '../../lib/constants';
import type { Segment } from '../../types/data';
import { SegmentSwatch } from './kit';

/** Colour key that doubles as show and hide chips. */
export function SegmentLegend({
  segments,
  off,
  onToggle,
  kind = 'dot',
}: {
  kind?: 'dot' | 'bar';
  segments: Segment[];
  off: ReadonlySet<Segment>;
  onToggle: (s: Segment) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show or hide dwelling types on this chart">
      {segments.map((s) => (
        <button key={s} type="button" className="btn btn-ghost key-toggle text-sm" aria-pressed={!off.has(s)} onClick={() => onToggle(s)}>
          {/* The segment's own mark; struck-through words show it is hidden. */}
          <span style={{ opacity: off.has(s) ? 0.4 : 1 }}>
            <SegmentSwatch segment={s} kind={kind} />
          </span>
          <span className={off.has(s) ? 'text-muted line-through' : ''}>{SEGMENT_SHORT[s]}</span>
        </button>
      ))}
    </div>
  );
}
