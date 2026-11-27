// Fixed text for the method page, copied from docs/DATA_DICTIONARY.md sections 6 and 7.
// Windows, thresholds and row counts are NOT written here: the page reads them from meta.json.
// The figures below are findings of one-off checks that meta.json does not carry, so they
// must be updated by hand when the dictionary changes.
import type { Meta } from '../types/data';

export function limitations(meta: Meta): string[] {
  const share = /lag_(\d+)pct/.exec(meta.sales_window.rule_used)?.[1];
  return [
    `Recent contracts are still being registered, so the newest weeks are incomplete by design. The end of the sales window is set ${share ? `by a rule: the latest date at which at least ${share}% of contracts have been registered` : `by the rule "${meta.sales_window.rule_used}"`}.`,
    'The 12 month price is the median for the whole primary postcode, not for the suburb alone. Suburbs that share a postcode show the same 12 month price, rent and yield. The 24 month median and price range are for the suburb itself.',
    'Suburbs are keyed by name. Name clashes across towns exist; the council area map resolves them by postcode, and split postcode suburbs are flagged. Resale gains and median price changes are grouped by suburb name.',
    'Yield is computed per postcode and attached to the suburb through its primary postcode.',
    'District codes 081 and 101 are assigned to The Hills Shire and Shoalhaven from suburb names, not from an official source. District 902 (Far West, 97 sales) is unmapped.',
    'Bond data is the weekly rent at lodgement of new bonds, not the stock of rents. New lettings run above in-place rents.',
    'Gross yield mixes dwelling sizes on both sides because bedroom counts are not in the sales data. It is before rates, insurance, strata and vacancy, so it is not a net return.',
    'Typical block is the land size of houses sold in the sales window, shown only where there are enough records. It is not the size of any particular home, and it is not reported for units.',
    'Distances are straight lines from one representative point in each suburb, not travel time. In large rural localities that point is only a rough guide.',
    'The station list covers Sydney, the Central Coast, the Hunter, the Illawarra and intercity lines. Where the nearest listed station is more than 50 km away the distance is left unknown, which does not mean there is none.',
    'Hospitals are public hospital sites only and schools are government schools only; private and Catholic providers are not in the sources.',
    'The hospital location source does not state a licence, so its reuse terms are unconfirmed.',
  ];
}

export const VALIDATION_TITLE = 'Checked against DCJ published figures (September 2025 quarter)';

export const VALIDATION: { measure: string; result: string }[] = [
  {
    measure: 'Median weekly rent by postcode (277 house and 197 unit postcodes with at least 30 bonds)',
    result: 'Correlation 0.999, median absolute difference 0.0%, 90th percentile 1.7% (house) and 2.2% (unit). The bond cleaning reproduces DCJ.',
  },
  {
    measure: 'Median sale price by contract date, July to September 2025',
    result: 'Correlation 0.9995 (non strata) and 0.985 (strata), median absolute difference 0.6% and 0.8%. Grouping by settlement date does not match (3%); contract date does.',
  },
  {
    measure: 'Gross yield from DCJ medians against this dashboard',
    result: 'Houses: 226 postcodes, correlation 0.97, median gap 0.04 percentage points. Units: 141 postcodes, correlation 0.91, median gap 0.09 points. The largest unit gaps (2008, 2144, 2027) come from small sale samples (35 to 47) or mix, which is why sample sizes and low sample flags are always shown.',
  },
];
