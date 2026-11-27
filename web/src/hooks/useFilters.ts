import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { applyFilters, DEFAULT_FILTERS, parseFilters, writeFilters, type FilteredView, type Filters } from '../lib/filters';
import { TABLE_KEYS } from '../lib/finderParams';
import type { Amenities } from '../types/data';
import { useAmenities } from './useAmenities';
import { useData } from './useData';

export const FILTER_DEBOUNCE_MS = 150;

/** The shared filters, stored in the query string. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const change = useCallback(
    (patch: Partial<Filters>) => {
      setParams(
        (current) => {
          const next = writeFilters({ ...parseFilters(current), ...patch }, current);
          // A new search starts on the first page.
          for (const key of TABLE_KEYS) if (key !== 'sort' && key !== 'dir') next.delete(key);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const reset = useCallback(() => change(DEFAULT_FILTERS), [change]);
  return { filters, change, reset };
}

function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

export interface SharedView {
  /** The filters the view was built from (a moment behind the controls). */
  applied: Filters;
  view: FilteredView;
  amenities: Amenities | null;
}

/** One filtered set per change, shared by everything on the page. */
export function useFilteredView(filters: Filters): SharedView {
  const { suburbs, meta } = useData();
  // Compare by content, so paging or sorting does not recompute the set.
  const key = useDebounced(writeFilters(filters).toString(), FILTER_DEBOUNCE_MS);
  const applied = useMemo(() => parseFilters(new URLSearchParams(key)), [key]);
  const { data: amenities } = useAmenities(applied.nearStation !== null);
  const view = useMemo(
    () => applyFilters(suburbs, applied, meta, amenities?.stations),
    [suburbs, applied, meta, amenities],
  );
  return { applied, view, amenities };
}
