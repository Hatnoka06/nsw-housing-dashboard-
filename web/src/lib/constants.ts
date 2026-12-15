// App rules that are NOT carried in meta.json. Data thresholds, windows and counts
// must come from meta.json; only add a value here when meta.json has no field for it.
import type { Segment } from '../types/data';

/** Reliability badge bands (BUILD_SPEC 5.2). The lower bound of "Low" is meta.thresholds.min_n. */
export const RELIABILITY = { high: 100, medium: 30 } as const;

/** "How this compares" shows a rank, not a percentile, for fewer suburbs than this. */
export const MIN_PERCENTILE_POOL = 30;

/** Below this LGA area share a suburb "spans LGAs" (data dictionary, lga_share). */
export const SPANS_LGA_BELOW = 0.9;

/** Outlier cut used by the pipeline: this many interquartile ranges (data dictionary, n_price). */
export const OUTLIER_IQR_MULTIPLE = 3;

/** Below this share of sales in the main postcode a row is share_low (data dictionary). */
export const SHARE_LOW_BELOW = 0.7;

/** Where the map tiles come from; index.html preconnects to it on the map page. */
export const TILE_ORIGIN = 'https://tiles.openfreemap.org';

export const MAX_COMPARE = 4;
export const PAGE_SIZE = 25;

export const SEGMENT_SHORT: Record<Segment, string> = {
  house_urban: 'House',
  unit: 'Unit',
  rural_house: 'Rural house',
};

export const FOOTER_DISCLAIMER =
  'Screening tool using historical sales and rental bond data. Not financial advice. Medians are not forecasts.';

export const YIELD_NOTE = 'Gross yield is before costs (rates, insurance, strata, maintenance and vacancy).';

export const PRESTIGE_BADGE = 'Yield indicative: rented homes here are smaller than homes sold';

export const ATTRIBUTION =
  'Contains data from NSW Valuer General, NSW Fair Trading, NSW Department of Education, Transport for NSW and NSW Health';

export const NOT_ADVICE = 'Not financial advice';

/** The data sources and their licences, shown in the footer. README.md quotes it word for word. */
export const FOOTER_CREDIT =
  'Contains data from NSW Valuer General (property sales) and NSW Fair Trading (rental bonds), licensed under CC BY 3.0 Australia; NSW Department of Education (schools) and Transport for NSW (stations), CC BY; ABS ASGS boundaries, CC BY 4.0. Hospital locations: NSW Health / AIHW MyHospitals (licence not specified). Screening tool using historical data. Not financial advice.';

export const DISTANCE_NOTE = 'Straight line distance from a point in the suburb, not travel time.';
export const NO_STATION = 'No listed station within 50 km';

/** Shown beside prices and yields. */
export const POSTCODE_NOTE = "Price and yield are based on the suburb's main postcode.";

/** The Finder's question: the hero, the loading screen and the static placeholder in index.html. */
export const FINDER_QUESTION = 'Which NSW suburbs deserve a closer look?';
