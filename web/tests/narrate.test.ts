// The narrator says only what the data and the page support. Real, low-n and missing-data cases.
import { describe, expect, it } from 'vitest';
import { evidencePhrase, narrateBudget, narrateSuburb, postcodeNeighbours, TAB_INTRO } from '../src/lib/narrate';
import { positionsFor } from '../src/lib/position';
import { meta, row, suburbs } from './fixtures';
import { formatInt, formatPct, formatPrice } from '../src/lib/format';

const find = (id: string) => {
  const r = suburbs.find((s) => s.id === id);
  if (!r) throw new Error(`no ${id}`);
  return r;
};

describe('narrator: a real, well-evidenced suburb', () => {
  const dubbo = find('dubbo-2830-house_urban');
  const { headline, lines } = narrateSuburb(dubbo, suburbs, meta, positionsFor(dubbo, suburbs, meta));
  const text = lines.map((l) => l.text).join(' ');

  it('states the shown price with its n, and a strong headline', () => {
    expect(text).toContain(formatPrice(dubbo.price));
    expect(text).toContain(`based on ${formatInt(dubbo.n_price_12m)} sales`);
    expect(headline).toMatch(/strong evidence base for houses/);
  });

  it('says yield is before costs and comes from the postcode', () => {
    expect(text).toContain(`${formatPct(dubbo.yield_12m)} before costs`);
    expect(text).toContain('Rent comes from postcode 2830');
  });

  it('names its place in the council in plain words', () => {
    expect(text).not.toMatch(/houses suburbs|1st most/);
    expect(text).toMatch(/house suburbs in Dubbo/);
  });

  it('calls resale gain history, not a forecast', () => {
    expect(text).toMatch(/history, not a forecast/);
  });

  it('never states a number that is not one of the row figures, its n or a position', () => {
    const allowed = new Set(
      [dubbo.price, dubbo.n_price_12m, dubbo.n_price_24m, dubbo.yield_12m, dubbo.gain_pa_median, dubbo.n_pairs, dubbo.postcode, 12, 24]
        .filter((v): v is number | string => v !== null)
        .map(String),
    );
    const pos = positionsFor(dubbo, suburbs, meta).price.lga;
    if (pos.rank) allowed.add(String(pos.rank));
    if (pos.percentile !== null) allowed.add(String(Math.round(pos.percentile)));
    allowed.add(String(pos.pool));
    const yieldN = Math.min(dubbo.n_price_12m ?? 0, dubbo.n_rent ?? 0);
    allowed.add(String(yieldN));
    for (const raw of text.match(/\d[\d,.]*/g) ?? []) {
      const n = raw.replace(/[,]/g, '').replace(/\.$/, '');
      const asPrice = formatPrice(dubbo.price).replace(/[^\d.]/g, '');
      const ok =
        allowed.has(n) ||
        n === asPrice ||
        n === formatPct(dubbo.yield_12m).replace('%', '') ||
        n === formatPct(dubbo.gain_pa_median).replace('%', '');
      expect(ok, `unexpected number ${raw} in: ${text}`).toBe(true);
    }
  });
});

describe('narrator: a low-n suburb', () => {
  const thin = row({ n_price_12m: 24, n_price_24m: 24, price_basis: '24m', price: 700_000, n_rent: 22, yield_12m: 0.04, n_pairs: 21, gain_pa_median: 0.05 });
  const { headline, lines } = narrateSuburb(thin, [thin], meta);

  it('says to treat it as rough and flags the lines', () => {
    expect(lines[0]!.text).toContain('based on 24 sales, so treat this as rough');
    expect(lines[0]!.tone).toBe('caution');
    expect(headline).toMatch(/evidence is thin/);
  });

  it('evidence wording steps with n', () => {
    expect(evidencePhrase(24)).toMatch(/rough/);
    expect(evidencePhrase(60)).toMatch(/fair sample/);
    expect(evidencePhrase(400)).toBe('based on 400 sales');
  });
});

describe('narrator: missing data', () => {
  const rural = row({ segment: 'rural_house', price: 410_000, low_sample_price: true, n_price_24m: 6, rent_median: null, n_rent: null, yield_12m: null, gain_pa_median: null, n_pairs: null });
  const { headline, lines } = narrateSuburb(rural, [rural], meta);
  const text = lines.map((l) => l.text).join(' ');

  it('says the price is missing instead of showing 0', () => {
    expect(text).toContain('too few sales of rural homes');
    expect(text).not.toMatch(/\$0\b|0\.0%|410/);
    expect(headline).toMatch(/Not enough evidence/);
  });

  it('explains there is no rent data for rural homes', () => {
    expect(text).toContain('no rent data for rural homes');
  });

  it('says there are too few repeat sales', () => {
    expect(text).toContain('too few repeat sales');
  });
});

describe('narrator helpers', () => {
  it('lists the other suburbs in the postcode', () => {
    const a = row({ suburb: 'ALPHA', postcode: '2999', id: 'a' });
    const b = row({ suburb: 'BETA', postcode: '2999', id: 'b' });
    const c = row({ suburb: 'GAMMA', postcode: '2000', id: 'c' });
    expect(postcodeNeighbours(a, [a, b, c])).toEqual(['Beta']);
  });

  it('describes the budget with the ladder counts', () => {
    const within = suburbs.slice(0, 3);
    const stretch = suburbs.slice(3, 5);
    expect(narrateBudget(1_500_000, within, stretch, suburbs, meta)).toMatch(/^At \$1\.5M, 3 suburbs fit; 2 more stretch\./);
  });

  it('has an intro for every tab', () => {
    for (const t of Object.values(TAB_INTRO)) expect(t.length).toBeGreaterThan(20);
  });
});
