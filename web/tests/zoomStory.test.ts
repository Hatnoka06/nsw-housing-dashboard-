import { describe, expect, it } from 'vitest';
import { NSW, SYDNEY, zoomSteps } from '../src/lib/zoomStory';
import { meta, suburbs } from './fixtures';

describe('map zoom story', () => {
  const lit = new Set(suburbs.map((s) => s.id));
  const castle = suburbs.find((s) => s.id === 'castle-hill-2154-house_urban')!;

  it('runs NSW → Sydney → LGA → suburb with a current suburb', () => {
    const steps = zoomSteps(suburbs, lit, meta, castle);
    expect(steps.map((s) => s.key)).toEqual(['nsw', 'sydney', 'lga', 'suburb']);
    expect(steps[0]!.bounds).toEqual(NSW);
    expect(steps[1]!.bounds).toEqual(SYDNEY);
    expect(steps[3]!.note).toMatch(/Castle Hill \(houses\): typical price \$[\d,.]+[MK]?, from [\d,]+ sales\. It matches your filters\./);
    // The LGA box holds the suburb.
    const [[w, s], [e, n]] = steps[2]!.bounds;
    expect(castle.lon!).toBeGreaterThan(w);
    expect(castle.lon!).toBeLessThan(e);
    expect(castle.lat!).toBeGreaterThan(s);
    expect(castle.lat!).toBeLessThan(n);
  });

  it('stops at Sydney without a current suburb, and says so when nothing matches', () => {
    const steps = zoomSteps(suburbs, new Set(), meta, null);
    expect(steps).toHaveLength(2);
    expect(steps[0]!.note).toBe('No suburb on the map matches the current filters.');
  });

  it('states shares that add up from its own counts', () => {
    const note = zoomSteps(suburbs, lit, meta, null)[1]!.note;
    const [west, total] = note.match(/[\d,]+/g)!.map((x) => Number(x.replace(/,/g, '')));
    expect(west).toBeLessThanOrEqual(total!);
  });
});
