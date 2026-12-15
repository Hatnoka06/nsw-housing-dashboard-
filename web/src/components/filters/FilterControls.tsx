import { useId, useMemo, useState } from 'react';
import { useAmenities } from '../../hooks/useAmenities';
import { useData } from '../../hooks/useData';
import { DISTANCE_NOTE } from '../../lib/constants';
import {
  BUDGET_MAX,
  BUDGET_MIN,
  clampBudget,
  DEFAULT_FILTERS,
  priceToSlider,
  segmentsFor,
  SLIDER_STEPS,
  sliderToPrice,
  STATION_KM,
  typeFromSegments,
  type DwellingType,
  type Filters,
} from '../../lib/filters';
import { activeWeights } from '../../lib/finderParams';
import { formatAud, formatInt, formatPrice } from '../../lib/format';
import type { FilterMode } from '../../lib/savedState';
import { COMPONENTS, rebalanceWeights, type Component, type Goal } from '../../lib/score';
import type { Segment, Suburb } from '../../types/data';
import { LgaPicker } from '../LgaPicker';
import { InfoTip } from '../Tooltip';
import { BudgetLadder } from './BudgetLadder';
import { Check, DraftNumber, RangeFields, Segmented } from './Inputs';

const COMPONENT_LABEL: Record<Component, string> = { affordability: 'Affordability', yield: 'Gross yield', growth: 'Resale gain' };

function extent(rows: readonly Suburb[], read: (r: Suburb) => number | null): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const r of rows) {
    const v = read(r);
    if (v === null) continue;
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return lo <= hi ? [lo, hi] : null;
}

function useExtents() {
  const { suburbs, meta } = useData();
  return useMemo(() => {
    const priced = suburbs.filter((r) => !r.low_sample_price);
    const eligible = priced.filter((r) => r.rank_eligible_yield === true);
    const min = meta.thresholds.min_n;
    return {
      price: extent(priced, (r) => r.price),
      yield: extent(eligible, (r) => (r.yield_12m === null ? null : r.yield_12m * 100)),
      gain: extent(suburbs, (r) => (r.gain_pa_median !== null && (r.n_pairs ?? 0) >= min ? r.gain_pa_median * 100 : null)),
      ptr: extent(eligible, (r) => r.price_to_rent),
      land: extent(suburbs, (r) => r.land_median),
    };
  }, [suburbs, meta]);
}

const hint = (range: [number, number] | null, show: (v: number) => string) =>
  range ? `Data runs from ${show(range[0])} to ${show(range[1])}` : 'No data';

/** A log scale slider that shows its value and applies as it moves. */
function PriceSlider({ label, value, from, to, onChange }: { label: string; value: number; from: number; to: number; onChange: (v: number) => void }) {
  return (
    <input
      type="range"
      min={0}
      max={SLIDER_STEPS}
      step={5}
      value={priceToSlider(value, from, to)}
      aria-label={label}
      aria-valuetext={formatAud(value)}
      onChange={(e) => onChange(sliderToPrice(Number(e.target.value), from, to))}
    />
  );
}

