import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BigNumber } from '../components/BigNumber';
import { DataTableToggle } from '../components/DataTableToggle';
import { PostcodeNote, ShareWarning } from '../components/PostcodeNote';
import { SampleSize } from '../components/Stats';
import { SuburbSearch } from '../components/SuburbSearch';
import { useData } from '../hooks/useData';
import { useTitle } from '../hooks/useTitle';
import { SEGMENT_SHORT, YIELD_NOTE } from '../lib/constants';
import { formatAud, formatDecimal, formatInt, formatPct, titleCase } from '../lib/format';
import { gainStat, priceBasisText, priceStat, priceToRentStat, rentStat, yieldStat } from '../lib/metrics';
import { RVB_LIMITS, simulateRentVsBuy, type RvbInputs } from '../lib/rentVsBuy';
import { defaultsFor, parseRvbParams, toRvbParams, type Origin } from '../lib/rvbParams';

const RvbChart = lazy(() => import('../components/RvbChart'));

interface FieldSpec {
  key: keyof RvbInputs;
  label: string;
  step: number;
}

const GROUPS: { title: string; fields: FieldSpec[] }[] = [
  {
    title: 'The home',
    fields: [
      { key: 'price', label: 'Purchase price ($)', step: 10_000 },
      { key: 'weeklyRent', label: 'Weekly rent ($)', step: 10 },
      { key: 'horizonYears', label: 'Horizon (years)', step: 1 },
    ],
  },
  {
    title: 'Loan and buying costs',
    fields: [
      { key: 'depositPct', label: 'Deposit (% of price)', step: 1 },
      { key: 'ratePct', label: 'Mortgage rate (% a year)', step: 0.05 },
      { key: 'termYears', label: 'Loan term (years)', step: 1 },
      { key: 'purchaseCostPct', label: 'Purchase costs: stamp duty and fees (% of price)', step: 0.1 },
      { key: 'ownershipPct', label: 'Ownership costs: rates, insurance, upkeep (% of value a year)', step: 0.1 },
    ],
  },
  {
    title: 'The future (assumptions)',
    fields: [
      { key: 'priceGrowthPct', label: 'Price growth (% a year)', step: 0.1 },
      { key: 'rentGrowthPct', label: 'Rent growth (% a year)', step: 0.1 },
      { key: 'returnPct', label: 'Return on invested money when renting (% a year)', step: 0.1 },
    ],
  },
];

function Field({
  spec,
  value,
  origin,
  source,
  edited,
  onCommit,
}: {
  spec: FieldSpec;
  value: number;
  origin: Origin;
  /** What a value taken from a suburb is, with its sample size. */
  source: string;
  edited: boolean;
  onCommit: (v: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  const [lo, hi] = RVB_LIMITS[spec.key];
  useEffect(() => {
    setDraft((d) => (d.trim() !== '' && Number(d) === value ? d : String(value)));
  }, [value]);
  const note = edited ? 'Your value' : origin === 'suburb' ? source : 'Illustrative placeholder, not market data';
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {spec.label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        className="field"
        min={lo}
        max={hi}
        step="any"
        aria-describedby={`${id}-note`}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() !== '' && n >= lo && n <= hi) onCommit(n);
        }}
        onBlur={() => {
          const n = Number(draft);
          const next = draft.trim() === '' || !Number.isFinite(n) ? value : Math.min(hi, Math.max(lo, n));
          setDraft(String(next));
          if (next !== value) onCommit(next);
        }}
      />
      <span id={`${id}-note`} className="mt-0.5 block text-xs text-muted">
        {note}
      </span>
    </div>
  );
}

