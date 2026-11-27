// Land size and nearby amenities, worded so that unknown is never read as "none".
import type { Meta, Suburb } from '../types/data';
import { NO_STATION } from './constants';
import { formatArea, formatInt, formatKm } from './format';
import type { Stat } from './metrics';

export interface BlockStat extends Stat {
  low: number | null;
  high: number | null;
}

/** Typical block of houses sold. Not the size of any particular home. */
export function blockStat(row: Suburb, meta: Meta): BlockStat {
  const none = (reason: string): BlockStat => ({ value: null, low: null, high: null, n: row.n_land, reason });
  if (row.segment === 'unit') return none('Not reported for units');
  if (row.land_median === null || row.n_land === null || row.n_land < meta.thresholds.min_n) {
    return none('Not enough land size records');
  }
  return { value: row.land_median, low: row.land_p25, high: row.land_p75, n: row.n_land, reason: null };
}

export function blockText(row: Suburb, meta: Meta): string {
  const b = blockStat(row, meta);
  if (b.value === null) return b.reason!;
  const middle = b.low !== null && b.high !== null ? ` (middle half ${formatInt(b.low)} to ${formatArea(b.high)})` : '';
  return `Typical block ${formatArea(b.value)}${middle}`;
}

export const hasPosition = (row: Suburb): boolean => row.lat !== null && row.lon !== null;

export interface Nearby {
  kind: 'station' | 'hospital' | 'school';
  label: string;
  name: string | null;
  km: number | null;
  text: string;
}

export function nearby(row: Suburb): Nearby[] {
  const item = (kind: Nearby['kind'], label: string, name: string | null, km: number | null, unknown: string): Nearby => ({
    kind,
    label,
    name,
    km,
    text: name !== null && km !== null ? `${name}, ${formatKm(km)}` : unknown,
  });
  const unplaced = 'Location not available';
  return [
    item('station', 'Nearest station', row.station_name, row.km_station, hasPosition(row) ? NO_STATION : unplaced),
    item('hospital', 'Nearest public hospital site', row.hospital_name, row.km_hospital, unplaced),
    item('school', 'Nearest government school', row.school_name, row.km_school, unplaced),
  ];
}
