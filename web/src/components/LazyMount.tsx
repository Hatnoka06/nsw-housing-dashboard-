// Loads and draws its children only when they are about to scroll into view.
import { startTransition, Suspense, useCallback, useState, type ReactNode } from 'react';
import { Skeleton } from './charts/kit';

/** Charts waiting to be built. One at a time with a frame between, so a jump down the page never builds five at once. */
const queue: (() => void)[] = [];
let busy = false;
function pump() {
  const next = queue.shift();
  busy = !!next;
  if (!next) return;
  next();
  setTimeout(pump, 32);
}
function enqueue(job: () => void): () => void {
  queue.push(job);
  if (!busy) pump();
  return () => {
    const i = queue.indexOf(job);
    if (i >= 0) queue.splice(i, 1);
  };
}

export function LazyMount({ children, height = 320, eager = false }: { children: ReactNode; /** The chart's real height, or [phone, wider], so nothing moves when it arrives. */ height?: number | readonly [number, number]; eager?: boolean }) {
  const [near, setNear] = useState(eager || typeof IntersectionObserver === 'undefined');
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (!node) return undefined;
    let cancel: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          // A chart can take longer than a frame to build: let scrolling interrupt it.
          cancel = enqueue(() => startTransition(() => setNear(true)));
          observer.disconnect();
        }
      },
      // Placeholders have the chart's own height, so this only has to cover the build, not a change of size.
      { rootMargin: '300px 0px' },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancel?.();
    };
  }, []);
  const placeholder = <Skeleton height={height} label="Loading…" />;
  if (!near) return <div ref={ref} data-lazy="pending">{placeholder}</div>;
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]" data-lazy="ready">
      <Suspense fallback={placeholder}>{children}</Suspense>
    </div>
  );
}
