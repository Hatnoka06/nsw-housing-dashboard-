import { COMPONENTS, type Component, type ScoredRow, type Weights } from '../lib/score';

const SHORT: Record<Component, string> = { affordability: 'Afford', yield: 'Yield', growth: 'Gain' };

/** The score and the three percentile ranks it is built from. */
export function ScoreBars({ item, weights }: { item: ScoredRow; weights: Weights }) {
  return (
    <div className="w-36">
      <div className="text-lg leading-tight font-bold tabular-nums">
        {Math.round(item.score)}
        <span className="ml-1 text-xs font-normal text-muted">/ 100</span>
      </div>
      <ul aria-label="Score parts, percentile rank within these results">
        {COMPONENTS.map((c) => {
          const p = item.parts[c];
          return (
            <li
              key={c}
              className={`grid grid-cols-[2.7rem_1fr_2.2rem] items-center gap-1 text-[0.7rem] ${weights[c] === 0 ? 'text-muted' : ''}`}
              title={`${SHORT[c]}: ${p === null ? 'no data' : `percentile ${Math.round(p)}`}, weight ${weights[c]}%`}
            >
              <span>{SHORT[c]}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${p ?? 0}%`, opacity: weights[c] === 0 ? 0.4 : 1 }} />
              </span>
              <span className="text-right tabular-nums">{p === null ? '–' : Math.round(p)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
