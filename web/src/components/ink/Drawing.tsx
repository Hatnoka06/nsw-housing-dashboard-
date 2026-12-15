// An ink drawing that draws itself in once, the first time it scrolls into view (stroke-dashoffset
// on two layers). Reduced motion or motion off: it is simply there. Decoration: aria-hidden.
import { useEffect, useRef, useState } from 'react';
import { drawing, type DrawingName } from '../../lib/illustrations';

export function Drawing({ name, className = '', title }: { name: DrawingName; className?: string; title?: string }) {
  const d = drawing(name);
  const ref = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || drawn) return;
    if (typeof IntersectionObserver === 'undefined') {
      setDrawn(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setDrawn(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [drawn]);
  return (
    <svg
      ref={ref}
      className={`ink-drawing ${drawn ? 'is-drawn' : ''} ${className}`}
      viewBox={`0 0 ${d.width} ${d.height}`}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title}
      preserveAspectRatio="xMidYMax meet"
    >
      <path className="ink-d1" d={d.layers[0]} pathLength={1} />
      <path className="ink-d2" d={d.layers[1]} pathLength={1} />
    </svg>
  );
}
