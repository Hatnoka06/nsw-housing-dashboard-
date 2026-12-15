// The Finder's lists for the current view and budget: ranked within budget, ranked stretch,
// and listed-but-not-ranked. Shared by the Finder and its hero.
import { useMemo } from 'react';
import { activeWeights } from '../lib/finderParams';
import type { Filters } from '../lib/filters';
import { finderLists, scoreRows } from '../lib/score';
import type { Meta } from '../types/data';
import type { SharedView } from './useFilters';

export function useFinderLists(view: SharedView['view'], applied: Filters, meta: Meta) {
  const weights = useMemo(() => activeWeights(applied), [applied]);
  const lists = useMemo(() => {
    const matches = finderLists(view, applied.budget, meta);
    const within = scoreRows(matches.within, weights, meta);
    const stretch = scoreRows(matches.stretch, weights, meta);
    const unranked = [...matches.unranked, ...within.unscored].sort(
      (a, b) => a.suburb.localeCompare(b.suburb) || a.segment.localeCompare(b.segment),
    );
    // The ladder's own counts (before scoring), so the narrator quotes what the ladder shows.
    return { within: within.ranked, stretch: stretch.ranked, unranked, fit: matches.within, reach: matches.stretch };
  }, [view, applied.budget, meta, weights]);
  return { weights, lists };
}
