import type { JSX } from 'react';
// One suburb mark in the shared grammar: house filled, unit an open ring, rural a dashed ring;
// the current suburb is the loud peg; faint marks are shown but not ranked. The label rides on a
// data-tip attribute (no <title> node per mark): ChartCard shows it on hover or tap.
import type { Segment } from '../../types/data';
import { dotStyle } from './colours';

export function Mark({ x, y, segment, r = 3, faint = false, current = false, title }: { x: number; y: number; segment: Segment; r?: number; faint?: boolean; current?: boolean; title?: string }) {
  if (current) {
    return (
      <circle cx={x} cy={y} r={r + 2.5} fill="var(--loud)" stroke="var(--text)" strokeWidth={1.5} data-tip={title} />
    );
  }
  const s = dotStyle(segment);
  return (
    <circle cx={x} cy={y} r={r} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} strokeDasharray={s.strokeDasharray} opacity={faint ? 0.3 : 0.9} data-tip={title} />
  );
}

/** A static key: house, unit, and the extra entries a chart needs. */
export function MarkKey({ extra = [] }: { extra?: { key: string; label: string; swatch: JSX.Element }[] }) {
  const items = [
    { key: 'house', label: 'House', swatch: <circle cx={7} cy={7} r={4} {...pick('house_urban')} /> },
    { key: 'unit', label: 'Unit', swatch: <circle cx={7} cy={7} r={4} {...pick('unit')} /> },
    ...extra,
  ];
  return (
    <ul className="legend" aria-label="Key">
      {items.map((i) => (
        <li key={i.key}>
          <svg width={14} height={14} aria-hidden="true">
            {i.swatch}
          </svg>
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function pick(segment: Segment) {
  const s = dotStyle(segment);
  return { fill: s.fill, stroke: s.stroke, strokeWidth: s.strokeWidth };
}
