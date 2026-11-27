import { MAX_COMPARE } from './constants';

export function parseCompareIds(value: string | null): string[] {
  const ids = (value ?? '').split(',').map((s) => s.trim());
  return [...new Set(ids.filter(Boolean))].slice(0, MAX_COMPARE);
}

export function compareHref(ids: readonly string[]): string {
  return ids.length ? `/compare?ids=${ids.map(encodeURIComponent).join(',')}` : '/compare';
}

/**
 * Columns holding the best value in a row. Nothing is highlighted unless at least two
 * columns have a value and they differ.
 */
export function bestColumns(values: ReadonlyArray<number | null>, prefer: 'min' | 'max'): Set<number> {
  const present = values.filter((v): v is number => v !== null);
  if (present.length < 2 || new Set(present).size < 2) return new Set();
  const best = prefer === 'min' ? Math.min(...present) : Math.max(...present);
  return new Set(values.flatMap((v, i) => (v === best ? [i] : [])));
}
