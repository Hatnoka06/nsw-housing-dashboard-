import { useCallback, useSyncExternalStore } from 'react';

export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below 640 px. */
export const usePhone = () => useMedia('(max-width: 639px)');
/** A finger rather than a mouse: no hover, no drag to brush. */
export const useCoarse = () => useMedia('(pointer: coarse), (max-width: 639px)');
