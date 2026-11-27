import { LayoutList } from 'lucide-react';
import { lazy, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CopyLink } from '../components/CopyLink';
import { FilterBar } from '../components/filters/FilterBar';
import { KpiStrip } from '../components/KpiStrip';
import { LazyMount } from '../components/LazyMount';
import { PageHeader } from '../components/PageHeader';
import { PostcodeNote } from '../components/PostcodeNote';
import { ViewTable } from '../components/ViewTable';
import { useData } from '../hooks/useData';
import { useFilteredView, useFilters } from '../hooks/useFilters';
import { useTitle } from '../hooks/useTitle';
import { describeFilters, type Brush } from '../lib/filters';
import { kpis } from '../lib/insights';

const PriceLadderCard = lazy(() => import('../components/charts/PriceLadderCard'));
const SegmentDonut = lazy(() => import('../components/charts/SegmentDonut'));
const ScatterCard = lazy(() => import('../components/charts/ScatterCard'));
const RatioCard = lazy(() => import('../components/charts/RatioCard'));
const AreaCard = lazy(() => import('../components/charts/AreaCard'));
const PairCard = lazy(() => import('../components/charts/PairCard'));
const ReliabilityCard = lazy(() => import('../components/charts/ReliabilityCard'));
const TopListsCard = lazy(() => import('../components/charts/TopListsCard'));

export default function Insights() {
  const { meta, suburbs } = useData();
  const { filters, change, reset } = useFilters();
  const shared = useFilteredView(filters);
  const { view, applied } = shared;
  const [params] = useSearchParams();
  const figures = useMemo(() => kpis(view, suburbs, meta), [view, suburbs, meta]);
  const onBrush = useCallback((brush: Brush | null) => change({ brush }), [change]);
  useTitle('Insights');

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5">
      <PageHeader
        title="Market overview"
        subtitle={describeFilters(filters, meta)}
        actions={
          <>
            <CopyLink />
            <Link to={{ pathname: '/', search: params.toString() }} className="btn btn-primary">
              <LayoutList size={16} aria-hidden="true" /> Open in Finder
            </Link>
          </>
        }
      />
      <FilterBar filters={filters} change={change} reset={reset} shared={shared} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
        <KpiStrip kpis={figures} />
        <PostcodeNote className="px-1" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <LazyMount height={420}>
          <PriceLadderCard view={view} filters={applied} />
        </LazyMount>
        <LazyMount height={420}>
          <SegmentDonut view={view} filters={applied} change={change} index={1} />
        </LazyMount>
      </div>
      <LazyMount height={560}>
        <ScatterCard view={view} filters={applied} onBrush={onBrush} />
      </LazyMount>
      <ViewTable view={view} filters={applied} />
      <LazyMount height={520}>
        <RatioCard view={view} />
      </LazyMount>
      <LazyMount height={560}>
        <AreaCard view={view} filters={applied} change={change} />
      </LazyMount>
      <LazyMount height={560}>
        <PairCard view={view} filters={applied} />
      </LazyMount>
      <LazyMount height={420}>
        <ReliabilityCard view={view} />
      </LazyMount>
      <section aria-labelledby="tops-title" className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <h2 id="tops-title" className="px-1">
          Top lists
        </h2>
        <LazyMount height={520}>
          <TopListsCard view={view} filters={applied} />
        </LazyMount>
      </section>
    </div>
  );
}
