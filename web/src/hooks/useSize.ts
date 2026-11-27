import { useCallback, useState } from 'react';

/**
 * Width of an element, kept up to date. Returns a ref callback and the width in px, which
 * is 0 in a browser until measured. Without a browser the fallback is used.
 */
export function useWidth(fallback = 640): [(node: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(typeof document === 'undefined' ? fallback : 0);
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return undefined;
    const measure = () => setWidth(Math.max(240, Math.floor(node.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
