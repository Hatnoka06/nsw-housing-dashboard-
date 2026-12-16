// FOLLOW-TEXT SCROLLYTELLING (Addendum 2 §3): the Atlas is sticky on one side (on top on a phone)
// while the steps scroll on the other; each step morphs it. The layout tabs do the same without
// scrolling, for keyboards and for anyone who wants to jump.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStepLine } from '../../hooks/useStepLine';
import { LAYOUT_LABEL, LAYOUTS, type Layout } from '../../lib/atlas';
import { storySteps } from '../../lib/atlasStory';
import type { Meta, Suburb } from '../../types/data';
import { Atlas } from './Atlas';

export default function AtlasStory({ rows, lit, meta, current }: { rows: readonly Suburb[]; lit: ReadonlySet<string>; meta: Meta; current: Suburb | null }) {
  const [layout, setLayout] = useState<Layout>('geo');
  const steps = useMemo(() => storySteps(rows, lit, meta, current), [rows, lit, meta, current]);
  const refs = useRef<(HTMLElement | null)[]>([]);

  // Scrolling to a step morphs the Atlas; the layout buttons jump without scrolling.
  const active = useStepLine(() => refs.current.slice(0, steps.length), steps);
  useEffect(() => {
    const l = steps[active]?.layout;
    if (l) setLayout(l);
  }, [active, steps]);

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
