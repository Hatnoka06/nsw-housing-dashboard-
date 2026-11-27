// A plain link to a property portal's own search page. Nothing is fetched or scraped.
import type { Meta, Suburb } from '../types/data';
import { priceRange, priceStat } from './metrics';

const ROUND = 50_000;

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The middle half of sales when known, otherwise 15% around the typical price; null if neither is reliable. */
export function searchPriceRange(row: Suburb, meta: Meta): [number, number] | null {
  const range = priceRange(row, meta);
  const price = priceStat(row, meta).value;
  const bounds: [number, number] | null =
    range.low !== null && range.high !== null
      ? [range.low, range.high]
      : price !== null
        ? [price * 0.85, price * 1.15]
        : null;
  if (!bounds) return null;
  return [Math.floor(bounds[0] / ROUND) * ROUND, Math.ceil(bounds[1] / ROUND) * ROUND];
}

export function portalSearchUrl(row: Suburb, meta: Meta): string {
  const type = row.segment === 'unit' ? 'apartment' : row.segment === 'rural_house' ? 'rural' : 'house';
  const url = new URL(`https://www.domain.com.au/sale/${slug(row.suburb)}-nsw-${row.postcode}/${type}/`);
  const range = searchPriceRange(row, meta);
  if (range) url.searchParams.set('price', `${range[0]}-${range[1]}`);
  return url.toString();
}
