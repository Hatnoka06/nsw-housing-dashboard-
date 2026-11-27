import { LazyMotion, MotionConfig } from 'framer-motion';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { Layout } from './components/Layout';
import { DataProvider } from './hooks/useData';
import { buildDataset, DataError, loadDataset, type Dataset } from './lib/loadData';
import type { Meta } from './types/data';

const Finder = lazy(() => import('./pages/Finder'));
const Insights = lazy(() => import('./pages/Insights'));
const MapPage = lazy(() => import('./pages/MapPage'));
const SuburbDetail = lazy(() => import('./pages/SuburbDetail'));
const Compare = lazy(() => import('./pages/Compare'));
const Shortlist = lazy(() => import('./pages/Shortlist'));
const RentVsBuy = lazy(() => import('./pages/RentVsBuy'));
const Method = lazy(() => import('./pages/Method'));
const NotFound = lazy(() => import('./pages/NotFound'));

/** The same words as the placeholder in index.html, so the first paint does not jump. */
const Loading = ({ text }: { text: string }) => (
  <div className="glass card min-h-[70vh]" role="status">
    <h1>NSW Housing Dashboard</h1>
    <p className="mt-2 max-w-2xl text-muted">
      Screen New South Wales suburbs by budget and goal, with price, rent, gross yield, resale gains and the evidence behind
      each number. Screening tool only, not financial advice.
    </p>
    <p className="mt-4 text-muted">{text}</p>
  </div>
);

export function LoadError({ error }: { error: DataError }) {
  return (
    <div className="glass card" role="alert">
      <h1>The data could not be loaded</h1>
      <p className="mt-2">{error.message}</p>
      <ul className="mt-3 list-disc pl-5 font-mono text-sm">
        {error.details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Nothing is shown rather than showing figures that may be wrong.</p>
    </div>
  );
}

const motionFeatures = () => import('./lib/motionFeatures').then((m) => m.default);

// One load per page view, shared even if React mounts the component twice.
let request: Promise<Dataset> | null = null;

/** What main.tsx fetched before the first render. */
export interface Initial {
  meta: Meta;
  Method: ComponentType;
}

export default function App({ initial }: { initial?: Initial }) {
  const [meta, setMeta] = useState<Meta | null>(initial?.meta ?? null);
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState<DataError | null>(null);
  const { pathname } = useLocation();
  // The method page needs only meta.json, so the large file waits until something asks.
  const isMethod = pathname.replace(/\/+$/, '') === '/method';
  const [wanted, setWanted] = useState(() => !isMethod || !initial);
  const want = useCallback(() => setWanted(true), []);

  useEffect(() => {
    if (!isMethod) want();
  }, [isMethod, want]);

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    request ??= loadDataset(import.meta.env.BASE_URL, (m) => live && setMeta(m));
    request.then(
      (d) => {
        if (!live) return;
        setMeta(d.meta);
        setData(d);
      },
      (e: unknown) => {
        console.error(e);
        if (live) setError(e instanceof DataError ? e : new DataError('Something went wrong while reading the data.', [String(e)]));
      },
    );
    return () => {
      live = false;
    };
  }, [wanted]);

  const metaOnly = useMemo(() => (meta ? buildDataset(meta, []) : null), [meta]);
  // The same tree with or without suburbs, so the method page is never rebuilt.
  const view = data ?? (isMethod ? metaOnly : null);
  const MethodPage = initial?.Method ?? Method;

  return (
    <LazyMotion features={motionFeatures} strict>
    <MotionConfig reducedMotion="user">
      <Layout meta={meta} suburbs={data?.suburbs} onNeedSuburbs={isMethod && !error ? want : undefined}>
        {error && !(isMethod && meta) ? (
          <LoadError error={error} />
        ) : view ? (
          <DataProvider value={view}>
            <Suspense fallback={<Loading text="Loading page…" />}>
              <Routes>
                <Route path="/" element={<Finder />} />
                <Route path="/insights" element={<Insights />} />
                <Route path="/map" element={<MapPage />} />
                <Route path="/suburb/:id" element={<SuburbDetail />} />
                <Route path="/compare" element={<Compare />} />
                <Route path="/shortlist" element={<Shortlist />} />
                <Route path="/rent-vs-buy" element={<RentVsBuy />} />
                <Route path="/method" element={<MethodPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </DataProvider>
        ) : (
          <Loading text="Loading suburb data…" />
        )}
      </Layout>
    </MotionConfig>
    </LazyMotion>
  );
}
