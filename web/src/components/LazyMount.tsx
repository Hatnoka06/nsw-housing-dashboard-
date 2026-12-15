// Loads and draws its children only when they are about to scroll into view.
import { Suspense, useCallback, useState, type ReactNode } from 'react';

export function LazyMount({ children, height = 320, eager = false }: { children: ReactNode; height?: number; eager?: boolean }) {
  const [near, setNear] = useState(eager || typeof IntersectionObserver === 'undefined');
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const placeholder = (
    <div className="sheet card grid place-items-center text-muted" style={{ minHeight: height }}>
      Loading…
    </div>
  );
  if (!near) return <div ref={ref} data-lazy="pending">{placeholder}</div>;
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]" data-lazy="ready">
      <Suspense fallback={placeholder}>{children}</Suspense>
    </div>
  );
}
