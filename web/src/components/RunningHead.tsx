// FOLLOW TEXT (Addendum 1 §E.2): a slim running head that follows the scroll on the suburb page,
// with the suburb, its type and typical price (with n), and the section being read highlighted.
import { useEffect, useRef } from 'react';
import { useStepLine } from '../hooks/useStepLine';
import { motionOK } from '../lib/motion';
import type { Stat } from '../lib/metrics';
import { formatInt, formatPrice } from '../lib/format';

const READING_LINE = { phone: 0.35, wide: 0.35 };

export interface HeadSection {
  id: string;
  label: string;
}

export function RunningHead({ name, kind, price, sections }: { name: string; kind: string; price: Stat; sections: HeadSection[] }) {
  // The section being read is the last one whose top has passed a line 35% down the viewport.
  const at = useStepLine(() => sections.map((s) => document.getElementById(s.id)), sections, READING_LINE);
  const active = sections[at]?.id ?? '';
  const list = useRef<HTMLOListElement>(null);
  // On a phone the links scroll sideways; keep the highlighted one in view without moving the page.
  useEffect(() => {
    const ol = list.current;
    const a = ol?.querySelector<HTMLElement>('[aria-current]');
    if (!ol || !a) return;
    // Centred, so the neighbours on both sides show there is more.
    const left = a.offsetLeft - ol.offsetLeft - (ol.clientWidth - a.offsetWidth) / 2;
    ol.scrollTo({ left, behavior: motionOK() ? 'smooth' : 'instant' });
  }, [active]);
  // A fade at each edge that still hides links.
  useEffect(() => {
    const ol = list.current;
    if (!ol) return;
    const mark = () => {
      const rest = ol.scrollWidth - ol.clientWidth;
      ol.toggleAttribute('data-more-before', ol.scrollLeft > 4);
      ol.toggleAttribute('data-more-after', ol.scrollLeft < rest - 4);
    };
    mark();
    ol.addEventListener('scroll', mark, { passive: true });
    const ro = new ResizeObserver(mark);
    ro.observe(ol);
    return () => {
      ol.removeEventListener('scroll', mark);
      ro.disconnect();
    };
  }, [sections]);
  return (
    <nav className="running-head no-print" aria-label={`Sections of ${name}`}>
      <p className="running-head-id">
        <strong>{name}</strong>
        <span className="code">
          {' '}
          · {kind} · {price.value === null ? 'no typical price' : `${formatPrice(price.value)} n=${formatInt(price.n)}`}
        </span>
      </p>
      <ol ref={list} className="running-head-links">
        {sections.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined}>
              {s.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
