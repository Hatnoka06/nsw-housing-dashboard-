import type { ReactNode } from 'react';
import { useData } from '../hooks/useData';
import { TitleBlock, type Cell } from './TitleBlock';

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
  return (
    <TitleBlock title={title} subtitle={subtitle} actions={actions} cells={cells} meta={meta} kicker={kicker}>
      {children}
    </TitleBlock>
  );
}
