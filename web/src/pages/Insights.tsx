import { LayoutList } from 'lucide-react';
import { lazy, Suspense, useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EXPLORE_ENABLED } from '../lib/features';
import { CopyLink } from '../components/CopyLink';
import { FilterBar } from '../components/filters/FilterBar';
import { KpiStrip } from '../components/KpiStrip';
import { Chapter } from '../components/Chapter';
import { LazyMount } from '../components/LazyMount';
import { PageHeader } from '../components/PageHeader';
import { PostcodeNote } from '../components/PostcodeNote';
import { ViewTable } from '../components/ViewTable';
import { useCurrentSuburb } from '../hooks/useCurrentSuburb';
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
const AtlasStory = lazy(() => import('../components/atlas/AtlasStory'));
const ZoomStory = lazy(() => import('../components/map/ZoomStory'));
const IsolinesCard = lazy(() => import('../components/charts/IsolinesCard'));
const FunnelCard = lazy(() => import('../components/charts/FunnelCard'));
const DecayCard = lazy(() => import('../components/charts/DecayCard'));
const FrontierCard = lazy(() => import('../components/charts/FrontierCard'));

export default function Insights() {
  const { meta, suburbs, byId, hasLocations } = useData();
  const [currentId] = useCurrentSuburb();
  const current = currentId ? (byId.get(currentId) ?? null) : null;
  const { filters, change, reset } = useFilters();
  const shared = useFilteredView(filters);
  const { view, applied } = shared;
  const [params] = useSearchParams();
  const figures = useMemo(() => kpis(view, suburbs, meta), [view, suburbs, meta]);
  const onBrush = useCallback((brush: Brush | null) => change({ brush }), [change]);
  const lit = useMemo(() => new Set(view.rows.map((r) => r.id)), [view.rows]);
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
      <Suspense fallback={<div className="atlas-wait chapter on-field" style={{ minHeight: 560 }} aria-hidden="true" />}>
        <AtlasStory rows={suburbs} lit={lit} meta={meta} current={current} />
      </Suspense>
      {hasLocations && (
        <Suspense fallback={<div className="chapter" style={{ minHeight: 560 }} aria-hidden="true" />}>
          <ZoomStory all={suburbs} lit={lit} meta={meta} current={current} />
        </Suspense>
      )}
      {EXPLORE_ENABLED && hasLocations && (
        <p className="px-1 text-sm">
          <Link to="/explore" className="link tap">
            See every suburb's plate on one wall
          </Link>
        </p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
        <KpiStrip kpis={figures} />
        <PostcodeNote className="px-1" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <LazyMount height={[570, 620]}>
          <PriceLadderCard view={view} filters={applied} />
        </LazyMount>
        <LazyMount height={[650, 630]}>
          <SegmentDonut view={view} filters={applied} change={change} />
        </LazyMount>
      </div>
      <LazyMount height={[820, 870]}>
        <ScatterCard view={view} filters={applied} onBrush={onBrush} />
      </LazyMount>
      <ViewTable view={view} filters={applied} />
      <LazyMount height={[1700, 640]}>
        <RatioCard view={view} />
      </LazyMount>
      <LazyMount height={[1100, 790]}>
        <AreaCard view={view} filters={applied} change={change} />
      </LazyMount>
      <LazyMount height={[1630, 830]}>
        <PairCard view={view} filters={applied} />
      </LazyMount>
      <LazyMount height={[760, 560]}>
        <ReliabilityCard view={view} />
      </LazyMount>
      <Chapter id="analysis" mark="Analysis" title="Four ways to read the market" note="Derived charts are marked: each formula and its limits are on the Method page.">
        <div className="analysis-grid">
          <div className="span-8">
            <LazyMount height={[630, 654]}>
              <IsolinesCard view={view} />
            </LazyMount>
          </div>
          <div className="span-4">
            <LazyMount height={[630, 640]}>
              <FrontierCard view={view} filters={applied} />
            </LazyMount>
          </div>
          <div className="span-4">
            <LazyMount height={[670, 680]}>
              <FunnelCard view={view} />
            </LazyMount>
          </div>
          <div className="span-8">
            <LazyMount height={[810, 549]}>
              <DecayCard view={view} />
            </LazyMount>
          </div>
        </div>
      </Chapter>
      <section aria-labelledby="tops-title" className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <h2 id="tops-title" className="px-1">
          Top lists
        </h2>
        <LazyMount height={[2880, 1030]}>
          <TopListsCard view={view} filters={applied} />
        </LazyMount>
      </section>
    </div>
  );
}
