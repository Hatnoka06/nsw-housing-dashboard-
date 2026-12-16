// A two-step start for a first visit: budget, then goal. It never blocks the page, can be
// skipped, and any change made with the filter bar counts as done.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import type { Filters } from '../lib/filters';
import { formatPrice } from '../lib/format';
import { KEYS, read, write } from '../lib/savedState';
import { GOAL_WEIGHTS, type Goal, type Weights } from '../lib/score';

const BUDGETS = [600_000, 900_000, 1_200_000, 1_500_000, 2_000_000, 3_000_000];
const weights = (w: Weights) => `Affordability ${w.affordability}%, gross yield ${w.yield}%, resale gain ${w.growth}%`;
const GOALS: [Goal, string, string][] = [
  ['live', 'Live in it', weights(GOAL_WEIGHTS.live)],
  ['invest', 'Invest', weights(GOAL_WEIGHTS.invest)],
  ['custom', 'Custom', 'Set the weights yourself'],
];

/** Shown only on a bare first visit to the Finder. */
function useFirstVisit(): [boolean, () => void] {
  const { pathname, search } = useLocation();
  const [show, setShow] = useState(() => pathname === '/' && search === '' && read(KEYS.onboarded) !== true);
  return [
    show,
    () => {
      write(KEYS.onboarded, true);
      setShow(false);
    },
  ];
}

export function Onboarding({ filters, change }: { filters: Filters; change: (p: Partial<Filters>) => void }) {
  const [show, done] = useFirstVisit();
  const [step, setStep] = useState<1 | 2>(1);
  const own = useRef(false);
  const seen = useRef(filters);
  // A change that did not come from this strip means the visitor has found the filters.
  useEffect(() => {
    if (seen.current === filters) return;
    seen.current = filters;
    if (own.current) own.current = false;
    else if (show) done();
  }, [filters, show, done]);
  if (!show) return null;
  const pick = (patch: Partial<Filters>) => {
    own.current = true;
    change(patch);
  };
  return (
    <section className="onboard no-print" aria-labelledby="onboard-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="onboard-title" className="text-base">
          <span className="code text-muted">{step} of 2 </span>
          {step === 1 ? 'What is the most you could pay?' : 'What is the place for?'}
        </h2>
        <button type="button" className="btn btn-ghost" onClick={done}>
          Skip
        </button>
      </div>
      {step === 1 ? (
        <div className="chip-row" role="group" aria-label="Budget">
          {BUDGETS.map((b) => (
            <button
              key={b}
              type="button"
              className="choice"
              aria-pressed={filters.budget === b}
              onClick={() => {
                pick({ budget: b });
                setStep(2);
              }}
            >
              <span>{formatPrice(b)}</span>
            </button>
          ))}
          <button type="button" className="choice" onClick={() => setStep(2)}>
            <span>Keep {filters.budget === null ? 'any budget' : formatPrice(filters.budget)}</span>
          </button>
        </div>
      ) : (
        <div className="chip-row" role="group" aria-label="Goal">
          {GOALS.map(([goal, label, hint]) => (
            <button
              key={goal}
              type="button"
              className="choice"
              title={hint}
              aria-description={hint}
              aria-pressed={filters.goal === goal}
              onClick={() => {
                pick({ goal });
                done();
              }}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
      {step === 2 && (
        <p className="text-sm text-muted">
          {GOALS.slice(0, 2).map(([goal, label, hint]) => (
            <span key={goal} className="block">
              {label}: {hint.toLowerCase()}
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
