// The chart kit: the small SVG pieces every chart draws with, so axes, grids, reference lines
// and keys look the same everywhere. Text wears text tokens; colour only ever sits on marks.
import type { ReactNode, SVGProps } from 'react';

/** Evidence as line quality, as on a survey plan: solid = high, dashed = medium, dotted = low. */
export type Evidence = 'high' | 'medium' | 'low';

export const DASH: Record<Evidence, string | undefined> = { high: undefined, medium: '6 4', low: '1.5 3' };
export const EVIDENCE_WIDTH: Record<Evidence, number> = { high: 2, medium: 1.5, low: 1.5 };

/** Rounded data ends stay small: the brand allows 2px on controls and marks. */
export const MARK_RADIUS = 2;

/** A mono tick label (Martian Mono 87.5%, 11px, muted). */
export function Tick({ children, ...props }: SVGProps<SVGTextElement> & { children: ReactNode }) {
  return (
    <text className="tick" {...props}>
      {children}
    </text>
  );
}

/** A chart label in the UI face (names, zone labels), in the text colour. */
export function Label({ children, muted = false, ...props }: SVGProps<SVGTextElement> & { children: ReactNode; muted?: boolean }) {
  return (
    <text className={muted ? 'chart-label chart-label-muted' : 'chart-label'} {...props}>
      {children}
    </text>
  );
}

/** A recessive grid line. */
export function GridLine(props: SVGProps<SVGLineElement>) {
  return <line stroke="var(--line)" strokeWidth={1} shapeRendering="crispEdges" {...props} />;
}

/** The ink axis (one per chart, at the baseline). */
export function AxisLine(props: SVGProps<SVGLineElement>) {
  return <line stroke="var(--text)" strokeWidth={1} shapeRendering="crispEdges" {...props} />;
}

/** A reference line drawn in the reliability grammar. */
export function RefLine({ evidence = 'high', ...props }: SVGProps<SVGLineElement> & { evidence?: Evidence }) {
  return <line stroke="var(--text)" strokeWidth={EVIDENCE_WIDTH[evidence]} strokeDasharray={DASH[evidence]} {...props} />;
}

/** The budget line: one of the few loud things (Addendum 3). Thin, so it uses --loud-text (5.0:1). */
export function BudgetLine({ x, y1, y2 }: { x: number; y1: number; y2: number }) {
  return <line aria-hidden="true" x1={x} x2={x} y1={y1} y2={y2} stroke="var(--loud-text)" strokeWidth={2} />;
}

/** A colour key: swatch for identity, text in the text colour. */
export function Legend({ items, label = 'Key' }: { items: { key: string; label: ReactNode; colour: string; shape?: 'dot' | 'bar' | 'line'; dash?: string }[]; label?: string }) {
  return (
    <ul className="legend" aria-label={label}>
      {items.map((item) => (
        <li key={item.key}>
          <svg width={16} height={12} aria-hidden="true">
            {item.shape === 'line' ? (
              <line x1={0} x2={16} y1={6} y2={6} stroke={item.colour} strokeWidth={2} strokeDasharray={item.dash} />
            ) : item.shape === 'bar' ? (
              <rect x={2} y={1} width={12} height={10} rx={MARK_RADIUS} fill={item.colour} />
            ) : (
              <circle cx={8} cy={6} r={5} fill={item.colour} />
            )}
          </svg>
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** A loading frame drawn as hairline outlines, plotter style, so the space is held without a spinner. */
export function Skeleton({ height, label = 'Loading chart…' }: { height: number | readonly [number, number]; label?: string }) {
  const [phone, wide] = typeof height === 'number' ? [height, height] : height;
  return (
    <div className="skeleton sheet card" style={{ ['--hold' as string]: `${wide}px`, ['--hold-phone' as string]: `${phone}px` }} role="status">
      <svg className="skeleton-plot" width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 60" aria-hidden="true">
        <path d="M2 2H40" pathLength={1} />
        <path d="M2 10H70" pathLength={1} />
        <path d="M8 56V22M8 56H98M20 56V34M32 56V28M44 56V40M56 56V30M68 56V44M80 56V38M92 56V48" pathLength={1} />
      </svg>
      <span className="code text-muted">{label}</span>
    </div>
  );
}

/**
 * The 45° hatch the unit bars use. Put it inside each chart's <svg> (an exported PNG must carry
 * its own pattern); pass a per-chart id from useId so two charts never share one.
 */
export function Hatch({ id, colour = 'var(--ink-data)' }: { id: string; colour?: string }) {
  return (
    <defs>
      <pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={4} height={4} fill="var(--sheet)" />
        <line x1={0} y1={0} x2={0} y2={4} stroke={colour} strokeWidth={1.5} />
      </pattern>
    </defs>
  );
}

/** A small key swatch in the segment's shape: dot or bar. */
export function SegmentSwatch({ segment, kind = 'dot' }: { segment: 'house_urban' | 'unit' | 'rural_house'; kind?: 'dot' | 'bar' }) {
  const id = `sw-${segment}-${kind}`;
  if (kind === 'bar') {
    const s = segment === 'unit' ? { fill: `url(#${id})`, stroke: 'var(--ink-data)', sw: 1, dash: undefined } : segment === 'rural_house' ? { fill: 'var(--ink-data-faint)', stroke: 'var(--ink-data)', sw: 1, dash: '2 1.5' } : { fill: 'var(--ink-data)', stroke: 'none', sw: 0, dash: undefined };
    return (
      <svg width={14} height={12} aria-hidden="true">
        {segment === 'unit' && <Hatch id={id} />}
        <rect x={0.5} y={0.5} width={13} height={11} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw} strokeDasharray={s.dash} />
      </svg>
    );
  }
  return (
    <svg width={12} height={12} aria-hidden="true">
      {segment === 'unit' ? (
        <circle cx={6} cy={6} r={4.5} fill="var(--sheet)" stroke="var(--ink-data)" strokeWidth={1.5} />
      ) : segment === 'rural_house' ? (
        <circle cx={6} cy={6} r={4.5} fill="var(--ink-data-faint)" stroke="var(--ink-data)" strokeWidth={1.25} strokeDasharray="2 1.5" />
      ) : (
        <circle cx={6} cy={6} r={5} fill="var(--ink-data)" />
      )}
    </svg>
  );
}
