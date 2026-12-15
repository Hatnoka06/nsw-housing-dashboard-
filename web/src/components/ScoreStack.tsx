// The Finder score as a stacked bar of its weighted parts. The bar is 100 units wide and split
// into one slot per weighted measure (slot width = weight); each slot fills to the row's
// percentile on that measure. A missing measure leaves its slot empty and dotted, and the
// number beside it is the score over the measures that exist (as scored in lib/score.ts).
import { COMPONENTS, type Component, type ScoredRow, type Weights } from '../lib/score';

export const SCORE_LABEL: Record<Component, string> = { affordability: 'Affordability', yield: 'Gross yield', growth: 'Resale gain' };
/** Three ink lightnesses, not hues: the score is one quantity in three parts. */
export const SCORE_INK: Record<Component, string> = { affordability: 'var(--text)', yield: 'var(--muted)', growth: 'var(--low)' };

const W = 120;
const H = 10;
const GAP = 2;

export function ScoreStack({ item, weights }: { item: ScoredRow; weights: Weights }) {
  const total = COMPONENTS.reduce((a, c) => a + Math.max(0, weights[c]), 0) || 1;
  const usable = W - GAP * (COMPONENTS.filter((c) => weights[c] > 0).length - 1);
  let x = 0;
  const said = COMPONENTS.filter((c) => weights[c] > 0)
    .map((c) => `${SCORE_LABEL[c]} ${item.parts[c] === null ? 'no data' : `percentile ${Math.round(item.parts[c]!)}`}, weight ${weights[c]}%`)
    .join('; ');
  return (
    <div className="score-stack">
      <span className="figure score-number">{Math.round(item.score)}</span>
      <svg width={W} height={H} role="img" aria-label={`Score ${Math.round(item.score)} of 100. ${said}.`}>
        {COMPONENTS.map((c) => {
          if (weights[c] <= 0) return null;
          const slot = (weights[c] / total) * usable;
          const p = item.parts[c];
          const at = x;
          x += slot + GAP;
          if (p === null) {
            return (
              <rect key={c} x={at + 0.5} y={0.5} width={Math.max(0, slot - 1)} height={H - 1} fill="none" stroke="var(--low)" strokeDasharray="1.5 2" />
            );
          }
          return (
            <g key={c}>
              <line x1={at} x2={at + slot} y1={H - 0.5} y2={H - 0.5} stroke="var(--line-strong)" />
              <rect x={at} y={0} width={Math.max(1, (p / 100) * slot)} height={H} fill={SCORE_INK[c]} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** The key for the score bars, shown once above a results list. */
export function ScoreKey({ weights }: { weights: Weights }) {
  return (
    <ul className="legend text-sm" aria-label="Score bar key">
      {COMPONENTS.filter((c) => weights[c] > 0).map((c) => (
        <li key={c}>
          <svg width={14} height={10} aria-hidden="true">
            <rect width={14} height={10} fill={SCORE_INK[c]} />
          </svg>
          {SCORE_LABEL[c]} <span className="code text-muted">{weights[c]}%</span>
        </li>
      ))}
      <li>
        <svg width={14} height={10} aria-hidden="true">
          <rect x={0.5} y={0.5} width={13} height={9} fill="none" stroke="var(--low)" strokeDasharray="1.5 2" />
        </svg>
        No data for that part
      </li>
    </ul>
  );
}
