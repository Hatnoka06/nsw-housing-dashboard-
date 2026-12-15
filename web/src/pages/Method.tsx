import { MethodArticle, MethodIntro, Section } from '../components/MethodIntro';
import { lazy, Suspense } from 'react';
import { LazyMount } from '../components/LazyMount';
import { NotebookRail, PipelineDiagram, Term } from '../components/method/Notebook';
import { PhotoCredits } from '../components/sketch/PhotoCredits';
import { limitations, VALIDATION, VALIDATION_TITLE } from '../content/method';
import { useData } from '../hooks/useData';
import { useTitle } from '../hooks/useTitle';
import { DISTANCE_NOTE, OUTLIER_IQR_MULTIPLE, POSTCODE_NOTE, RELIABILITY, SHARE_LOW_BELOW, SPANS_LGA_BELOW } from '../lib/constants';
import { formatDate, formatInt, formatMonth, formatPct, formatPrice, windowStart } from '../lib/format';
import { GOAL_WEIGHTS } from '../lib/score';

const SEGMENT_MEANING: Record<string, string> = {
  house_urban: 'Residential house on urban or suburban land, excluding acreage and development sites. Used for price, yield and growth.',
  unit: 'Strata unit or apartment. Used for price, yield and growth.',
  rural_house: 'Rural or acreage house, by zoning and lot size. Price only.',
};

const CoverageCard = lazy(() => import('../components/charts/CoverageCard'));

