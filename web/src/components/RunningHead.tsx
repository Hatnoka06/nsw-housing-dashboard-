// FOLLOW TEXT (Addendum 1 §E.2): a slim running head that follows the scroll on the suburb page,
// with the suburb, its type and typical price (with n), and the section being read highlighted.
import { useEffect, useRef, useState } from 'react';
import type { Stat } from '../lib/metrics';
import { formatInt, formatPrice } from '../lib/format';

export interface HeadSection {
  id: string;
  label: string;
}

export function RunningHead({ name, kind, price, sections }: { name: string; kind: string; price: Stat; sections: HeadSection[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? '');
  const list = useRef<HTMLOListElement>(null);
  // On a phone the links scroll sideways; keep the highlighted one in view without moving the page.
  useEffect(() => {
    const ol = list.current;
    const a = ol?.querySelector<HTMLElement>('[aria-current]');
    if (!ol || !a) return;
    const left = a.offsetLeft - ol.offsetLeft;
    if (left < ol.scrollLeft || left + a.offsetWidth > ol.scrollLeft + ol.clientWidth) ol.scrollLeft = left - 8;
  }, [active]);
  useEffect(() => {
    // The section being read is the last one whose top has passed a line 35% down the viewport.
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.35;
      let current = sections[0]?.id ?? '';
      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (el && el.getBoundingClientRect().top <= line) current = sec.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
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
