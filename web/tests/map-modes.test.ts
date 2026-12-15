import { describe, expect, it } from 'vitest';
import { HOTSPOT_BELOW, valueHotspots } from '../src/lib/analysis/hotspots';
import { BIVARIATE_SIZES, BIVARIATE_STEPS, mapData, NO_VALUE } from '../src/lib/mapData';
import { meta, row, suburbs } from './fixtures';

describe('value hotspots', () => {
  it('flags only rows at least 15% below the neighbour median, same type, high reliability', () => {
    const hs = valueHotspots(suburbs, meta);
    console.log('hotspots', hs.length, hs.slice(0, 5).map((h) => `${h.id} ${h.diff.toFixed(2)} n=${h.neighbours}`));
    for (const h of hs) {
      expect(h.diff).toBeLessThanOrEqual(-HOTSPOT_BELOW);
      expect(h.neighbours).toBeGreaterThanOrEqual(3);
      const r = suburbs.find((s) => s.id === h.id)!;
      expect(r.centroid_rural).not.toBe(true);
    }
  });

  it('never uses a row without a ranked yield', () => {
    const a = row({ id: 'x', rank_eligible_yield: false });
    expect(valueHotspots([a], meta)).toEqual([]);
  });
});

describe('bivariate yield × gain', () => {
  const d = mapData(suburbs, 'yg', meta);
  it('uses three lightness steps and three sizes; missing is grey, never a step', () => {
    expect(d.bivariate).not.toBeNull();
    const placed = d.dots.length;
    const total = d.bivariate!.cells.flat().reduce((a, b) => a + b, 0);
    expect(total + d.withoutValue).toBe(placed);
    for (const dot of d.dots) {
      if (dot.colour === NO_VALUE) continue;
      expect(BIVARIATE_STEPS).toContain(dot.colour);
      expect(BIVARIATE_SIZES).toContain(dot.radius);
    }
    console.log('bivariate cells', JSON.stringify(d.bivariate!.cells), 'without', d.withoutValue);
  });
});
