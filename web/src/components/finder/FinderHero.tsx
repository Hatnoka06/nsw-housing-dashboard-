// The Finder's hero: one harbour-field chapter with the question, the count as the one dominant
// figure, the scale-ruler budget and the NSW atlas lighting up behind as you drag. Kept short, so the
// contact sheet's photographs are on the first screen (D67).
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
import { FinderIntro } from "./FinderIntro";
import { ContactSheet } from "./ContactSheet";

interface Props {
  filters: Filters;
  change: (p: Partial<Filters>) => void;
  /** Rows that fit the budget (before scoring), lit on the atlas. */
  fit: Suburb[];
  stretch: number;
  /** Every row ranked within budget; the contact sheet picks from these. */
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
  const rest =
    budget === null
      ? "suburbs with enough sales, any budget"
      : `suburbs fit ${formatPrice(budget)} · ${formatInt(stretch)} more a stretch`;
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
        <h1 id="fh-q" className="chapter-q fh-b-q">
          {QUESTION}
        </h1>
        <p className="fh-count" aria-live="polite">
          <span className="mega">{formatInt(count)}</span>{" "}
          <span className="fh-count-rest">{rest}</span>
        </p>
        <div className="fh-b-ruler">
          <RulerBudget
            value={budget}
            onChange={(b) => change({ budget: b })}
            label="Budget, logarithmic scale"
            onField
          />
        </div>
        <FinderIntro />
      </section>
      <ContactSheet rows={top} />
      {(note || actions) && (
        <div className="fh-foot">
          {note && <p className="fh-note">{note}</p>}
          {actions && <div className="fh-actions no-print">{actions}</div>}
        </div>
      )}
    </>
  );
}