export default function RentVsBuy() {
  const { meta, suburbs, byId } = useData();
  const [params, setParams] = useSearchParams();
  const suburbId = params.get('suburb');
  const row = suburbId ? (byId.get(suburbId) ?? null) : null;
  const defaults = useMemo(() => defaultsFor(row, meta), [row, meta]);
  const inputs = useMemo(() => parseRvbParams(params, defaults.inputs), [params, defaults]);
  const result = useMemo(() => simulateRentVsBuy(inputs), [inputs]);
  useTitle('Rent versus buy');

  const update = (key: keyof RvbInputs, value: number) =>
    setParams(
      (current) => toRvbParams({ ...parseRvbParams(current, defaults.inputs), [key]: value }, defaults.inputs, row?.id ?? null),
      { replace: true },
    );

  const { final } = result;
  const gap = final.rentNetCost - final.buyNetCost;
  const horizon = inputs.horizonYears;
  const marketYield = row ? yieldStat(row, meta) : null;
  const marketRatio = row ? priceToRentStat(row, meta) : null;
  const sources: Partial<Record<keyof RvbInputs, string>> = row
    ? {
        price: `${row.price_basis === '12m' ? 'Main postcode' : 'Suburb'} median price (${row.price_basis}), n=${formatInt(priceStat(row, meta).n)}`,
        weeklyRent: `Main postcode median rent, n=${formatInt(rentStat(row, meta).n)}`,
        priceGrowthPct: `Suburb median resale gain, n=${formatInt(gainStat(row, meta).n)}`,
      }
    : {};
  const yourRatio = inputs.weeklyRent > 0 ? inputs.price / (inputs.weeklyRent * 52) : null;
  const yourYield = inputs.price > 0 && inputs.weeklyRent > 0 ? (inputs.weeklyRent * 52) / inputs.price : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="px-1">
        <h1>Rent or buy?</h1>
        <p className="mt-2 max-w-3xl text-muted">
          Compares what each choice costs over your horizon. Every input can be edited. Defaults marked as placeholders are
          illustrations, not market data, and not a forecast.
        </p>
      </div>

      <section className="sheet card" aria-labelledby="context-title">
        <h2 id="context-title">
          {row ? `Market context: ${titleCase(row.suburb)} ${row.postcode}, ${SEGMENT_SHORT[row.segment].toLowerCase()}` : 'Market context'}
        </h2>
        {suburbId && !row && <p className="mt-2 text-sm">No suburb with the id “{suburbId}” is in the current data.</p>}
        <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
          {row && marketRatio && marketYield && (
            <>
              <div>
                <dt className="text-sm text-muted">Suburb price to rent</dt>
                <dd className="text-2xl font-bold">
                  {marketRatio.value === null ? <span className="text-base text-muted">{marketRatio.reason}</span> : formatDecimal(marketRatio.value)}
                  <SampleSize n={marketRatio.n} />
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Suburb gross yield (before costs)</dt>
                <dd className="text-2xl font-bold">
                  {marketYield.value === null ? <span className="text-base text-muted">{marketYield.reason}</span> : formatPct(marketYield.value, 2)}
                  <SampleSize n={marketYield.n} />
                </dd>
              </div>
            </>
          )}
          <div>
            <dt className="text-sm text-muted">Price to rent from your inputs</dt>
            <dd className="text-2xl font-bold">{formatDecimal(yourRatio)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Gross yield from your inputs (before costs)</dt>
            <dd className="text-2xl font-bold">{formatPct(yourYield, 2)}</dd>
          </div>
        </dl>
        {row && <PostcodeNote className="mt-2" />}
        {row && <ShareWarning row={row} className="mt-2" />}
        <p className="mt-2 text-sm text-muted">
          {row?.prestige === true && 'Prestige suburb: the yield is indicative only. '}
          {row && defaults.origin.price === 'suburb' && `${priceBasisText(row)} `}
          {YIELD_NOTE}
        </p>
        <div className="mt-3">
          <SuburbSearch
            label={row ? 'Prefill from another suburb' : 'Prefill from a suburb'}
            suburbs={suburbs}
            exclude={row ? [row.id] : []}
            onPick={(id) => setParams({ suburb: id }, { replace: true })}
          />
          {row && (
            <p className="mt-2 text-sm">
              <Link to={`/suburb/${row.id}`} className="link tap">
                Back to the suburb page
              </Link>
            </p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <form className="sheet card grid content-start gap-5" onSubmit={(e) => e.preventDefault()} aria-label="Assumptions">
          {GROUPS.map((group) => (
            <fieldset key={`${group.title}-${row?.id ?? ''}`} className="grid gap-3">
              <legend className="mb-2 font-semibold">{group.title}</legend>
              {group.fields.map((spec) => (
                <Field
                  key={spec.key}
                  spec={spec}
                  value={inputs[spec.key]}
                  origin={defaults.origin[spec.key]}
                  source={sources[spec.key] ?? ''}
                  edited={inputs[spec.key] !== defaults.inputs[spec.key]}
                  onCommit={(v) => update(spec.key, v)}
                />
              ))}
            </fieldset>
          ))}
          <button type="button" className="btn" onClick={() => setParams(row ? { suburb: row.id } : {}, { replace: true })}>
            Reset to defaults
          </button>
        </form>

        <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-5">
          <section className="sheet card" aria-labelledby="result-title">
            <h2 id="result-title">After {horizon} years</h2>
            <p className="mt-2 text-lg" aria-live="polite">
              {Math.abs(gap) < 1 ? (
                'Buying and renting cost about the same on these assumptions.'
              ) : (
                <>
                  <strong>{gap > 0 ? 'Buying' : 'Renting'}</strong> comes out <strong>{formatAud(Math.abs(gap))}</strong> ahead on
                  these assumptions.
                </>
              )}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <h3>Buying: net cost</h3>
                <p className="text-3xl font-bold">
                  <BigNumber value={final.buyNetCost} format={formatAud} />
                </p>
                <ul className="mt-1 text-sm text-muted">
                  <li>Interest {formatAud(final.interestPaid)}</li>
                  <li>Ownership costs {formatAud(final.ownershipPaid)}</li>
                  <li>Purchase costs {formatAud(final.purchaseCosts)}</li>
                  <li>
                    Less change in home value {formatAud(final.homeValue - inputs.price)}
                  </li>
                  <li>Equity at the end {formatAud(final.equity)}</li>
                </ul>
              </div>
              <div>
                <h3>Renting: net cost</h3>
                <p className="text-3xl font-bold">
                  <BigNumber value={final.rentNetCost} format={formatAud} />
                </p>
                <ul className="mt-1 text-sm text-muted">
                  <li>Rent paid {formatAud(final.rentPaid)}</li>
                  <li>
                    Less investment gain on {formatAud(result.deposit + final.purchaseCosts)}: {formatAud(final.investmentGain)}
                  </li>
                </ul>
              </div>
            </div>
            <p className="mt-4 text-sm">
              <strong>
                {result.breakEvenYear === null
                  ? `No break even within ${horizon} years: renting stays cheaper.`
                  : `Break even in year ${result.breakEvenYear}: the first year buying has cost no more than renting.`}
              </strong>
              {result.reversesLater && ' Renting becomes cheaper again in a later year.'}
              {` Monthly loan repayment ${formatAud(result.monthlyRepayment)}.`}
            </p>
            <p className="mt-1 text-sm text-muted">A negative net cost means you finish ahead of what you paid out.</p>
          </section>

          <section className="sheet card" aria-labelledby="chart-title">
            <h2 id="chart-title">Cumulative net cost</h2>
            <Suspense fallback={<p className="mt-3 text-muted">Loading chart…</p>}>
              <RvbChart years={result.years} breakEvenYear={result.breakEvenYear} />
            </Suspense>
            <DataTableToggle label="Cumulative net cost by year">
              <table className="table">
                <thead>
                  <tr>
                    {['Year', 'Buying: net cost', 'Renting: net cost', 'Interest paid', 'Equity', 'Rent paid'].map((h) => (
                      <th key={h} scope="col" className="num">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.years.map((y) => (
                    <tr key={y.year}>
                      <th scope="row" className="num">
                        {y.year}
                      </th>
                      {[y.buyNetCost, y.rentNetCost, y.interestPaid, y.equity, y.rentPaid].map((v, i) => (
                        <td key={i} className="num">
                          {formatAud(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </DataTableToggle>
          </section>

          <aside className="sheet card text-sm" aria-labelledby="note-title">
            <h2 id="note-title">Read this before relying on it</h2>
            <p className="mt-2">
              The result is only as good as the assumptions, and it ignores tax. It also leaves out selling costs, lender's
              mortgage insurance and changes in the interest rate, and it does not invest any difference between monthly rent
              and monthly ownership payments. Loan interest is charged monthly. Ownership costs follow the home's value; rent
              steps up once a year. This is not financial advice.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
