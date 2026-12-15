import { useCallback, useState } from 'react';

/**
 * Width of an element, kept up to date. Returns a ref callback and the width in px, which
 * is 0 in a browser until measured. Without a browser the fallback is used.
 *
 * `deferOffscreen`: while the element is far from the viewport a resize is noted but not applied,
 * so a page full of charts re-renders only the ones near the screen (a rotation stays cheap). The
 * caller must clip its content horizontally, as ChartCard does, because the old width stays drawn
 * until the element comes near.
 */
export function useWidth(fallback = 640, { deferOffscreen = false } = {}): [(node: HTMLElement | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(typeof document === 'undefined' ? fallback : 0);
  const ref = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return undefined;
      let near = true;
      let dirty = false;
      const measure = () => {
        if (!near) {
          dirty = true;
          return;
        }
        dirty = false;
        setWidth(Math.max(240, Math.floor(node.clientWidth)));
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      let io: IntersectionObserver | undefined;
      if (deferOffscreen && typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver(
          ([e]) => {
            near = e?.isIntersecting ?? true;
            if (near && dirty) measure();
          },
          { rootMargin: '400px 0px' },
        );
        io.observe(node);
      }
      return () => {
        observer.disconnect();
        io?.disconnect();
      };
    },
    [deferOffscreen],
  );
  return [ref, width];
}
