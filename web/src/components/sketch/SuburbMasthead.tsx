// The suburb's masthead (design escalation §6): the mounted hero photo (or its drawn plan) with the
// sunset scroll, the giant name, and the typical price as the one dominant figure with its n.
// Chosen in the design lab (docs/design-lab/, DECISIONS D33) over a field split and a plate-first block.
import { useEffect, useRef, type ReactNode } from 'react';
import { formatInt } from '../../lib/format';
import type { Stat } from '../../lib/metrics';
import { SuburbHero } from './SuburbHero';

/** "$610,000" → "$610" + "k" style split, so the unit can sit small and light. */
function bigPrice(v: number): [string, string] {
  // Rounded the same way as formatPrice (half up on the integer), so the masthead never disagrees
  // with the running head or the figures: $2,525,000 is $2.53M everywhere, not $2.52M (toFixed).
  if (v >= 1_000_000) return [`$${Math.round(v / 10_000) / 100}`, 'M'];
  return [`$${Math.round(v / 1000)}`, 'k'];
}

interface Props {
  suburb: string;
  postcode: string;
  name: string;
  meta: ReactNode;
  price: Stat;
  priceNote: string;
  children?: ReactNode;
}

/**
 * KINETIC WIDTH TYPE (Addendum 2 §2): the name narrows from 125% to 100% width as it scrolls up to
 * dock into the running head. Written to one custom property, only while the name is on screen.
 */
function useDockWidth() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || document.documentElement.classList.contains('motion-off') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    let last = -1;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      // 0 while the name sits low on the screen; 1 when its top reaches the running head.
      const p = Math.min(1, Math.max(0, 1 - (box.top - 64) / (window.innerHeight * 0.5)));
      const q = Math.round(p * 20) / 20;
      if (q !== last && box.bottom > 0) {
        last = q;
        el.style.setProperty('--dock', String(q));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  return ref;
}

export function SuburbMasthead({ suburb, postcode, name, meta, price, priceNote, children }: Props) {
  const nameRef = useDockWidth();
  const figure = (
    <div className="mast-figure">
      <p className="mono-label">Typical price</p>
      {price.value === null ? (
        <p className="mast-missing">{price.reason}</p>
      ) : (
        <p className="mega" aria-label={`Typical price ${bigPrice(price.value).join('')}`}>
          {bigPrice(price.value)[0]}
          <span className="unit">{bigPrice(price.value)[1]}</span>
        </p>
      )}
      <p className="code mt-1">
        n={formatInt(price.n)} · {priceNote}
      </p>
    </div>
  );

  return (
    <header className="mast mast-a">
      <div className="mast-a-photo mounted">
        <SuburbHero suburb={suburb} postcode={postcode} />
      </div>
      {/* Sized to its longest word, so a name never breaks inside a word. */}
      <h1
        ref={nameRef}
        className="mast-name mast-a-name ink-bleed"
        style={{ ['--chars' as string]: Math.max(5, ...name.split(/\s+/).map((w) => w.length)), viewTransitionName: 'suburb-name' }}
      >
        {name}
      </h1>
      <div className="mast-a-row">
        {figure}
        <div className="mast-a-side">
          <p className="mast-meta">{meta}</p>
          {children}
        </div>
      </div>
    </header>
  );
}
