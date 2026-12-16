// The suburb's masthead: the hero photo (or its drawn plan) with the sunset scroll, the name under it,
// and the typical price as the one dominant figure with its n (quieter pass, D67).
// Chosen in the design lab (docs/design-lab/, DECISIONS D33) over a field split and a plate-first block.
import type { ReactNode } from 'react';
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

export function SuburbMasthead({ suburb, postcode, name, meta, price, priceNote, children }: Props) {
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
      <div className="mast-a-photo">
        <SuburbHero suburb={suburb} postcode={postcode} />
      </div>
      {/* Sized to its longest word, so a name never breaks inside a word. */}
      <h1
        className="mast-name"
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
