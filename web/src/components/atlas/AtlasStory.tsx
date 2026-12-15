// FOLLOW-TEXT SCROLLYTELLING (Addendum 2 §3): the Atlas is sticky on one side (on top on a phone)
// while the steps scroll on the other; each step morphs it. The layout tabs do the same without
// scrolling, for keyboards and for anyone who wants to jump.
import { useEffect, useMemo, useRef, useState } from 'react';
import { LAYOUT_LABEL, LAYOUTS, type Layout } from '../../lib/atlas';
import { storySteps } from '../../lib/atlasStory';
import type { Meta, Suburb } from '../../types/data';
import { Atlas } from './Atlas';

export default function AtlasStory({ rows, lit, meta, current }: { rows: readonly Suburb[]; lit: ReadonlySet<string>; meta: Meta; current: Suburb | null }) {
  const [layout, setLayout] = useState<Layout>('geo');
  const steps = useMemo(() => storySteps(rows, lit, meta, current), [rows, lit, meta, current]);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const l = (e.target as HTMLElement).dataset.layout as Layout | undefined;
            if (l) setLayout(l);
          }
        }
      },
      // A step takes over when it crosses the middle of the screen; on a phone the Atlas is pinned on
      // top, so the line sits lower, in the part of the screen the steps scroll through.
      { rootMargin: window.matchMedia('(max-width: 63.99rem)').matches ? '-72% 0px -18% 0px' : '-45% 0px -45% 0px' },
    );
    refs.current.forEach((n) => n && io.observe(n));
    return () => io.disconnect();
  }, [steps.length]);

  return (
    <section className="atlas-story chapter on-field" aria-labelledby="atlas-title">
      <div className="atlas-story-head">
        <p className="sheet-mark">The Atlas</p>
        <h2 id="atlas-title" className="chapter-h">
          Every suburb in NSW, one dot each
        </h2>
        <nav className="seg on-field mt-4" aria-label="Atlas layout">
          {LAYOUTS.map((l) => (
            <button key={l} type="button" className="btn" aria-pressed={layout === l} onClick={() => setLayout(l)}>
              {LAYOUT_LABEL[l]}
            </button>
          ))}
        </nav>
      </div>
      <div className="atlas-story-grid">
        <div className="atlas-sticky">
          <Atlas rows={rows} meta={meta} layout={layout} lit={lit} currentId={current?.id ?? null} />
        </div>
        <ol className="atlas-steps">
          {steps.map((s, i) => (
            <li
              key={s.layout}
              ref={(n) => {
                refs.current[i] = n;
              }}
              data-layout={s.layout}
              className={`atlas-step ${layout === s.layout ? 'is-active' : ''}`}
            >
              <p className="mono-label">
                {i + 1} / {steps.length} · {LAYOUT_LABEL[s.layout]}
              </p>
              <h3 className="atlas-step-title">{s.title}</h3>
              <p className="mt-2">{s.body}</p>
              {s.here && <p className="atlas-here mt-3">{s.here}</p>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
