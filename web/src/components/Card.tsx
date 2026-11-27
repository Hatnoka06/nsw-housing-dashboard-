import { m } from 'framer-motion';
import type { ReactNode } from 'react';

/**
 * A glass card that fades and rises in (40 ms apart) and lifts 5 px under a mouse.
 * MotionConfig turns the movement off for readers who prefer reduced motion.
 */
export function Card({
  children,
  index = 0,
  lift = true,
  className = '',
  labelledBy,
  label,
}: {
  children: ReactNode;
  index?: number;
  lift?: boolean;
  className?: string;
  labelledBy?: string;
  label?: string;
}) {
  return (
    <m.section
      className={`glass card ${className}`}
      aria-labelledby={labelledBy}
      aria-label={label}
      // Only the position animates in: text stays fully opaque and readable at once.
      initial={{ y: 12 }}
      animate={{ y: 0, transition: { duration: 0.22, delay: Math.min(index, 6) * 0.04 } }}
      whileHover={lift ? { y: -5, transition: { type: 'spring', stiffness: 420, damping: 28 } } : undefined}
    >
      {children}
    </m.section>
  );
}
