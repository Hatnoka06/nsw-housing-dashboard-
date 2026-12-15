import type { ReactNode } from 'react';

/**
 * A drafting-film sheet. It does not move: no entrance stagger and no hover lift (brief §6 and
 * §9 ban both); depth comes from the hairline and the field around it.
 */
export function Card({
  children,
  className = '',
  labelledBy,
  label,
}: {
  children: ReactNode;
  className?: string;
  labelledBy?: string;
  label?: string;
}) {
  return (
    <section className={`sheet card ${className}`} aria-labelledby={labelledBy} aria-label={label}>
      {children}
    </section>
  );
}
