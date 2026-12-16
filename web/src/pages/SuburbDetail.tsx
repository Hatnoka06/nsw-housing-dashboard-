import { stamp } from '../lib/stamp';
import { m } from 'framer-motion';
import { ExternalLink } from 'lucide-react';
import { lazy, useEffect, useMemo, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { BigNumber } from '../components/BigNumber';
import { LazyMount } from '../components/LazyMount';
import { NarratorPanel } from '../components/NarratorPanel';
import { RunningHead } from '../components/RunningHead';
import { SuburbMasthead } from '../components/sketch/SuburbMasthead';
import { Chapter } from '../components/Chapter';
import { defaultsFor } from '../lib/rvbParams';
import { RowBadges } from '../components/Flags';
import { NearbyCard } from '../components/NearbyCard';
import { PostcodeNote, ShareWarning } from '../components/PostcodeNote';
import { CompareIcon, RentBuyIcon } from '../components/icons';
import { ShortlistButton } from '../components/ShortlistButton';
import { RangeBar } from '../components/RangeBar';
import { gainLabel } from '../components/ResultsTable';
import { ReliabilityBadge, SampleSize } from '../components/Stats';
import { InfoTip, Tooltip } from '../components/Tooltip';
import { useCompare } from '../hooks/useCompare';
import { rememberCurrent } from '../hooks/useCurrentSuburb';
import { useData } from '../hooks/useData';
import { useTitle } from '../hooks/useTitle';
import { MAX_COMPARE, MIN_PERCENTILE_POOL, SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { spansLgas } from '../lib/flags';
import { formatArea, formatAud, formatDecimal, formatInt, formatPct, formatPrice, titleCase } from '../lib/format';
import { blockStat } from '../lib/location';
import { portalSearchUrl, searchPriceRange } from '../lib/portal';
import {
  changeStat,
  gainRange,
  gainStat,
  holdStat,
  priceBasisText,
  priceRange,
  priceStat,
  priceToRentStat,
  priceWindow,
  rentStat,
  suburbMedian24Stat,
  yieldBasisText,
  yieldStat,
  type Stat,
} from '../lib/metrics';
import { MEASURES, positionsFor, type Measure, type Position } from '../lib/position';
import { SEGMENTS, type Meta, type Suburb } from '../types/data';

const FingerprintCard = lazy(() => import('../components/charts/FingerprintCard'));
const NeighboursCard = lazy(() => import('../components/charts/NeighboursCard'));
const WaterfallCard = lazy(() => import('../components/charts/WaterfallCard'));

function Card({
  title,
  n,
  meta,
  children,
  wide,
  badge = true,
  flagged,
}: {
  title: string;
  n: number | null;
  meta: Meta;
  children: ReactNode;
  wide?: boolean;
  badge?: boolean;
  /** A warning on the card caps its reliability at Low. */
  flagged?: boolean;
}) {
  return (
    <m.section
      className={`sheet card ${wide ? 'md:col-span-2' : ''}`}
      initial={false}
      
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="max-w-[75%]">{title}</h2>
        {badge && <ReliabilityBadge n={n} minN={meta.thresholds.min_n} flagged={flagged} />}
      </div>
      {children}
    </m.section>
  );
}

function Headline({ stat, format, unit, tip, suffix }: { stat: Stat; format: (v: number) => string; unit?: string; tip?: string; suffix?: string }) {
  return (
    <div className="mt-3">
      {stat.value === null ? (
        <p className="text-lg font-semibold text-muted">{stat.reason}</p>
      ) : (
        <p className="text-4xl font-bold">
          <BigNumber value={stat.value} format={format} />
          {unit && <span className="text-lg font-medium text-muted"> {unit}</span>}
        </p>
      )}
      <SampleSize n={stat.n} suffix={suffix} tip={tip} />
    </div>
  );
}

function ChangeRow({ label, stat }: { label: string; stat: Stat }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-bold">
        {stat.value === null ? <span className="text-base text-muted">{stat.reason}</span> : formatPct(stat.value)}
        <SampleSize n={stat.n} suffix="sales, latest 12 months" />
      </dd>
    </div>
  );
}

const ordinal = (v: number): string => {
  const n = Math.round(v);
  const tail = n % 100;
  const suffix = tail >= 11 && tail <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
};

const MEASURE_LABEL: Record<Measure, string> = {
  price: 'Typical price (higher percentile = more expensive)',
  yield: 'Gross yield, before costs',
  gain: 'Annual gain on resales',
};

function PositionBar({ label, position }: { label: string; position: Position }) {
  const { percentile: p, rank, pool } = position;
  // A percentile of a handful of suburbs reads as more precise than it is.
  const small = pool < MIN_PERCENTILE_POOL;
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)] items-center gap-1 text-sm sm:grid-cols-[minmax(7rem,12rem)_1fr_minmax(8rem,12rem)] sm:gap-2"
      data-testid="position"
    >
      <span>{label}</span>
      {small ? (
        // No bar, which would only draw the percentile; keeps the columns lined up.
        <span className="hidden sm:block" aria-hidden="true" />
      ) : (
        <span className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <span className="block h-full bg-ink-data" style={{ width: `${p ?? 0}%` }} />
        </span>
      )}
      <span className="tabular-nums">
        {p === null || rank === null ? 'Not ranked' : small ? `Ranked ${formatInt(rank)}` : `${ordinal(p)} percentile`}{' '}
        <span className="text-muted">of {formatInt(pool)}</span>
      </span>
    </div>
  );
}

