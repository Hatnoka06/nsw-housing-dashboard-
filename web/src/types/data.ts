// Data contract for web/public/data. Mirrors docs/DATA_DICTIONARY.md sections 4 and 9.
// When the pipeline changes a field, this file and the dictionary change together.
// Unknown extra fields are ignored. Land and location fields may be null, or absent
// when the amenity files have not been loaded, and then read as null.
import { z } from 'zod';

export const SEGMENTS = ['house_urban', 'unit', 'rural_house'] as const;
export const segmentSchema = z.enum(SEGMENTS);
export type Segment = z.infer<typeof segmentSchema>;

const num = z.number().nullable();
const count = z.number().int().nonnegative().nullable();
const flag = z.boolean().nullable();
/** Newer fields: null when missing. */
const optionalNum = z.number().nullable().default(null);
const optionalText = z.string().nullable().default(null);

export const suburbSchema = z.object({
  id: z.string().min(1),
  suburb: z.string().min(1),
  postcode: z.string().min(1),
  lga: z.string().min(1),
  lga_source: z.string(),
  lga_share: num,
  segment: segmentSchema,
  price: z.number().positive(),
  price_basis: z.enum(['12m', '24m']),
  price_median_24m: num,
  price_median_12m: num,
  price_p25_24m: num,
  price_p75_24m: num,
  n_price_24m: z.number().int().nonnegative(),
  n_price_12m: count,
  low_sample_price: z.boolean(),
  rent_median: num,
  n_rent: count,
  yield_12m: num,
  price_to_rent: num,
  low_sample_yield: flag,
  suspect_yield: flag,
  prestige: flag,
  rank_eligible_yield: flag,
  growth_1y: num,
  growth_3y_cagr: num,
  n_growth: count,
  unstable_growth: flag,
  mix_shift: flag,
  rank_eligible_growth: flag,
  gain_pa_median: num,
  gain_pa_p25: num,
  gain_pa_p75: num,
  n_pairs: count,
  hold_years_median: num,
  share: num,
  share_low: flag,
  // Typical land size of houses sold (square metres).
  land_median: optionalNum,
  land_p25: optionalNum,
  land_p75: optionalNum,
  n_land: optionalNum,
  // Representative point and straight line distances.
  lat: optionalNum,
  lon: optionalNum,
  centroid_rural: z.boolean().nullable().default(null),
  km_station: optionalNum,
  station_name: optionalText,
  km_hospital: optionalNum,
  hospital_name: optionalText,
  km_school: optionalNum,
  school_name: optionalText,
  n_school_2km: optionalNum,
});
export type Suburb = z.infer<typeof suburbSchema>;

export const suburbsSchema = z.array(suburbSchema).min(1);

const pointSchema = z.object({ name: z.string().nullable(), lat: z.number().nullable(), lon: z.number().nullable() });

export const amenitiesSchema = z.object({
  stations: z.array(pointSchema).default([]),
  hospitals: z.array(pointSchema).default([]),
  schools: z.array(pointSchema).default([]),
});
export type AmenityKind = keyof z.infer<typeof amenitiesSchema>;
export interface Point {
  name: string;
  lat: number;
  lon: number;
}
export type Amenities = Record<AmenityKind, Point[]>;

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const metaSchema = z.object({
  generated_at: z.string(),
  sales_window: z.object({
    start: dateString,
    end: dateString,
    months: z.number().int().positive(),
    rule_used: z.string(),
  }),
  rent_window: z.object({ start: dateString, end: dateString, months: z.number().int().positive() }),
  thresholds: z.object({
    min_n: z.number().int().positive(),
    yield_suspect_range: z.tuple([z.number(), z.number()]),
    prestige_price: z.number().positive(),
    growth_unstable: z.object({
      min_n: z.number().int().positive(),
      max_abs_1y: z.number(),
      max_abs_3y_cagr: z.number(),
      mix_shift_area: z.number(),
    }),
  }),
  counts: z.object({
    rows: z.number().int().nonnegative(),
    by_segment: z.record(z.string(), z.number().int().nonnegative()),
    with_yield: z.number().int().nonnegative(),
    lgas: z.number().int().nonnegative(),
  }),
  segments: z.record(z.string(), z.string()),
  sources: z.array(z.string()).min(1),
});
export type Meta = z.infer<typeof metaSchema>;
