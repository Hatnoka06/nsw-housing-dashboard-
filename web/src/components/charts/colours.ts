import type { Segment } from '../../types/data';

export const SEGMENT_COLOUR: Record<Segment, string> = {
  house_urban: 'var(--house)',
  unit: 'var(--unit)',
  rural_house: 'var(--rural)',
};

/** Shortens SVG text, which cannot wrap or truncate by itself. */
export function clip(text: string, px: number, size = 12): string {
  const max = Math.max(4, Math.floor(px / (size * 0.56)));
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
