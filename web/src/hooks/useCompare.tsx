// The compare selection, shared by the Finder, detail and Compare pages.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { MAX_COMPARE } from '../lib/constants';

interface CompareState {
  ids: string[];
  full: boolean;
  toggle: (id: string) => void;
  replace: (ids: string[]) => void;
}

const CompareContext = createContext<CompareState | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const toggle = useCallback((id: string) => {
    setIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : current.length >= MAX_COMPARE ? current : [...current, id],
    );
  }, []);
  const replace = useCallback((next: string[]) => {
    setIds((current) => (current.join() === next.join() ? current : next.slice(0, MAX_COMPARE)));
  }, []);
  const value = useMemo(() => ({ ids, full: ids.length >= MAX_COMPARE, toggle, replace }), [ids, toggle, replace]);
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare(): CompareState {
  const value = useContext(CompareContext);
  if (!value) throw new Error('useCompare needs a CompareProvider');
  return value;
}
