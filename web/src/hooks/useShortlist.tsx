// Up to six suburbs, remembered on this device.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { KEYS, MAX_SHORTLIST, parseShortlist, read, toggleShortlist, write } from '../lib/savedState';

interface Shortlist {
  ids: string[];
  full: boolean;
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  clear: () => void;
}

const Context = createContext<Shortlist | null>(null);

export function ShortlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() => parseShortlist(read(KEYS.shortlist)));

  const update = useCallback((next: (current: string[]) => string[]) => {
    setIds((current) => {
      const value = next(current);
      write(KEYS.shortlist, value);
      return value;
    });
  }, []);

  // Keep two open tabs in step.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === KEYS.shortlist) setIds(parseShortlist(read(KEYS.shortlist)));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const value = useMemo<Shortlist>(
    () => ({
      ids,
      full: ids.length >= MAX_SHORTLIST,
      has: (id) => ids.includes(id),
      toggle: (id) => update((current) => toggleShortlist(current, id)),
      clear: () => update(() => []),
    }),
    [ids, update],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useShortlist(): Shortlist {
  const value = useContext(Context);
  if (!value) throw new Error('useShortlist needs a ShortlistProvider');
  return value;
}
