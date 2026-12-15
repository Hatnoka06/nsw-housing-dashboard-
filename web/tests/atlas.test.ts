import { describe, expect, it } from 'vitest';
import { atlasLayout, jitter, LAYOUTS } from '../src/lib/atlas';
import { storySteps } from '../src/lib/atlasStory';
import { meta, row, suburbs } from './fixtures';

describe('atlas layouts', () => {
  it('every row is either placed inside the unit box or in the tray, never at a made-up 0', () => {
    for (const l of LAYOUTS) {
      const a = atlasLayout(suburbs, meta, l);
      let tray = 0;
      for (let i = 0; i < suburbs.length; i++) {
        if (a.tray[i]) {
          tray++;
          expect(Number.isNaN(a.x[i]!)).toBe(true);
        } else {
          expect(a.x[i]!).toBeGreaterThanOrEqual(0);
          expect(a.x[i]!).toBeLessThanOrEqual(1);
          expect(a.y[i]!).toBeGreaterThanOrEqual(0);
          expect(a.y[i]!).toBeLessThanOrEqual(1);
        }
      }
      expect(a.trayCount).toBe(tray);
    }
  });

  it('a price with too few sales goes to the ladder tray; a missing gain goes to the yield × gain tray', () => {
    const thin = row({ id: 'thin', low_sample_price: true, n_price_24m: 5 });
    const noGain = row({ id: 'nogain', gain_pa_median: null, n_pairs: null });
    expect(atlasLayout([thin], meta, 'ladder').tray[0]).toBe(1);
    expect(atlasLayout([noGain], meta, 'yg').tray[0]).toBe(1);
    expect(atlasLayout([row({ id: 'nopoint', lat: null, lon: null })], meta, 'geo').tray[0]).toBe(1);
  });

  it('jitter is stable and inside 0..1', () => {
    expect(jitter('castle-hill-2154-house_urban')).toBe(jitter('castle-hill-2154-house_urban'));
    for (const r of suburbs.slice(0, 200)) {
      const j = jitter(r.id);
      expect(j).toBeGreaterThanOrEqual(0);
      expect(j).toBeLessThan(1);
    }
  });
});

describe('atlas story', () => {
  const lit = new Set(suburbs.map((r) => r.id));

  it('has one step per layout and no current-suburb sentence without a current suburb', () => {
    const steps = storySteps(suburbs, lit, meta, null);
    expect(steps.map((s) => s.layout)).toEqual([...LAYOUTS]);
    expect(steps.every((s) => s.here === null)).toBe(true);
  });

  it('places the current suburb on the ladder with its n', () => {
    const castle = suburbs.find((r) => r.id === 'castle-hill-2154-house_urban')!;
    const steps = storySteps(suburbs, lit, meta, castle);
    const ladder = steps.find((s) => s.layout === 'ladder')!;
    expect(ladder.here).toMatch(/^Castle Hill \(houses\) sits here: cheaper than \d+% of The Hills/);
    expect(ladder.here).toMatch(/n=\d/);
    expect(steps.find((s) => s.layout === 'geo')!.here).toMatch(/km from the Sydney CBD/);
  });
});
