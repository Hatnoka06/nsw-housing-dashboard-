// A suburb's sketch plate (Addendum 1 §C): fetched once, inlined so the page's ink and harbour
// tokens colour it, and drawn in (major roads → minor roads → buildings) the first time it is
// seen. Plates are our own build output (scripts/build-sketches.mjs), never user content.
import { useEffect, useRef, useState } from 'react';
import type { DrawingName } from '../../lib/illustrations';
import { Drawing } from '../ink/Drawing';
import { slugOf } from '../../lib/photoSlug';

const cache = new Map<string, Promise<string | null>>();

function load(slug: string): Promise<string | null> {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}plates/${slug}.svg`)
      .then((r) => (r.ok ? r.text() : null))
      // A host's single-page fallback answers a missing plate with the app's HTML: only inline SVG.
      .then((t) => (t !== null && /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/.test(t) ? t : null))
      .catch(() => null);
    cache.set(slug, p);
  }
  return p;
}

export function Plate({
  suburb,
  postcode,
  className = '',
  draw = true,
  fallback = 'terraces',
}: {
  suburb: string;
  postcode: string;
  className?: string;
  draw?: boolean;
  /** The ink drawing shown when no plate exists for this suburb. */
  fallback?: DrawingName;
}) {
  const slug = slugOf(suburb, postcode);
  const ref = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  // True once the fetch has answered that this suburb has no plate.
  const [missing, setMissing] = useState(false);
  const [seen, setSeen] = useState(!draw);

  useEffect(() => {
    let live = true;
    const node = ref.current;
    if (!node) return;
    // Lazy: fetch when within a screen of the viewport.
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        void load(slug).then((s) => {
          if (!live) return;
          setSvg(s);
          setMissing(s === null);
        });
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(node);
    return () => {
      live = false;
      io.disconnect();
    };
  }, [slug]);

  useEffect(() => {
    if (!svg || seen || !ref.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting && e.intersectionRatio > 0.35) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: [0, 0.35] },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [svg, seen]);

  return (
    <div
      ref={ref}
      className={`plate ${seen || missing ? 'plate-drawn' : 'plate-waiting'} ${className}`}
      // eslint-disable-next-line react/no-danger -- our own generated, svgo-optimised plates
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    >
      {svg ? undefined : missing ? (
        <div className="plate-fallback" aria-hidden="true">
          <Drawing name={fallback} />
        </div>
      ) : (
        <div className="plate-blank" aria-hidden="true" />
      )}
    </div>
  );
}
