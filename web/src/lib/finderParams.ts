// The Finder keeps its filters (shared with other pages) plus its table state in the URL.
import { parseFilters, writeFilters, type Filters } from './filters';
import { DEFAULT_DIR, GOAL_WEIGHTS, SORT_KEYS, type SortDir, type SortKey, type Weights } from './score';

export interface TableState {
  sort: SortKey;
  dir: SortDir;
  page: number;
  stretchPage: number;
  unrankedPage: number;
}

export type FinderState = Filters & TableState;

export const DEFAULT_TABLE: TableState = { sort: 'score', dir: 'desc', page: 1, stretchPage: 1, unrankedPage: 1 };

export const TABLE_KEYS = ['sort', 'dir', 'page', 'sp', 'up'] as const;

export function activeWeights(state: Pick<Filters, 'goal' | 'custom'>): Weights {
  return state.goal === 'custom' ? state.custom : GOAL_WEIGHTS[state.goal];
}

function pageNumber(value: string | null): number {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function parseTableState(params: URLSearchParams): TableState {
  const rawSort = params.get('sort') as SortKey;
  const sort = SORT_KEYS.includes(rawSort) ? rawSort : DEFAULT_TABLE.sort;
  const dir = params.get('dir');
  return {
    sort,
    dir: dir === 'asc' || dir === 'desc' ? dir : DEFAULT_DIR[sort],
    page: pageNumber(params.get('page')),
    stretchPage: pageNumber(params.get('sp')),
    unrankedPage: pageNumber(params.get('up')),
  };
}

export function writeTableState(state: TableState, base: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(base);
  for (const key of TABLE_KEYS) p.delete(key);
  if (state.sort !== DEFAULT_TABLE.sort) p.set('sort', state.sort);
  if (state.dir !== DEFAULT_DIR[state.sort]) p.set('dir', state.dir);
  if (state.page > 1) p.set('page', String(state.page));
  if (state.stretchPage > 1) p.set('sp', String(state.stretchPage));
  if (state.unrankedPage > 1) p.set('up', String(state.unrankedPage));
  return p;
}

export function parseFinderParams(params: URLSearchParams): FinderState {
  return { ...parseFilters(params), ...parseTableState(params) };
}

export function toFinderParams(state: FinderState): URLSearchParams {
  return writeTableState(state, writeFilters(state));
}
