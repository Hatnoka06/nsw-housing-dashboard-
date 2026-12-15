// METHOD "FIELD NOTEBOOK" (Addendum 2 §7): a margin column holding the contents and a reading rule
// that fills as you read; the data pipeline drawn in ink as it comes into view; definitions as
// vellum notes on tap or hover.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useMotionOK } from '../../lib/motion';

/** The margin: section links and the reading rule. Reads the sections from the page itself. */
export function NotebookRail() {
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]);
  const [active, setActive] = useState('');
  const fill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>('.nb-body > section[id]')];
    setSections(nodes.map((n) => ({ id: n.id, title: n.querySelector('h2')?.textContent ?? n.id })));
    // The section being read is the last whose top has passed a line 35% down the screen; before
    // the first one reaches it, the first is current (audit: an observer's first report could mark
    // the last section while the page sat at the top).
    const pickActive = () => {
      const line = window.innerHeight * 0.35;
      let id = nodes[0]?.id ?? '';
      for (const n of nodes) if (n.getBoundingClientRect().top <= line) id = n.id;
      setActive(id);
    };
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        if (fill.current) fill.current.style.transform = `scaleY(${p})`;
        pickActive();
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <nav className="nb-toc" aria-label="On this page">
      <p className="sheet-mark">Field notebook</p>
      <div className="nb-toc-inner">
        <span className="nb-rule" aria-hidden="true">
          <span ref={fill} className="nb-rule-fill" />
        </span>
        <ol>
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className={active === s.id ? 'is-active' : undefined} aria-current={active === s.id ? 'location' : undefined}>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

/** A defined term: tap, hover or focus shows its definition on a vellum note, kept on screen. */
export function Term({ children, def }: { children: ReactNode; def: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const n = note.current;
    if (!open || !n) return;
    // Shift the note left if it would run past the screen edge.
    n.style.setProperty('--note-x', '0px');
    const over = n.getBoundingClientRect().right - (document.documentElement.clientWidth - 16);
    if (over > 0) n.style.setProperty('--note-x', `${-over}px`);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const hover = (on: boolean) => (e: React.PointerEvent) => e.pointerType === 'mouse' && setOpen(on);
  return (
    <span ref={ref} className="term" onPointerEnter={hover(true)} onPointerLeave={hover(false)}>
      <button type="button" className="term-word" aria-expanded={open} onClick={() => setOpen(true)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
        {children}
      </button>
      {open && (
        <span ref={note} className="term-note vellum" role="note">
          {def}
        </span>
      )}
    </span>
  );
}

const STAGES = [
  { label: 'Sources', note: 'Sales, bonds, places' },
  { label: 'Clean', note: 'Types, outliers' },
  { label: 'Group', note: 'Suburb × type' },
  { label: 'Gate', note: 'n ≥ 20, flags' },
  { label: 'Publish', note: 'Medians with n' },
] as const;

/** The data pipeline, drawn in ink as it scrolls into view. */
export function PipelineDiagram({ minN }: { minN: number }) {
  const ref = useRef<HTMLElement>(null);
  const motion = useMotionOK();
  const [drawn, setDrawn] = useState(!motion);
  useEffect(() => {
    if (!motion) {
      setDrawn(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setDrawn(true), { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [motion]);
  const W = 860;
  const box = 152;
  const step = (W - box) / (STAGES.length - 1);
  const note = (s: (typeof STAGES)[number]) => (s.label === 'Gate' ? `n ≥ ${minN}, flags` : s.note);
  // Phones get the same drawing stacked, so the labels stay at reading size.
  const VW = 320;
  const vstep = 74;
  return (
    <figure ref={ref} className="nb-pipeline">
      <svg viewBox={`0 0 ${W} 110`} className={`nb-pipe nb-pipe-wide ${drawn ? 'is-drawn' : ''}`} role="img" aria-labelledby="pipe-cap">
        {STAGES.map((s, i) => {
          const x = i * step;
          return (
            <g key={s.label} style={{ ['--i' as string]: i }}>
              <rect x={x + 1} y={20} width={box - 2} height={62} pathLength={1} className="nb-ink" />
              <text x={x + box / 2} y={46} textAnchor="middle" className="nb-pipe-label">
                {s.label}
              </text>
              <text x={x + box / 2} y={66} textAnchor="middle" className="nb-pipe-note">
                {note(s)}
              </text>
              {i < STAGES.length - 1 && <path d={`M${x + box + 4} 51 H${x + step - 6} m-6 -5 l6 5 l-6 5`} pathLength={1} className="nb-ink nb-arrow" />}
            </g>
          );
        })}
      </svg>
      <svg viewBox={`0 0 ${VW} ${STAGES.length * vstep}`} className={`nb-pipe nb-pipe-tall ${drawn ? 'is-drawn' : ''}`} role="img" aria-labelledby="pipe-cap">
        {STAGES.map((s, i) => {
          const y = i * vstep;
          return (
            <g key={s.label} style={{ ['--i' as string]: i }}>
              <rect x={1} y={y + 1} width={VW - 2} height={48} pathLength={1} className="nb-ink" />
              <text x={14} y={y + 30} className="nb-pipe-label">
                {s.label}
              </text>
              <text x={VW - 14} y={y + 30} textAnchor="end" className="nb-pipe-note">
                {note(s)}
              </text>
              {i < STAGES.length - 1 && <path d={`M${VW / 2} ${y + 52} V${y + vstep - 4} m-5 -6 l5 6 l5 -6`} pathLength={1} className="nb-ink nb-arrow" />}
            </g>
          );
        })}
      </svg>
      <figcaption id="pipe-cap" className="text-sm text-muted">
        From public sources to this site: records are cleaned and typed, grouped by suburb and dwelling type, gated (below{' '}
        {minN} sales or bonds a figure is not shown; warnings are flagged), then published as medians, each with its n.
      </figcaption>
    </figure>
  );
}
