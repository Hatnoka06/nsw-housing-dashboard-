import { LazyMotion, MotionConfig } from "framer-motion";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react";
import { Route, Routes, useLocation } from "react-router";
import { Layout } from "./components/Layout";
import { InkPreloader } from "./components/InkPreloader";
import { EXPLORE_ENABLED } from "./lib/features";
import { FINDER_QUESTION } from "./lib/constants";
import { TitleBlock } from "./components/TitleBlock";
import { DataProvider } from "./hooks/useData";
import {
  buildDataset,
  DataError,
  loadDataset,
  type Dataset,
} from "./lib/loadData";
import { useMotionOffSetting } from "./lib/motion";
import { onNeedSuburbs } from "./lib/needSuburbs";
import type { Meta } from "./types/data";

const Finder = lazy(() => import("./pages/Finder"));
const Insights = lazy(() => import("./pages/Insights"));
const MapPage = lazy(() => import("./pages/MapPage"));
const SuburbDetail = lazy(() => import("./pages/SuburbDetail"));
const Compare = lazy(() => import("./pages/Compare"));
const Shortlist = lazy(() => import("./pages/Shortlist"));
const RentVsBuy = lazy(() => import("./pages/RentVsBuy"));
const Method = lazy(() => import("./pages/Method"));
const NotFound = lazy(() => import("./pages/NotFound"));
const CaseStudy = lazy(() => import("./pages/CaseStudy"));
const Explore = lazy(() => import("./pages/Explore"));

/** The same words as the placeholder in index.html, with the real counts once meta.json is in. */
const Loading = ({
  text,
  meta,
  pathname,
}: {
  text: string;
  meta?: Meta | null;
  pathname?: string;
}) =>
  // On the Finder the loading screen is the hero's own field and question, so the first paint is the
  // page's largest text in its final place and nothing moves when the data arrives.
  pathname === "/" ? (
    <div role="status" className="grid gap-4">
      <section className="fh fh-b chapter on-field">
        <p className="sheet-mark">Sheet 1 / 8 · Finder</p>
        <h1 className="chapter-q ink-bleed fh-b-q">{FINDER_QUESTION}</h1>
        <p className="fh-sentence code">{text}</p>
      </section>
    </div>
  ) : (
    <div role="status" className="grid gap-4">
      <TitleBlock
        title="Which NSW suburbs fit your budget?"
        meta={meta}
        cells={
          meta
            ? [
                {
                  label: "Suburbs",
                  value: meta.counts.rows.toLocaleString("en-AU"),
                },
              ]
            : []
        }
        subtitle={
          <p>
            Screen New South Wales suburbs by budget and goal, with price, rent,
            gross yield before costs, resale gains and the number of sales
            behind each figure. Screening tool only, not financial advice.
          </p>
        }
      />
      <p className="code text-muted">{text}</p>
    </div>
  );

export function LoadError({ error }: { error: DataError }) {
  return (
    <div role="alert" className="grid gap-4">
      <TitleBlock
        title="The data could not be loaded"
        subtitle={<p>{error.message}</p>}
      />
      <ul className="code grid gap-1">
        {error.details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        Nothing is shown rather than figures that may be wrong.
      </p>
    </div>
  );
}

const motionFeatures = () =>
  import("./lib/motionFeatures").then((m) => m.default);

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
  const isMethod = pathname.replace(/\/+$/, "") === "/method";
  const [wanted, setWanted] = useState(() => !isMethod || !initial);
  const want = useCallback(() => setWanted(true), []);

  useEffect(() => {
    if (!isMethod) want();
  }, [isMethod, want]);
  useEffect(() => onNeedSuburbs(want), [want]);

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    request ??= loadDataset(
      import.meta.env.BASE_URL,
      (m) => live && setMeta(m),
    );
    request.then(
      (d) => {
        if (!live) return;
        setMeta(d.meta);
        setData(d);
      },
      (e: unknown) => {
        console.error(e);
        if (live)
          setError(
            e instanceof DataError
              ? e
              : new DataError("Something went wrong while reading the data.", [
                  String(e),
                ]),
          );
      },
    );
    return () => {
      live = false;
    };
  }, [wanted]);

  const metaOnly = useMemo(
    () => (meta ? buildDataset(meta, []) : null),
    [meta],
  );
  // The same tree with or without suburbs, so the method page is never rebuilt.
  const view = data ?? (isMethod ? metaOnly : null);
  const MethodPage = initial?.Method ?? Method;
  const motionOff = useMotionOffSetting();

  return (
    <LazyMotion features={motionFeatures} strict>
      <MotionConfig reducedMotion={motionOff ? "always" : "user"}>
        <Layout
          meta={meta}
          suburbs={data?.suburbs}
          onNeedSuburbs={isMethod && !error ? want : undefined}
        >
          {error && !(isMethod && meta) ? (
            <LoadError error={error} />
          ) : view ? (
            <DataProvider value={view}>
              <Suspense fallback={<InkPreloader pathname={pathname} />}>
                <Routes>
                  <Route path="/" element={<Finder />} />
                  <Route path="/insights" element={<Insights />} />
                  <Route path="/map" element={<MapPage />} />
                  <Route path="/suburb/:id" element={<SuburbDetail />} />
                  <Route path="/compare" element={<Compare />} />
                  <Route path="/shortlist" element={<Shortlist />} />
                  <Route path="/rent-vs-buy" element={<RentVsBuy />} />
                  <Route path="/method" element={<MethodPage />} />
                  <Route path="/case-study" element={<CaseStudy />} />
                  {EXPLORE_ENABLED && (
                    <Route path="/explore" element={<Explore />} />
                  )}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </DataProvider>
          ) : (
            <Loading
              text="Loading suburb data…"
              meta={meta}
              pathname={pathname}
            />
          )}
        </Layout>
      </MotionConfig>
    </LazyMotion>
  );
}