export default function Method() {
  const { meta } = useData();
  useTitle('Method and data quality');
  const { sales_window: sales, rent_window: rent, thresholds: t, counts } = meta;
  const minN = t.min_n;
  const years = sales.months / 12;
  const lag = /lag_(\d+)pct/.exec(sales.rule_used)?.[1];

  return (
    <MethodArticle rail={<NotebookRail />}>
      <MethodIntro sources={meta.sources} />

      <Section title="How the data flows">
        <PipelineDiagram minN={minN} />
      </Section>

      <Section title="Time windows">
        <div className="overflow-x-auto">
          <table className="table mt-3">
            <thead>
              <tr>
                <th scope="col">Window</th>
                <th scope="col">From</th>
                <th scope="col">To</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Sales, {sales.months} months</th>
                <td>{formatDate(sales.start)}</td>
                <td>{formatDate(sales.end)}</td>
              </tr>
              <tr>
                <th scope="row">Sales, latest 12 months (12m price and yield)</th>
                <td>{formatDate(windowStart(sales.end, 12))}</td>
                <td>{formatDate(sales.end)}</td>
              </tr>
              <tr>
                <th scope="row">Rental bonds, {rent.months} months</th>
                <td>{formatMonth(rent.start)}</td>
                <td>{formatMonth(rent.end)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Contracts take weeks to be registered, so the newest sales are always incomplete.{' '}
          {lag
            ? `The sales window ends at the latest date where at least ${lag}% of contracts have been registered.`
            : `The end of the window follows the rule "${sales.rule_used}".`}
        </p>
        <p className="text-sm text-muted">Data file generated {formatDate(meta.generated_at)}.</p>
      </Section>

      <Section title="What is in the data">
        <div className="overflow-x-auto">
          <table className="table mt-3">
            <caption className="sr-only">Counts of rows in the data</caption>
            <thead>
              <tr>
                <th scope="col">Count</th>
                <th scope="col" className="num">
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Suburb and dwelling type rows</th>
                <td className="num">{formatInt(counts.rows)}</td>
              </tr>
              {Object.entries(counts.by_segment).map(([segment, n]) => (
                <tr key={segment}>
                  <th scope="row">{meta.segments[segment] ?? segment}</th>
                  <td className="num">{formatInt(n)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Rows with a yield figure</th>
                <td className="num">{formatInt(counts.with_yield)}</td>
              </tr>
              <tr>
                <th scope="row">Local government areas</th>
                <td className="num">{formatInt(counts.lgas)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Data coverage">
        <p>
          Every row is a suburb and dwelling type. Not every row has enough evidence to show, and fewer still can be ranked. This
          chart keeps those limits in view.
        </p>
        <LazyMount height={420}>
          <Suspense fallback={null}>
            <CoverageCard />
          </Suspense>
        </LazyMount>
      </Section>

      <Section title="Dwelling types">
        <dl>
          {Object.entries(meta.segments).map(([key, label]) => (
            <div key={key} className="mt-2">
              <dt className="font-semibold">{label}</dt>
              <dd className="text-muted">{SEGMENT_MEANING[key] ?? ''}</dd>
            </div>
          ))}
        </dl>
        <p>
          Development sites, vacant land, non-residential property and ambiguous records are left out. Townhouses are not used
          for yield because they can be sold either as strata or as freehold houses.
        </p>
        <p>
          Each suburb has one council area. Where less than {formatPct(SPANS_LGA_BELOW, 0)} of its area falls inside that
          council, the suburb is marked “Spans LGAs”.
        </p>
      </Section>

      <Section title="How each figure is worked out">
        <p>
          <strong>{POSTCODE_NOTE}</strong> Where that postcode holds less than {formatPct(SHARE_LOW_BELOW, 0)} of a suburb's sales, the suburb carries a
          warning.
        </p>
        <ul>
          <li>
            <strong>Typical price.</strong>{' '}
            <Term def="The middle value: half the sales were above it and half below. One very expensive sale barely moves it.">Median</Term> sale price. The latest 12 months across the suburb's primary postcode when
            that has at least {minN} sales (“12m”); otherwise the {sales.months} month median for the suburb (“24m”).
          </li>
          <li>
            <strong>Weekly rent.</strong> Median of new{' '}
            <Term def="Money a tenant lodges with NSW Fair Trading at the start of a lease. Each new bond records the weekly rent agreed.">rental bonds</Term> in the primary postcode over {rent.months} months, houses
            and units separately, all bedroom counts.
          </li>
          <li>
            <strong>
              <Term def="A year of rent as a share of the price, before rates, strata, insurance, repairs, vacancy, agent fees and tax.">Gross yield</Term>.
            </strong>{' '}
            52 × median weekly rent ÷ 12 month median price. It is before all costs.
          </li>
          <li>
            <strong>Price to rent.</strong> 12 month median price ÷ (52 × median weekly rent).
          </li>
          <li>
            <strong>Typical annual gain on homes resold in the last {years} years.</strong> For each home resold in the window
            after at least 1 year, (second price ÷ first price) raised to 365.25 ÷ days held, minus 1. The dashboard shows the
            median of those gains. It reflects what recent sellers realised, depends on how long they held, and is not a market
            index.
          </li>
        </ul>
      </Section>

      <Section title="Land, location and distances">
        <ul>
          <li>
            <strong>Typical block.</strong> Median land size of houses sold in the {sales.months} month window, with the middle
            half, shown from {minN} records.
          </li>
          <li>
            <strong>Distances.</strong> {DISTANCE_NOTE} Stations are measured to the nearest entrance.
          </li>
          <li>
            <strong>Filters and map.</strong> “Near this station” uses the same straight line measure from the suburb point. No
            address you type is geocoded or stored, and no individual property is shown.
          </li>
        </ul>
      </Section>

      <Section title="Filters that protect against weak numbers">
        <ul>
          <li>
            A median needs at least <strong>{minN}</strong> sales (or bonds, or resale pairs). Below that it is not shown, and a
            suburb with a low sample is never ranked.
          </li>
          <li>
            By default the Finder, Insights, Compare and Map hide low sample, prestige and suspect yield suburbs and say how many
            were hidden. Unstable median growth and suburbs spanning several LGAs stay in, because no ranked figure depends on
            either; both can be excluded in the Advanced filters.
          </li>
          <li>
            Area medians on the Insights page are medians of suburb figures, shown from 3 suburbs, and leave out suburbs that
            span several LGAs. Their n counts suburbs, not sales.
          </li>
          <li>
            Sale prices more than {OUTLIER_IQR_MULTIPLE} interquartile ranges outside the middle half of a suburb are treated as
            outliers and removed.
          </li>
          <li>
            A yield outside {formatPct(t.yield_suspect_range[0])} to {formatPct(t.yield_suspect_range[1])} is marked suspect and
            is not ranked.
          </li>
          <li>
            Above a {formatPrice(t.prestige_price)} median price a suburb is “prestige”: rented homes there are smaller than
            homes sold, so the yield is indicative and is not ranked.
          </li>
          <li>
            Reliability badges: High at {RELIABILITY.high} or more, Medium from {RELIABILITY.medium} to {RELIABILITY.high - 1},
            Low from {minN} to {RELIABILITY.medium - 1}. A median price change flagged as unstable growth or mix shift is
            Low whatever its sample size.
          </li>
        </ul>
      </Section>

      <Section title="How the Finder score works">
        <p>
          Within the results that match your filters, each suburb gets a percentile rank from 0 to 100 for affordability (a
          lower price scores higher), gross yield and resale gain. The score is the weighted average. A suburb missing a measure
          is scored on the others and marked “Partial data”, so check its bars before comparing it with a complete one.
        </p>
        <div className="overflow-x-auto">
          <table className="table mt-3">
            <thead>
              <tr>
                <th scope="col">Goal</th>
                <th scope="col" className="num">
                  Affordability
                </th>
                <th scope="col" className="num">
                  Gross yield
                </th>
                <th scope="col" className="num">
                  Resale gain
                </th>
              </tr>
            </thead>
            <tbody>
              {(['live', 'invest'] as const).map((goal) => (
                <tr key={goal}>
                  <th scope="row">{goal === 'live' ? 'Live in it' : 'Invest'}</th>
                  <td className="num">{GOAL_WEIGHTS[goal].affordability}%</td>
                  <td className="num">{GOAL_WEIGHTS[goal].yield}%</td>
                  <td className="num">{GOAL_WEIGHTS[goal].growth}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted">The weights are a design choice, not an estimate. The Custom goal lets you set your own.</p>
      </Section>

      <Section title="Why growth from medians is unreliable">
        <p>
          Comparing this year's median with an earlier one compares different homes. When a new estate or apartment block starts
          selling, the mix changes and a small suburb's median can swing by tens of percent without any home changing in value.
          Those figures appear only on the suburb page, with warnings: unstable when a window has fewer than{' '}
          {t.growth_unstable.min_n} sales, the 1 year change is beyond {formatPct(t.growth_unstable.max_abs_1y, 0)} either way,
          or the 3 year annual change is beyond {formatPct(t.growth_unstable.max_abs_3y_cagr, 0)}; mix shift when the typical
          house lot size changed by more than {formatPct(t.growth_unstable.mix_shift_area, 0)}.
        </p>
        <p>The Finder ranks growth on resale gains instead, because they follow the same home from one sale to the next.</p>
      </Section>

      <Section title="Known limitations">
        <ol>
          {limitations(meta).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </Section>

      <Section title={VALIDATION_TITLE}>
        <p className="text-sm text-muted">A one-off check. These results are fixed and do not refresh with the data.</p>
        <dl>
          {VALIDATION.map((v) => (
            <div key={v.measure} className="mt-3">
              <dt className="font-semibold">{v.measure}</dt>
              <dd className="text-muted">{v.result}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Data licences">
        <p>
          NSW Valuer General sales and NSW Fair Trading rental bond data are used under CC BY 3.0 Australia, and only
          aggregated statistics are published. School and station data are CC BY, and the ABS boundaries CC BY 4.0. The
          hospital location source does not state a licence.
        </p>
      </Section>

      <Section title="Derived measures">
        <p>
          Some charts compute a new measure from the published fields. The data itself is not changed, each derived measure is
          marked <span className="badge badge-derived">Derived</span> where it appears, and none is a forecast.
        </p>
        <dl>
          <div className="mt-3">
            <dt className="font-semibold">Share of NSW you can afford</dt>
            <dd className="text-muted">
              For a price P, the number of suburbs of one dwelling type whose typical price is at or below P, divided by all suburbs
              of that type with a typical price shown. Suburbs with too few sales are left out rather than counted as cheap, and
              rural homes are not included.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">Distance between suburbs and "suburbs nearby"</dt>
            <dd className="text-muted">
              Straight-line (great-circle) distance between two suburb points from their latitude and longitude. Suburbs nearby are
              those of the same dwelling type within 10 km. It is not travel time, and a suburb placed at a rural centroid is left
              out because its point does not stand for where its homes are.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">Year one costs (illustrative)</dt>
            <dd className="text-muted">
              From the Rent vs buy model with its placeholder rates: the return given up on the deposit and fees, the first
              year's loan interest, stamp duty and fees spread over the chosen horizon, and rates, insurance, strata and upkeep,
              against a year of rent. Principal repaid is left out because it comes back as equity, and no change in the home's
              value is assumed.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">Yield lines on price against rent</dt>
            <dd className="text-muted">
              Gross yield before costs is 52 × weekly rent ÷ price, so every yield is a straight line on a chart of price against
              rent. A suburb above the 4% line earns more than 4% before costs. Only a price and a rent that are both shown (each
              with enough sales or bonds) are plotted; a yield flagged as suspect or prestige is drawn faint.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">Funnel bands ("small samples swing wildly")</dt>
            <dd className="text-muted">
              The band at sample size n is the NSW centre (weighted by n) ± z × √(τ² + k/n), with z = 1.96 (95%) and 3.09 (99.8%).
              For resale gain, k comes from the spread inside each suburb: σ = (p75 − p25) ÷ 1.349, pooled as the median over
              suburbs, and k = (1.2533 σ)², the variance of a median of n draws. For yield there is no per-sale spread, so k and τ²
              are fitted by least squares of squared distances from the centre on 1/n. τ² is the real spread between suburbs.
              Limits: sales are not independent draws, and the bands start at the minimum sample because smaller figures are not
              shown.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">Distance from the Sydney CBD and the price line</dt>
            <dd className="text-muted">
              Straight-line distance from Town Hall to the suburb point. The line is a LOESS (local linear, tricube weights, span
              0.4) on log price: it describes these suburbs and is not a forecast. "Halves every N km" comes from a log-linear fit
              within 80 km and is only stated when that fit explains at least 30% of the variation (R² ≥ 0.3) and slopes down.
              Rural homes and rural-centroid points are left out.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">The yield and growth frontier</dt>
            <dd className="text-muted">
              The suburbs that no other eligible suburb beats on both gross yield before costs and annual resale gain. Eligible
              means a rankable yield and a rank-eligible resale gain of high reliability (100 or more resale pairs, no unstable
              flag), with a price within the budget when one is set. Being on the frontier is a description of past figures, not a
              recommendation.
            </dd>
          </div>
          <div className="mt-3" id="hotspots">
            <dt className="font-semibold">Value hotspots on the map</dt>
            <dd className="text-muted">
              A suburb is a value hotspot when its price to rent is at least 15% lower than the median price to rent of suburbs of
              the same dwelling type within 10 km, with at least three such neighbours. Only high-reliability figures take part, on
              both sides: a rankable yield whose smaller sample (sales or bonds) is 100 or more. Large rural localities placed at
              a rough centre never take part. A low price to rent means rent is high for the price; it says nothing about why.
            </dd>
          </div>
          <div className="mt-3">
            <dt className="font-semibold">Yield × gain on the map</dt>
            <dd className="text-muted">
              Suburbs with both a rankable gross yield (before costs) and a shown resale gain are split into thirds on each: the
              shade shows the yield third, the dot size the gain third. The thirds are of the suburbs currently shown, so they move
              with the filters. Suburbs missing either figure are grey and small.
            </dd>
          </div>
        </dl>
      </Section>

      <Section title="Photographs and drawn plans">
        <PhotoCredits />
      </Section>

      <Section title="What I would do next">
        <ul>
          <li>Compute the 12 month price for each suburb, and group growth by suburb and postcode.</li>
          <li>Add crime and planning supply by area. This needs new data.</li>
          <li>Replace straight line distances with travel times.</li>
          <li>Confirm the licence of the hospital location data.</li>
        </ul>
      </Section>
    </MethodArticle>
  );
}
