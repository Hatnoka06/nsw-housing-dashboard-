// Small things remembered on this device: shortlist, filter presets and filter mode.
// Storage can be blocked or hold junk, so every read and write is guarded.

export const MAX_SHORTLIST = 6;
export const MAX_PRESETS = 20;

export interface Preset {
  name: string;
  /** Filter query string. */
  query: string;
}

export type FilterMode = 'simple' | 'advanced';

export const KEYS = { shortlist: 'shortlist', presets: 'filter-presets', mode: 'filter-mode', onboarded: 'onboarded' } as const;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function read(key: string, store: Store | null = defaultStore()): unknown {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

/** Returns false when the value could not be saved. */
export function write(key: string, value: unknown, store: Store | null = defaultStore()): boolean {
  try {
    if (!store) return false;
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function parseShortlist(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is string => typeof v === 'string' && v !== ''))].slice(0, MAX_SHORTLIST);
}

/** Adds or removes an id; a full list ignores additions. */
export function toggleShortlist(ids: readonly string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  return ids.length >= MAX_SHORTLIST ? [...ids] : [...ids, id];
}

export function parsePresets(value: unknown): Preset[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (p): p is Preset =>
        typeof p === 'object' && p !== null && typeof (p as Preset).name === 'string' && typeof (p as Preset).query === 'string',
    )
    .slice(0, MAX_PRESETS);
}

/** Saving under an existing name replaces it. */
export function savePreset(presets: readonly Preset[], name: string, query: string): Preset[] {
  const clean = name.trim().slice(0, 40);
  if (!clean) return [...presets];
  return [{ name: clean, query }, ...presets.filter((p) => p.name !== clean)].slice(0, MAX_PRESETS);
}

export const parseMode = (value: unknown): FilterMode => (value === 'advanced' ? 'advanced' : 'simple');
