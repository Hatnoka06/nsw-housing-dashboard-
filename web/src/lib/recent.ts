// The last few places opened from the command palette, remembered on this device.
import { read, write } from './savedState';

export interface RecentItem {
  kind: 'suburb' | 'lga' | 'page';
  /** Suburb id, LGA name or page path. */
  id: string;
  label: string;
  detail?: string;
}

const KEY = 'recent';
export const MAX_RECENT = 6;

export function parseRecent(value: unknown): RecentItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (v): v is RecentItem =>
        typeof v === 'object' &&
        v !== null &&
        ['suburb', 'lga', 'page'].includes((v as RecentItem).kind) &&
        typeof (v as RecentItem).id === 'string' &&
        typeof (v as RecentItem).label === 'string',
    )
    .slice(0, MAX_RECENT);
}

export function readRecent(): RecentItem[] {
  return parseRecent(read(KEY));
}

/** Puts an item first, without duplicates. */
export function remember(item: RecentItem, list: readonly RecentItem[] = readRecent()): RecentItem[] {
  const next = [item, ...list.filter((r) => !(r.kind === item.kind && r.id === item.id))].slice(0, MAX_RECENT);
  write(KEY, next);
  return next;
}
