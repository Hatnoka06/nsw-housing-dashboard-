// The budget as a scale ruler (design escalation §4): the same logarithmic range input as before,
// drawn as a drafting rule with an ink tick every $100k, longer ticks every $500k and labelled
// majors, the handle a loud survey peg and the live count riding above it in mono. The native
// input stays underneath for keyboard, touch and screen readers.
import { useWidth } from '../../hooks/useSize';
import { BUDGET_MAX, BUDGET_MIN, priceToSlider, sliderToPrice, SLIDER_STEPS } from '../../lib/filters';
import { formatAud, formatInt, formatPrice } from '../../lib/format';

const INSET = 12;
const MAJORS = [300_000, 500_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000];
const t = (p: number) => Math.log(p / BUDGET_MIN) / Math.log(BUDGET_MAX / BUDGET_MIN);

export function RulerBudget({
  value,
  onChange,
  count,
  countLabel = 'fit',
  label = 'Budget, logarithmic scale',
  onField = false,
}: {
  value: number | null;
  onChange: (v: number) => void;
  /** Suburbs within the budget, shown riding on the handle. */
  count?: number;
  countLabel?: string;
  label?: string;
  onField?: boolean;
}) {
  const [box, width] = useWidth();
  const price = value ?? BUDGET_MAX;
  const track = Math.max(0, width - 2 * INSET);
  const x = INSET + t(price) * track;
  let ticks = '';
  let mids = '';
  for (let p = 400_000; p < BUDGET_MAX; p += 100_000) {
    const tx = (INSET + t(p) * track).toFixed(1);
    if (p % 500_000 === 0) mids += `M${tx} 0v14`;
    else ticks += `M${tx} 0v7`;
  }
  return (
    <div ref={box} className={`ruler ${onField ? 'ruler-on-field' : ''}`}>
      {width > 0 && count !== undefined && (
        <output className="ruler-count code" style={{ left: Math.min(width - 4, Math.max(4, x)) }} aria-live="polite">
          {formatPrice(price)} · {formatInt(count)} {countLabel}
        </output>
      )}
      <input
        type="range"
        className="ruler-input"
        min={0}
        max={SLIDER_STEPS}
        step={5}
        value={priceToSlider(price)}
        aria-label={label}
        aria-valuetext={formatAud(price)}
        onChange={(e) => onChange(sliderToPrice(Number(e.target.value)))}
      />
      {width > 0 && (
        <svg className="ruler-scale" width={width} height={34} aria-hidden="true">
          <line x1={INSET} x2={width - INSET} y1={0.5} y2={0.5} />
          <line x1={INSET} x2={x} y1={1.5} y2={1.5} className="ruler-fill" />
          <path d={ticks} />
          <path d={mids} />
          {MAJORS.map((p, i) => {
            const mx = INSET + t(p) * track;
            // A label too close to the one before it keeps only its tick.
            const prev = i > 0 ? INSET + t(MAJORS[i - 1]!) * track : -Infinity;
            const next = i < MAJORS.length - 1 ? INSET + t(MAJORS[i + 1]!) * track : Infinity;
            const keep = i === 0 || i === MAJORS.length - 1 || (mx - prev > 44 && next - mx > 34);
            return (
              <g key={p}>
                <line x1={mx} x2={mx} y1={0} y2={18} />
                {keep && (
                  <text x={mx} y={30} textAnchor={p === BUDGET_MIN ? 'start' : p === BUDGET_MAX ? 'end' : 'middle'}>
                    {p >= 1_000_000 ? `$${p / 1_000_000}M` : `$${p / 1000}k`}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
