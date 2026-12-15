// The current suburb (Addendum 1 §D): lives in the URL as ?s=<id> so a shared link keeps it, is
// remembered for the session so it persists across tabs, and is shown in the top bar chip. It is
// set by search, the Finder, the map, the Atlas and by opening a suburb page.
import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router';

export const CURRENT_KEY = 's';
const STORE = 'lotline:current';

let remembered: string | null = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(STORE);
const listeners = new Set<() => void>();

export function rememberCurrent(id: string | null): void {
  if (id === remembered) return;
  remembered = id;
  try {
    if (id) sessionStorage.setItem(STORE, id);
    else sessionStorage.removeItem(STORE);
  } catch {
    /* private mode: the URL still carries it */
  }
  for (const l of listeners) l();
}

export const rememberedCurrent = (): string | null => remembered;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Writes or clears ?s= on a copy of the params. */
export function withCurrent(params: URLSearchParams, id: string | null): URLSearchParams {
  const next = new URLSearchParams(params);
  if (id) next.set(CURRENT_KEY, id);
  else next.delete(CURRENT_KEY);
  return next;
}

export function useCurrentSuburb(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get(CURRENT_KEY);
  const stored = useSyncExternalStore(subscribe, rememberedCurrent, () => null);
  // A shared link wins over what this session remembered.
  useEffect(() => {
    if (fromUrl) rememberCurrent(fromUrl);
  }, [fromUrl]);
  // A page that is going away must not write the URL: its setSearchParams would navigate back to
  // it (MapLibre fires a popup "close" while the map is torn down on navigation). Layout cleanup
  // runs before the passive cleanups that tear widgets down.
  const live = useRef(true);
  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const set = useCallback(
    (id: string | null) => {
      if (!live.current) return;
      rememberCurrent(id);
      setParams((current) => withCurrent(current, id), { replace: true });
    },
    [setParams],
  );
  return [fromUrl ?? stored, set];
}
