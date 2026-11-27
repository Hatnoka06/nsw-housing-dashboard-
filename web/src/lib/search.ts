import type { Suburb } from '../types/data';

/** Suburbs whose name contains, or postcode starts with, the query. Name starts come first. */
export function searchSuburbs(suburbs: readonly Suburb[], query: string, limit = 8, exclude: readonly string[] = []): Suburb[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const skip = new Set(exclude);
  const hit = suburbs.filter((r) => !skip.has(r.id) && (r.suburb.toLowerCase().includes(q) || r.postcode.startsWith(q)));
  const starts = (r: Suburb) => (r.suburb.toLowerCase().startsWith(q) ? 0 : 1);
  return hit
    .sort((a, b) => starts(a) - starts(b) || a.suburb.localeCompare(b.suburb) || a.segment.localeCompare(b.segment))
    .slice(0, limit);
}