function Comparison({ row }: { row: Suburb }) {
  const { meta, suburbs } = useData();
  const positions = positionsFor(row, suburbs, meta);
  const own: Record<Measure, { stat: Stat; format: (v: number) => string }> = {
    price: { stat: priceStat(row, meta), format: formatPrice },
    yield: { stat: yieldStat(row, meta), format: (v) => formatPct(v, 2) },
    gain: { stat: gainStat(row, meta), format: (v) => formatPct(v) },
  };
  return (
    <section className="sheet card" aria-labelledby="compare-title">
      <h2 id="compare-title">How this compares</h2>
      <p className="mt-1 text-sm text-muted">
        Position among eligible {SEGMENT_SHORT[row.segment].toLowerCase()} suburbs: 0 is the lowest value and 100 the highest.
        Low sample, prestige and suspect figures are left out of the rankings they cannot support. Where fewer than{' '}
        {MIN_PERCENTILE_POOL} suburbs can be compared, a rank is shown instead of a percentile, 1 being the highest value.
      </p>
      {spansLgas(row) && (
        <p className="mt-2 text-sm">
          <span className="badge badge-warn">Spans LGAs</span> Only {formatPct(row.lga_share, 0)} of this suburb's area is in{' '}
          {row.lga}, so treat the council comparison with caution.
        </p>
      )}
      <div className="mt-4 grid gap-5">
        {MEASURES.map((m) => (
          <div key={m} className="grid gap-1.5">
            <h3>{MEASURE_LABEL[m]}</h3>
            <p className="text-sm text-muted">
              This suburb:{' '}
              {own[m].stat.value === null ? own[m].stat.reason : own[m].format(own[m].stat.value)}
              {own[m].stat.n !== null && ` (n=${formatInt(own[m].stat.n)})`}
              {positions[m].reason && own[m].stat.value !== null && ` · ${positions[m].reason}`}
            </p>
            <PositionBar label="All NSW" position={positions[m].nsw} />
            <PositionBar label={row.lga} position={positions[m].lga} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** HOUSE OR UNIT HERE: the same suburb's dwelling types side by side, each figure with its n. */
function TypesPlate({ rows, current }: { rows: Suburb[]; current: string }) {
  const { meta } = useData();
  const lines: { label: string; read: (r: Suburb) => Stat; format: (v: number) => string }[] = [
    { label: 'Typical price', read: (r) => priceStat(r, meta), format: formatPrice },
    { label: 'Weekly rent', read: (r) => rentStat(r, meta), format: formatAud },
    { label: 'Gross yield, before costs', read: (r) => yieldStat(r, meta), format: (v) => formatPct(v, 2) },
    { label: 'Annual gain on resales', read: (r) => gainStat(r, meta), format: (v) => formatPct(v) },
  ];
  return (
    <section className="sheet card" aria-labelledby="types-title">
      <h2 id="types-title">House or unit here?</h2>
      <p className="mt-1 text-sm text-muted">The same suburb by dwelling type. Each figure has its own sample size.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="types-table w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-[34%] text-left font-semibold">
                <span className="sr-only">Measure</span>
              </th>
              {rows.map((r) => (
                <th key={r.id} scope="col" className="text-right font-semibold" aria-current={r.id === current ? 'true' : undefined}>
                  {r.id === current ? <span>{SEGMENT_SHORT[r.segment]}</span> : <Link to={`/suburb/${r.id}`} replace>{SEGMENT_SHORT[r.segment]}</Link>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.label}>
                <th scope="row" className="text-left font-normal">
                  {l.label}
                </th>
                {rows.map((r) => {
                  const st = l.read(r);
                  return (
                    <td key={r.id} className="text-right tabular-nums">
                      {st.value === null ? <span className="text-muted">{st.reason}</span> : <strong>{l.format(st.value)}</strong>}
                      {st.n !== null && <span className="block text-xs text-muted">n={formatInt(st.n)}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function SuburbDetail() {
  const { id = '' } = useParams();
  const { meta, suburbs, byId, hasLocations } = useData();
  const compare = useCompare();
  const row = byId.get(id);
  const name = row ? titleCase(row.suburb) : 'Suburb not found';
  useTitle(row ? `${name}, ${SEGMENT_SHORT[row.segment].toLowerCase()}` : name);
  // Opening a suburb makes it the current suburb on every tab.
  const known = Boolean(row);
  const siblingCount = row ? suburbs.filter((r) => r.suburb === row.suburb).length : 0;
  useEffect(() => {
    if (known) rememberCurrent(id);
  }, [id, known]);
  const sections = useMemo(
    () => [
      { id: 'overview', label: 'Figures' },
      { id: 'fingerprint', label: 'In NSW' },
      ...(siblingCount > 1 ? [{ id: 'types', label: 'House or unit' }] : []),
      { id: 'neighbours', label: 'Nearby suburbs' },
      ...(hasLocations ? [{ id: 'places', label: 'Places' }] : []),
      { id: 'ranks', label: 'Ranks' },
      { id: 'costs', label: 'Costs' },
    ],
    [hasLocations, siblingCount],
  );

  if (!row) {
    return (
      <div className="sheet p-6">
        <h1>Suburb not found</h1>
        <p className="mt-2">There is no suburb with the id “{id}” in the current data.</p>
        <Link to="/" className="btn btn-primary mt-4">
          Back to the Finder
        </Link>
      </div>
    );
  }

  const siblings = SEGMENTS.flatMap((s) => suburbs.filter((r) => r.suburb === row.suburb && r.segment === s));
  const price = priceStat(row, meta);
  const median24 = suburbMedian24Stat(row, meta);
  const range = priceRange(row, meta);
  const rent = rentStat(row, meta);
  const yieldValue = yieldStat(row, meta);
  const ratio = priceToRentStat(row, meta);
  const gain = gainStat(row, meta);
  const gains = gainRange(row, meta);
  const hold = holdStat(row, meta);
  const change1 = changeStat(row, meta, 'growth_1y');
  const change3 = changeStat(row, meta, 'growth_3y_cagr');
  const selected = compare.ids.includes(row.id);
  const limits = meta.thresholds.growth_unstable;
  const block = blockStat(row, meta);
  const search = searchPriceRange(row, meta);

  return (
    <div className="suburb-page grid grid-cols-[minmax(0,1fr)] gap-5">
      <SuburbMasthead
        key={`mast-${row.id}`}
        suburb={row.suburb}
        postcode={row.postcode}
        name={name}
        meta={`${row.lga} · Postcode ${row.postcode} · ${meta.segments[row.segment] ?? SEGMENT_SHORT[row.segment]}`}
        price={price}
        priceNote={`${priceWindow(row)} basis`}
      >
          <RowBadges row={row} meta={meta} />
          {spansLgas(row) && (
            <p className="mt-2 text-sm" data-testid="spans-note">
              This suburb spans several LGAs: only {formatPct(row.lga_share, 0)} of its area is in {row.lga}.
            </p>
          )}
        <div className="flex flex-wrap gap-2">
          {siblings.length > 1 && (
            <nav aria-label="Dwelling type" className="seg">
              {siblings.map((s) => (
                <Link
                  key={s.id}
                  to={`/suburb/${s.id}`}
                  replace
                  className="btn"
                  aria-current={s.id === row.id ? 'page' : undefined}
                >
                  {SEGMENT_SHORT[s.segment]}
                </Link>
              ))}
            </nav>
          )}
          {/* The one primary action of this screen; everything beside it is a hairline. */}
          <ShortlistButton primary id={row.id} name={name} />
          <button type="button" className="btn" aria-pressed={selected} disabled={!selected && compare.full}
            onClick={(e) => {
              if (!selected) stamp(e.currentTarget, titleCase(row.suburb), 'compare');
              compare.toggle(row.id);
            }}
          >
            <CompareIcon size={18} active={selected} />
            {selected ? 'Added to compare' : compare.full ? `Compare is full (${MAX_COMPARE})` : 'Add to compare'}
          </button>
          <a className="btn btn-ghost" href={portalSearchUrl(row, meta)} target="_blank" rel="noopener noreferrer">
            See homes for sale in this suburb <ExternalLink size={15} aria-hidden="true" />
          </a>
          <p className="w-full text-xs text-muted">
            Opens a search on domain.com.au in a new tab
            {search ? `, from ${formatPrice(search[0])} to ${formatPrice(search[1])}` : ', with no price range'}. This dashboard holds
            no listings.
          </p>
        </div>
      </SuburbMasthead>

      <RunningHead name={name} kind={SEGMENT_SHORT[row.segment]} price={price} sections={sections} />

      <Chapter id="overview" mark="Chapter 1" title="The figures" note="Every figure shows the sales or bonds behind it as n. Below the minimum, a figure is not shown.">
      <NarratorPanel tab="suburb" />

      {/* Keyed by id so the count up restarts when the segment changes. */}
      <div key={row.id} className="figures-plate mt-6 grid gap-x-8 md:grid-cols-2">
        <Card title="Typical price" n={price.n} meta={meta}>
          <Headline stat={price} format={formatPrice} suffix={`${priceWindow(row)} basis`} tip={priceBasisText(row)} />
          <PostcodeNote className="mt-1" />
          <ShareWarning row={row} className="mt-2" />
          {price.value !== null && <p className="mt-1 text-sm text-muted">Median {formatAud(price.value)}. {priceBasisText(row)}</p>}
          {range.low !== null && range.high !== null && price.value !== null ? (
            <RangeBar
              low={range.low}
              high={range.high}
              mark={price.value}
              format={formatPrice}
              caption={`Middle half of this suburb's sales over 24 months (n=${formatInt(range.n)}). The line marks the typical price above.`}
            />
          ) : (
            <p className="mt-3 text-sm text-muted">
              Price range: {range.reason ?? 'not available'} (n={formatInt(range.n)} sales in this suburb).
            </p>
          )}
          <p className="mt-2 text-sm">
            This suburb's own 24 month median:{' '}
            <strong>{median24.value === null ? median24.reason : formatPrice(median24.value)}</strong> (n={formatInt(median24.n)})
          </p>
        </Card>

        <Card title="Weekly rent" n={rent.n} meta={meta}>
          <Headline stat={rent} format={formatAud} unit="per week" />
          <p className="mt-2 text-sm text-muted">
            Median of new rental bonds lodged in postcode {row.postcode} over {meta.rent_window.months} months, all bedroom
            counts. New lettings run above rents already in place.
          </p>
        </Card>

        <Card title="Gross yield and price to rent" n={yieldValue.n} meta={meta}>
          <Headline stat={yieldValue} format={(v) => formatPct(v, 2)} unit="gross yield" tip={yieldBasisText(row)} />
          {row.segment !== 'rural_house' && <PostcodeNote className="mt-1" />}
          <ShareWarning row={row} className="mt-2" />
          <p className="mt-3 text-sm">
            Price to rent:{' '}
            <strong>{ratio.value === null ? ratio.reason : formatDecimal(ratio.value)}</strong>
            {ratio.n !== null && ` (n=${formatInt(ratio.n)})`}
          </p>
          <p className="mt-2 text-sm text-muted">
            {YIELD_NOTE} Both figures use postcode {row.postcode} medians; n is the smaller of the sales and bond counts.
          </p>
        </Card>

        <Card title="Annual gain on resales" n={gain.n} meta={meta}>
          <p className="mt-1 text-sm text-muted">{gainLabel(meta)}</p>
          <Headline stat={gain} format={(v) => formatPct(v)} unit="a year" suffix="resale pairs" />
          {gains.low !== null && gains.high !== null && gain.value !== null && (
            <RangeBar
              low={gains.low}
              high={gains.high}
              mark={gain.value}
              format={(v) => formatPct(v)}
              caption={`Middle half of ${formatInt(gains.n)} resale pairs.`}
            />
          )}
          <p className="mt-2 text-sm">
            Median holding period:{' '}
            <strong>{hold.value === null ? hold.reason : `${formatDecimal(hold.value)} years`}</strong>
            {hold.n !== null && ` (n=${formatInt(hold.n)})`}
          </p>
        </Card>

        {row.segment !== 'unit' && (
          <Card title="Typical block" n={block.n} meta={meta} wide>
            <Headline stat={block} format={formatArea} suffix="houses sold" />
            {block.value !== null && block.low !== null && block.high !== null && (
              <RangeBar
                low={block.low}
                high={block.high}
                mark={block.value}
                format={formatArea}
                caption={`Typical block ${formatArea(block.value)} (middle half ${formatInt(block.low)} to ${formatArea(block.high)}), n=${formatInt(block.n)}.`}
              />
            )}
            <p className="mt-2 text-sm text-muted">This describes the houses that sold. It is not the size of any particular home.</p>
          </Card>
        )}

        <Card
          title="Median price change (can be distorted by new developments)"
          n={change1.n ?? change3.n}
          flagged={row.unstable_growth === true || row.mix_shift === true}
          meta={meta}
          wide
        >
          <dl className="mt-3 grid gap-4 sm:grid-cols-2">
            <ChangeRow label="Change over 1 year" stat={change1} />
            <ChangeRow label="Change per year over 3 years" stat={change3} />
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            {row.unstable_growth === true && (
              <span className="badge badge-warn">
                <Tooltip
                  text={`Unstable: a window has fewer than ${limits.min_n} sales, the 1 year change is beyond ${formatPct(limits.max_abs_1y, 0)} either way, or the 3 year annual change is beyond ${formatPct(limits.max_abs_3y_cagr, 0)}.`}
                >
                  Unstable growth
                </Tooltip>
              </span>
            )}
            {row.mix_shift === true && (
              <span className="badge badge-warn">
                <Tooltip text={`The typical lot size sold changed by more than ${formatPct(limits.mix_shift_area, 0)} over 3 years, so the medians compare different homes.`}>
                  Mix shift
                </Tooltip>
              </span>
            )}
            {row.rank_eligible_growth === false && <span className="badge">Not reliable enough to rank</span>}
          </div>
          <p className="mt-2 text-sm text-muted">
            This compares the median of different homes sold at different times. Prefer the resale gain above.{' '}
            <InfoTip
              label="About the median price change"
              text="A new estate or apartment block changes which homes sell, which can move the median by tens of percent without any home changing in value."
            />
          </p>
        </Card>
      </div>

      </Chapter>

      <Chapter id="fingerprint" mark="Chapter 2" title="In NSW" note={`The peg is ${name}; the shaded band is ${row.lga}'s middle half; the faint ticks are every comparable suburb.`}>
        <LazyMount height={[600, 439]}>
          <FingerprintCard row={row} />
        </LazyMount>
      </Chapter>

      {siblings.length > 1 && (
        <Chapter id="types" mark="Chapter 3" title="House or unit" field note="The same suburb by dwelling type, each figure with its own sample.">
          <TypesPlate rows={siblings} current={row.id} />
        </Chapter>
      )}

      <Chapter id="neighbours" mark={`Chapter ${siblings.length > 1 ? 4 : 3}`} title="Nearby suburbs" note="Straight-line distance between suburb points, not travel time.">
        <LazyMount height={[540, 431]}>
          <NeighboursCard row={row} />
        </LazyMount>
        {hasLocations && (
          <div id="places" className="suburb-section mt-8">
            <NearbyCard key={`near-${row.id}`} row={row} />
          </div>
        )}
      </Chapter>

      <Chapter id="ranks" mark="Ranks" title="How it ranks" note="Weak figures are never ranked; a small pool shows a rank instead of a percentile.">
        <Comparison row={row} />
      </Chapter>

      <Chapter id="costs" mark="Costs" title="The first year" field note="Illustrative: the calculator's placeholder rates, before any change in the home's value.">
        <LazyMount height={[560, 484]}>
          <WaterfallCard inputs={defaultsFor(row, meta).inputs} id={`wf-${row.id}`} />
        </LazyMount>

      <section className="sheet card mt-8 flex flex-wrap items-center justify-between gap-3" aria-labelledby="rvb-title">
        <div>
          <h2 id="rvb-title">Rent or buy here?</h2>
          <p className="mt-1 text-sm text-muted">
            {price.value !== null && rent.value !== null
              ? `Start the calculator with ${formatPrice(price.value)} (n=${formatInt(price.n)}) and ${formatAud(rent.value)} per week (n=${formatInt(rent.n)}).`
              : 'This suburb lacks a reliable price or rent, so the calculator uses a placeholder for what is missing.'}
          </p>
        </div>
        <Link to={`/rent-vs-buy?suburb=${encodeURIComponent(row.id)}`} className="btn">
          <RentBuyIcon size={18} />
          Open rent vs buy
        </Link>
      </section>
      </Chapter>
    </div>
  );
}
