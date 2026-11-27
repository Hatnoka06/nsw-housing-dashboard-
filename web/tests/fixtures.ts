import { readFileSync } from 'node:fs';
import { buildDataset, parseAmenities, parseMeta, parseSuburbs } from '../src/lib/loadData';
import type { Suburb } from '../src/types/data';

const read = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));

export const rawSuburbs = () => read('suburbs.json') as Record<string, unknown>[];
export const rawMeta = () => read('meta.json');
export const rawAmenities = () => read('amenities.json');
export const amenities = parseAmenities(rawAmenities());

export const meta = parseMeta(rawMeta());
export const suburbs = parseSuburbs(rawSuburbs());
export const dataset = buildDataset(meta, suburbs);

/** A healthy house row; override what a test cares about. */
export function row(over: Partial<Suburb> = {}): Suburb {
  return {
    id: 'test-2000-house_urban',
    suburb: 'TEST',
    postcode: '2000',
    lga: 'Testshire',
    lga_source: 'abs_sal2021_lga2025',
    lga_share: 1,
    segment: 'house_urban',
    price: 1_000_000,
    price_basis: '12m',
    price_median_24m: 990_000,
    price_median_12m: 1_000_000,
    price_p25_24m: 850_000,
    price_p75_24m: 1_200_000,
    n_price_24m: 200,
    n_price_12m: 110,
    low_sample_price: false,
    rent_median: 700,
    n_rent: 90,
    yield_12m: 0.0364,
    price_to_rent: 27.5,
    low_sample_yield: false,
    suspect_yield: false,
    prestige: false,
    rank_eligible_yield: true,
    growth_1y: 0.04,
    growth_3y_cagr: 0.05,
    n_growth: 110,
    unstable_growth: false,
    mix_shift: false,
    rank_eligible_growth: true,
    gain_pa_median: 0.06,
    gain_pa_p25: 0.02,
    gain_pa_p75: 0.09,
    n_pairs: 40,
    hold_years_median: 3.2,
    share: 1,
    share_low: false,
    land_median: 600,
    land_p25: 500,
    land_p75: 700,
    n_land: 150,
    lat: -33.8,
    lon: 151,
    centroid_rural: false,
    km_station: 1.5,
    station_name: 'Test',
    km_hospital: 5,
    hospital_name: 'Test Hospital',
    km_school: 0.5,
    school_name: 'Test Public School',
    n_school_2km: 3,
    ...over,
  };
}
