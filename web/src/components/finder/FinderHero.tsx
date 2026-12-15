// The Finder's hero (design escalation §5): one harbour-field chapter with the question in mega
// type, the scale-ruler budget inside it and the NSW atlas lighting up behind as you drag.
// Chosen in the design lab (docs/design-lab/, DECISIONS D33) over a paper split and a photo-led hero.
import { useMemo, type ReactNode } from "react";
import { FINDER_QUESTION } from "../../lib/constants";
import { useCurrentSuburb } from "../../hooks/useCurrentSuburb";
import { useData } from "../../hooks/useData";
import type { Filters } from "../../lib/filters";
import { formatInt, formatPrice } from "../../lib/format";
import type { ScoredRow } from "../../lib/score";
import type { Suburb } from "../../types/data";
import { RulerBudget } from "../filters/RulerBudget";
import { NswDots } from "../map/NswDots";
import { ContactSheet } from "./ContactSheet";

interface Props {
  filters: Filters;
  change: (p: Partial<Filters>) => void;
  /** Rows that fit the budget (before scoring), lit on the atlas. */
  fit: Suburb[];
  stretch: number;
  /** Ranked within budget, for the contact sheet. */
  top: ScoredRow[];
  actions?: ReactNode;
  /** The filters in words and the yield caveat. */
  note?: string;
}

const QUESTION = FINDER_QUESTION;

export function FinderHero({
  filters,
  change,
  fit,
  stretch,
  top,
  actions,
  note,
}: Props) {
  const { suburbs } = useData();
  const [current] = useCurrentSuburb();
  const lit = useMemo(() => new Set(fit.map((r) => r.id)), [fit]);
  const budget = filters.budget;
  const count = fit.length;
  const sentence =
    budget === null
      ? `${formatInt(count)} suburbs with enough sales, any budget`
      : `${formatInt(count)} suburbs fit ${formatPrice(budget)} · ${formatInt(stretch)} more a stretch`;
  return (
    <>
      <section className="fh fh-b chapter on-field" aria-labelledby="fh-q">
        {/* The atlas is a picture of the count stated in words below. */}
        <div className="fh-b-map" aria-hidden="true">
          <NswDots
            rows={suburbs}
            lit={lit}
            currentId={current}
            aspect={0.82}
            summary=""
          />
        </div>
        <p className="sheet-mark">Sheet 1 / 8 · Finder</p>
        <h1 id="fh-q" className="chapter-q ink-bleed fh-b-q">
          {QUESTION}
        </h1>
        <p className="fh-sentence code" aria-live="polite">
          {sentence}
        </p>
        <div className="fh-b-ruler">
          <RulerBudget
            value={budget}
            onChange={(b) => change({ budget: b })}
            count={count}
            countLabel="fit"
            label="Budget, logarithmic scale"
            onField
          />
        </div>
        {note && <p className="fh-note">{note}</p>}
        {actions && <div className="fh-actions no-print">{actions}</div>}
      </section>
      <ContactSheet rows={top.slice(0, 10)} />
    </>
  );
}
