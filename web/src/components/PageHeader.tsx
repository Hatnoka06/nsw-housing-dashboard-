import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useData } from '../hooks/useData';
import type { DrawingName } from '../lib/illustrations';
import { TitleBlock, type Cell } from './TitleBlock';

/** The sketchbook's sheets, in the order of the journey; each tab's plate has its own drawing. */
import { EXPLORE_ENABLED } from '../lib/features';

const SHEETS: [prefix: string, art: DrawingName][] = [
  ['/insights', 'terraces'],
  ['/map', 'coast'],
  ['/compare', 'bungalow'],
  ['/shortlist', 'eucalypt'],
  ['/rent-vs-buy', 'units'],
  ['/method', 'coast'],
  ['/case-study', 'harbour'],
  // The wall is a sheet only while its flag is on, so the count never names a page you can't reach.
  ...(EXPLORE_ENABLED ? [['/explore', 'eucalypt'] as [string, DrawingName]] : []),
];

export function sheetFor(pathname: string): { sheet: string; art: DrawingName } {
  const i = SHEETS.findIndex(([p]) => pathname.startsWith(p));
  const n = SHEETS.length + 1;
  return i < 0 ? { sheet: `Sheet 1 / ${n}`, art: 'harbour' } : { sheet: `Sheet ${i + 2} / ${n}`, art: SHEETS[i]![1] };
}

/** A page's title block, with the data window in it. */
export function PageHeader({
  title,
  subtitle,
  actions,
  cells,
  kicker,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  cells?: Cell[];
  kicker?: ReactNode;
  children?: ReactNode;
}) {
  const { meta } = useData();
  const { sheet, art } = sheetFor(useLocation().pathname);
  return (
    <TitleBlock title={title} subtitle={subtitle} actions={actions} cells={cells} meta={meta} kicker={kicker} sheet={sheet} art={art}>
      {children}
    </TitleBlock>
  );
}