function Location({ filters, change }: { filters: Filters; change: (p: Partial<Filters>) => void }) {
  const [wanted, setWanted] = useState(filters.nearStation !== null);
  const { data, failed } = useAmenities(wanted);
  const listId = useId();
  const [station, setStation] = useState(filters.nearStation ?? '');
  const [shownFor, setShownFor] = useState(filters.nearStation);
  if (shownFor !== filters.nearStation) {
    setShownFor(filters.nearStation);
    setStation(filters.nearStation ?? '');
  }
  const kmStation = filters.maxKmStation;
  const apply = (name: string) => {
    setStation(name);
    if (name === '') change({ nearStation: null });
    else if (data?.stations.some((s) => s.name === name)) change({ nearStation: name });
  };
  return (
    <details
      className="min-w-0"
      open={filters.nearStation !== null || kmStation !== null || filters.maxKmHospital !== null || filters.minSchools !== null || undefined}
    >
      <summary className="disclosure flex cursor-pointer items-center text-sm font-semibold">Near transport and services</summary>
      <p className="mt-1 text-xs text-muted">
        {DISTANCE_NOTE} <InfoTip label="About distances" text={`${DISTANCE_NOTE} Stations are train and metro stations, hospitals are public hospital sites and schools are government schools.`} />
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="text-sm">
          <label className="block font-semibold">
            Within {kmStation === null ? 'any distance' : `${kmStation} km`} of a station
            <input
              type="range"
              min={STATION_KM.min}
              max={STATION_KM.max + STATION_KM.step}
              step={STATION_KM.step}
              value={kmStation ?? STATION_KM.max + STATION_KM.step}
              aria-valuetext={kmStation === null ? 'Any distance' : `${kmStation} kilometres`}
              onChange={(e) => {
                const v = Number(e.target.value);
                change({ maxKmStation: v > STATION_KM.max ? null : v });
              }}
            />
          </label>
          <DraftNumber value={kmStation} placeholder="km, or leave blank" aria-label="Maximum kilometres to a station" onCommit={(maxKmStation) => change({ maxKmStation })} />
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Within km of a public hospital site</span>
          <DraftNumber value={filters.maxKmHospital} placeholder="Any" onCommit={(maxKmHospital) => change({ maxKmHospital })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">At least this many government schools within 2 km</span>
          <DraftNumber value={filters.minSchools} placeholder="Any" onCommit={(minSchools) => change({ minSchools })} />
        </label>
        <div className="text-sm">
          <label className="block">
            <span className="mb-1 block font-semibold">Near this station</span>
            <input
              type="search"
              className="field"
              list={listId}
              placeholder="Type a station name"
              value={station}
              onFocus={() => setWanted(true)}
              onChange={(e) => apply(e.target.value)}
            />
          </label>
          <datalist id={listId}>
            {data?.stations.map((s) => (
              <option key={s.name} value={s.name} />
            ))}
          </datalist>
          {failed && <p className="mt-1 text-xs text-muted">The station list could not be loaded.</p>}
          <label className="mt-1 block text-xs text-muted">
            Radius {filters.nearKm} km
            <input
              type="range"
              min={STATION_KM.min}
              max={STATION_KM.max}
              step={STATION_KM.step}
              value={filters.nearKm}
              onChange={(e) => change({ nearKm: Number(e.target.value) })}
            />
          </label>
        </div>
      </div>
    </details>
  );
}

export function FilterControls({
  filters,
  change,
  mode,
}: {
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
  mode: FilterMode;
}) {
  const { meta, lgas, hasLocations } = useData();
  const ranges = useExtents();
  const advanced = mode === 'advanced';
  const segments = new Set(segmentsFor(filters.type, filters.rural));
  const toggleSegment = (s: Segment, on: boolean) => {
    const next = new Set(segments);
    if (on) next.add(s);
    else next.delete(s);
    // At least one dwelling type stays selected.
    if (next.size) change(typeFromSegments(next));
  };
  const goals: [Goal, string][] = [
    ['live', 'Live in it'],
    ['invest', 'Invest'],
  ];
  if (advanced || filters.goal === 'custom') goals.push(['custom', 'Custom']);
  const weights = activeWeights(filters);
  const minN = meta.thresholds.min_n;
  const priceFrom = ranges.price?.[0] ?? BUDGET_MIN;
  const priceTo = ranges.price?.[1] ?? BUDGET_MAX;

  return (
    <form className="grid gap-5" onSubmit={(e) => e.preventDefault()} aria-label="Search settings">
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <div className="min-w-0">
          <label htmlFor="budget" className="mb-1 block text-sm font-semibold">
            Budget (maximum price): {filters.budget === null ? 'any' : formatPrice(filters.budget)}
          </label>
          <DraftNumber
            id="budget"
            value={filters.budget}
            placeholder="Any budget"
            onCommit={(v) => change({ budget: v === null ? null : clampBudget(v) })}
          />
          <BudgetLadder filters={filters} />
          <PriceSlider
            label="Budget slider, logarithmic scale"
            value={filters.budget ?? BUDGET_MAX}
            from={BUDGET_MIN}
            to={BUDGET_MAX}
            onChange={(budget) => change({ budget })}
          />
          <div className="flex justify-between text-xs text-muted">
            <span>{formatAud(BUDGET_MIN)}</span>
            <span>{formatPrice(BUDGET_MAX)}</span>
          </div>
        </div>

        {advanced ? (
          <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-semibold">Dwelling types</legend>
            <Check label="Houses" checked={segments.has('house_urban')} onChange={(v) => toggleSegment('house_urban', v)} />
            <Check label="Units" checked={segments.has('unit')} onChange={(v) => toggleSegment('unit', v)} />
            <Check label="Rural and acreage (price only)" checked={segments.has('rural_house')} onChange={(v) => toggleSegment('rural_house', v)} />
          </fieldset>
        ) : (
          <Segmented<DwellingType>
            legend="Dwelling type"
            options={[
              ['house', 'House'],
              ['unit', 'Unit'],
              ['both', 'Both'],
            ]}
            value={filters.type}
            onChange={(type) => change({ type, rural: false })}
          />
        )}

        <div className="grid content-start gap-2">
          <Segmented<Goal>
            legend="Goal"
            options={goals}
            value={filters.goal}
            onChange={(goal) => change({ goal, custom: goal === 'custom' ? weights : filters.custom })}
          />
          {filters.goal === 'custom' ? (
            <fieldset className="grid gap-1">
              <legend className="sr-only">Custom weights, always adding to 100</legend>
              {COMPONENTS.map((c) => (
                <label key={c} className="grid grid-cols-[6.5rem_1fr_2.8rem] items-center gap-2 text-sm">
                  <span>{COMPONENT_LABEL[c]}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={filters.custom[c]}
                    onChange={(e) => change({ custom: rebalanceWeights(filters.custom, c, Number(e.target.value)) })}
                  />
                  <span className="text-right">{filters.custom[c]}%</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-xs text-muted">
              Score weights: {COMPONENTS.map((c) => `${COMPONENT_LABEL[c].toLowerCase()} ${weights[c]}%`).join(', ')}.
            </p>
          )}
        </div>

        <LgaPicker all={lgas} selected={filters.lgas} onChange={(next) => change({ lgas: next })} />
      </div>

      {hasLocations && <Location filters={filters} change={change} />}

      {advanced && (
        <>
          <div className="grid gap-5 border-t border-line pt-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">Suburb name or postcode</span>
              <input
                type="search"
                className="field"
                value={filters.search}
                placeholder="Contains…"
                onChange={(e) => change({ search: e.target.value })}
              />
            </label>
            <RangeFields
              legend="Price range, $"
              hint={hint(ranges.price, formatPrice)}
              min={filters.priceMin}
              max={filters.priceMax}
              onChange={(priceMin, priceMax) => change({ priceMin, priceMax })}
            >
              <PriceSlider
                label="Minimum price slider, logarithmic scale"
                value={filters.priceMin ?? priceFrom}
                from={priceFrom}
                to={priceTo}
                onChange={(v) => change({ priceMin: v <= priceFrom ? null : v })}
              />
              <PriceSlider
                label="Maximum price slider, logarithmic scale"
                value={filters.priceMax ?? priceTo}
                from={priceFrom}
                to={priceTo}
                onChange={(v) => change({ priceMax: v >= priceTo ? null : v })}
              />
            </RangeFields>
            <RangeFields
              legend="Gross yield, % (before costs)"
              hint={hint(ranges.yield, (v) => `${v.toFixed(1)}%`)}
              min={filters.yieldMin}
              max={filters.yieldMax}
              onChange={(yieldMin, yieldMax) => change({ yieldMin, yieldMax })}
            />
            <RangeFields
              legend="Annual resale gain, %"
              hint={hint(ranges.gain, (v) => `${v.toFixed(1)}%`)}
              min={filters.gainMin}
              max={filters.gainMax}
              allowNegative
              onChange={(gainMin, gainMax) => change({ gainMin, gainMax })}
            />
            <RangeFields
              legend="Price to rent"
              hint={hint(ranges.ptr, (v) => v.toFixed(1))}
              min={filters.ptrMin}
              max={filters.ptrMax}
              onChange={(ptrMin, ptrMax) => change({ ptrMin, ptrMax })}
            />
            <RangeFields
              legend="Typical block, m² (houses)"
              hint={hint(ranges.land, (v) => formatInt(v))}
              min={filters.landMin}
              max={filters.landMax}
              onChange={(landMin, landMax) => change({ landMin, landMax })}
            />
            <div className="text-sm">
              <label className="block font-semibold">
                Minimum sales behind the price: {formatInt(filters.minN ?? minN)}
                <input
                  type="range"
                  min={minN}
                  max={300}
                  step={5}
                  value={Math.max(minN, filters.minN ?? minN)}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    change({ minN: v <= minN ? null : v });
                  }}
                />
              </label>
              <DraftNumber value={filters.minN} placeholder={`${minN} (default)`} aria-label="Minimum sales behind the price" onCommit={(v) => change({ minN: v })} />
            </div>
          </div>
          <fieldset className="grid gap-x-6 gap-y-1 border-t border-line pt-3 sm:grid-cols-2 xl:grid-cols-3">
            <legend className="sr-only">Which suburbs to include</legend>
            <Check label="Include low sample suburbs (never ranked)" checked={filters.includeLow} onChange={(includeLow) => change({ includeLow })} />
            <Check label="Include prestige suburbs" checked={filters.includePrestige} onChange={(includePrestige) => change({ includePrestige })} />
            <Check label="Include suspect yields" checked={filters.includeSuspect} onChange={(includeSuspect) => change({ includeSuspect })} />
            <Check label="Include unstable growth" checked={filters.includeUnstable} onChange={(includeUnstable) => change({ includeUnstable })} />
            <Check label="Include suburbs that span several LGAs" checked={filters.includeSpanning} onChange={(includeSpanning) => change({ includeSpanning })} />
            <button type="button" className="btn justify-self-start" onClick={() => change(DEFAULT_FILTERS)}>
              Restore safe defaults
            </button>
          </fieldset>
        </>
      )}
    </form>
  );
}
