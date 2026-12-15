// Lotline's own icons: 24px grid, 1.5px stroke, square caps, miter joins, currentColor.
// Straight edges sit on y/x = 0.75 + 1.5n so they land on whole pixels at 16px.
// Each brand icon carries one survey peg: hollow at rest, filled solid when active. The fill is
// quiet ink (Addendum 3): an active nav item is a state, not the loud "you are here" suburb.
import type { LucideIcon, LucideProps } from 'lucide-react';
import type { ReactNode, SVGProps } from 'react';

/** Survey-tape orange, for the app icons and favicon only (outside the page, see PLAN D18). */
export const TAPE = '#E8501A';

interface BrandProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
  /** Fills the peg. */
  active?: boolean;
  title?: string;
}

/** The survey peg: a ring that fills from the centre when active. */
function Peg({ cx, cy, r = 2.25 }: { cx: number; cy: number; r?: number }) {
  return (
    <g className="peg">
      <circle cx={cx} cy={cy} r={r} fill="var(--peg-ground, transparent)" />
      <circle
        className="peg-fill"
        cx={cx}
        cy={cy}
        r={r + 0.75}
        fill="currentColor"
        stroke="none"
        style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: 'view-box' }}
      />
      <circle cx={cx} cy={cy} r={r} fill="none" />
    </g>
  );
}

function Brand({ size = 24, active = false, title, children, className = '', ...rest }: BrandProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      strokeMiterlimit={8}
      className={`brand-icon ${className}`}
      data-active={active ? 'true' : undefined}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...rest}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

type Brandish = (p: BrandProps) => ReactNode;

/** Three ruled rows; the peg marks the first. */
export const FinderIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M9.75 6.75H21M9.75 12.75H21M9.75 18.75H21M3.75 12.75H5.25M3.75 18.75H5.25" />
    <Peg cx={4.5} cy={6.75} />
  </Brand>
);

/** An L-axis with three rising dots; the top one is the peg. */
export const InsightsIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M3.75 3.75V20.25H20.25" />
    <circle cx={8.25} cy={15.75} r={1.25} fill="currentColor" stroke="none" />
    <circle cx={12.75} cy={11.25} r={1.25} fill="currentColor" stroke="none" />
    <Peg cx={17.25} cy={6.75} />
  </Brand>
);

/** Two adjoining irregular parcels, the shared corner pegged, one edge not yet surveyed. */
export const MapIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M11.25 5.25 3.75 6.75 5.25 20.25 12.75 18.75" />
    <path d="M12.75 18.75 11.25 7.5" />
    <path d="M13.5 5.25 20.25 6.75" />
    <path d="M20.25 6.75 18.75 17.25" strokeDasharray="1.5 2" strokeLinecap="butt" />
    <path d="M18.75 17.25 12.75 18.75" />
    <Peg cx={11.25} cy={5.25} />
  </Brand>
);

/** Two parcels over a dimension line with end ticks. */
export const CompareIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M3.75 5.25 9.75 3.75V14.25H3.75Z" />
    <path d="M15.5 3.75H14.25V14.25H20.25L19 4.75" />
    <path d="M3.75 18.75H20.25M3.75 17.25V20.25M20.25 17.25V20.25" />
    <Peg cx={17.25} cy={3.75} r={1.75} />
  </Brand>
);

/** A survey peg: head on a post over a ground line. */
export const ShortlistIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M12 11.25V18.75M5.25 18.75H18.75M7.5 21 9 18.75M12 21 13.5 18.75M16.5 21 18 18.75" />
    <Peg cx={12} cy={7.5} r={3.25} />
  </Brand>
);

/** A gable house split by a dashed centre line. */
export const RentBuyIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M3.75 11.25 12 4.5 20.25 11.25V20.25H3.75Z" />
    <path d="M12 9.75V20.25" strokeDasharray="1.5 1.5" strokeLinecap="butt" />
    <Peg cx={12} cy={4.5} r={1.75} />
  </Brand>
);

/** A plan sheet with a title-block corner and a parcel inside. */
export const MethodIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M3.75 3.75H20.25V20.25H3.75Z" />
    <path d="M12.75 20.25V15.75H20.25" />
    <path d="M6.75 6.75 14.25 8.25 12.75 12.75 6.75 12.75Z" />
    <Peg cx={14.25} cy={8.25} r={1.75} />
  </Brand>
);

/** Day: the sun's disc is the peg. */
export const DayIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M12 2.25V4.5M12 19.5V21.75M2.25 12H4.5M19.5 12H21.75M5.25 5.25 6.75 6.75M17.25 17.25 18.75 18.75M5.25 18.75 6.75 17.25M17.25 6.75 18.75 5.25" />
    <Peg cx={12} cy={12} r={4.25} />
  </Brand>
);

/** Night: a crescent with one star, the peg. */
export const NightIcon: Brandish = (p) => (
  <Brand {...p}>
    <path d="M19.5 14.25A8.25 8.25 0 1 1 9.75 4.5 6.75 6.75 0 0 0 19.5 14.25Z" />
    <Peg cx={17.25} cy={5.25} r={1.75} />
  </Brand>
);

/** Command palette: a magnifier with a crosshair; the peg is its centre. */
export const CommandIcon: Brandish = (p) => (
  <Brand {...p}>
    <circle cx={10.5} cy={10.5} r={6.75} />
    <path d="M15.75 15.75 21 21M10.5 5.25V7.5M10.5 13.5V15.75M5.25 10.5H7.5M13.5 10.5H15.75" />
    <Peg cx={10.5} cy={10.5} r={1.25} />
  </Brand>
);

/** The Lotline mark: an irregular parcel with a solid survey peg on its top-right corner. `peg` paints it
 * (survey-tape orange in the favicon and app icons; quiet ink inside the app). */
export function LogoMark({
  size = 24,
  className = '',
  draw = false,
  peg = 'currentColor',
}: {
  size?: number;
  className?: string;
  draw?: boolean;
  peg?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`logo-mark ${draw ? 'logo-draw' : ''} ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <path
        className="logo-outline"
        d="M3.75 6.75 17.25 3.75 20.25 18.75 5.25 20.25Z"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="miter"
        strokeMiterlimit={8}
        pathLength={1}
      />
      <g className="logo-peg">
        <circle cx={17.25} cy={4.5} r={3.25} fill={peg} stroke="currentColor" strokeWidth={1.2} />
      </g>
    </svg>
  );
}

/** The one way to show a Lucide utility icon: thin square-capped strokes, never decoration. */
export function Icon({ icon: Glyph, size = 18, ...rest }: { icon: LucideIcon; size?: number } & Omit<LucideProps, 'ref'>) {
  return (
    <Glyph
      size={size}
      strokeWidth={1.5}
      absoluteStrokeWidth
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...rest}
    />
  );
}
