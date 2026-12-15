// Identity without hue (Addendum 3): house and unit share the harbour data ink and differ by
// shape and texture. House = filled dot / solid bar; unit = open ring / 45° hatched bar;
// rural = dashed outline on a faint fill (price only). Every chart that uses these also
// shows a key, so identity never rests on a mark alone.
import type { Segment } from '../../types/data';

export const INK = 'var(--ink-data)';

/** Kept for code that still asks for "the colour of a segment": it is the same ink for all. */
export const SEGMENT_COLOUR: Record<Segment, string> = {
  house_urban: 'var(--ink-data)',
  unit: 'var(--ink-data)',
  rural_house: 'var(--ink-data-soft)',
};

export interface MarkStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
}

/** A dot: house filled, unit an open 1.5px ring, rural a dashed ring. */
export function dotStyle(segment: Segment): MarkStyle {
  if (segment === 'unit') return { fill: 'var(--sheet)', stroke: INK, strokeWidth: 1.5 };
  if (segment === 'rural_house') return { fill: 'var(--ink-data-faint)', stroke: INK, strokeWidth: 1.25, strokeDasharray: '2 1.5' };
  return { fill: INK, stroke: 'var(--sheet)', strokeWidth: 0.75 };
}

/** A bar or band: house solid, unit hatched inside an ink outline, rural dashed outline on a faint fill. */
export function barStyle(segment: Segment, hatchId: string): MarkStyle {
  if (segment === 'unit') return { fill: `url(#${hatchId})`, stroke: INK, strokeWidth: 1 };
  if (segment === 'rural_house') return { fill: 'var(--ink-data-faint)', stroke: INK, strokeWidth: 1, strokeDasharray: '2 1.5' };
  return { fill: INK, stroke: 'none', strokeWidth: 0 };
}

/** Shortens SVG text, which cannot wrap or truncate by itself. */
export function clip(text: string, px: number, size = 12): string {
  const max = Math.max(4, Math.floor(px / (size * 0.56)));
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
