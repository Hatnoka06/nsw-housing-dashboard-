// The sketchbook's pen as components. Decoration only: frames, dividers, leaders.
import { useId, type CSSProperties, type ReactNode } from 'react';
import { inkLine, inkRect } from '../../lib/ink';

const PEN = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'square' as const, vectorEffect: 'non-scaling-stroke' as const };

/** A horizontal pen rule across its box. */
export function InkLine({ width = 240, seed = 0, className = '', strokeWidth = 1.25 }: { width?: number; seed?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg className={`ink-line ${className}`} width="100%" height={6} viewBox={`0 0 ${width} 6`} preserveAspectRatio="none" aria-hidden="true">
      <path d={inkLine(0, 3, width, 3, { amp: 0.7, overshoot: 0, seed })} strokeWidth={strokeWidth} {...PEN} />
    </svg>
  );
}

/** A pen frame drawn over its children (the children keep their own box). */
export function InkRect({ children, seed = 0, className = '', style }: { children?: ReactNode; seed?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={`ink-rect ${className}`} style={style}>
      <svg className="ink-rect-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={inkRect(1, 1, 98, 98, { amp: 0.35, overshoot: 1.2, seed })} strokeWidth={1.25} {...PEN} />
      </svg>
      {children}
    </div>
  );
}

/**
 * A margin note: Martian Mono text with a thin leader and an arrowhead pointing at what it
 * explains. `toward` says which way the leader runs from the note.
 */
export function Annotation({ children, toward = 'left', length = 40, className = '' }: { children: ReactNode; toward?: 'left' | 'right' | 'up' | 'down'; length?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  const horizontal = toward === 'left' || toward === 'right';
  const w = horizontal ? length : 12;
  const h = horizontal ? 12 : length;
  const [x1, y1, x2, y2] =
    toward === 'left' ? [w, 6, 2, 6] : toward === 'right' ? [0, 6, w - 2, 6] : toward === 'up' ? [6, h, 6, 2] : [6, 0, 6, h - 2];
  return (
    <span className={`annotation annotation-${toward} ${className}`}>
      <svg width={w} height={h} aria-hidden="true" className="annotation-leader">
        <defs>
          <marker id={`a${id}`} viewBox="0 0 8 8" refX={7} refY={4} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
            <path d="M0 0.8 7 4 0 7.2" fill="none" stroke="currentColor" strokeWidth={1.2} />
          </marker>
        </defs>
        <path d={inkLine(x1, y1, x2, y2, { amp: 0.5, overshoot: 0, seed: length })} markerEnd={`url(#a${id})`} strokeWidth={1} {...PEN} />
      </svg>
      <span className="annotation-text code">{children}</span>
    </span>
  );
}
