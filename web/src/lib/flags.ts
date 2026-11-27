import type { Suburb } from '../types/data';
import { SPANS_LGA_BELOW } from './constants';
import { isLowSample } from './filters';
import { formatPct } from './format';

export const spansLgas = (row: Suburb): boolean => row.lga_share !== null && row.lga_share < SPANS_LGA_BELOW;

/** Every reliability warning on a row, in plain words. */
export function flagsFor(row: Suburb): string[] {
  const flags: [boolean, string][] = [
    [isLowSample(row), 'Low sample'],
    [row.prestige === true, 'Prestige: yield indicative'],
    [row.suspect_yield === true, 'Suspect yield'],
    [row.unstable_growth === true, 'Unstable median growth'],
    [row.mix_shift === true, 'Mix shift'],
    [spansLgas(row), 'Spans several LGAs'],
    [row.share_low === true, `Main postcode has ${row.share === null ? 'only part' : `only ${formatPct(row.share, 0)}`} of sales`],
  ];
  return flags.filter(([on]) => on).map(([, label]) => label);
}
