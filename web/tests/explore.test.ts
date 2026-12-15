import { describe, expect, it } from 'vitest';
import { buildWall, tileAt } from '../src/lib/explore';
import { slugOf } from '../src/lib/photoSlug';
import { meta, suburbs } from './fixtures';

describe('explore wall', () => {
  const wall = buildWall(suburbs, meta);

  it('places one plate per located suburb, each in its own cell', () => {
    const located = new Set(suburbs.filter((s) => s.lat != null && s.lon != null).map((s) => slugOf(s.suburb, s.postcode)));
    expect(wall.tiles).toHaveLength(located.size);
    const cells = new Set(wall.tiles.map((t) => `${t.col},${t.row}`));
    expect(cells.size).toBe(wall.tiles.length);
    for (const t of wall.tiles) expect(tileAt(wall, t.col, t.row)).toBe(t);
  });

  it('keeps geography: east is right, north is up', () => {
    const byLon = [...wall.tiles].map((t) => ({ t, r: suburbs.find((s) => s.id === t.id)! }));
    const west = byLon.reduce((a, b) => (b.r.lon! < a.r.lon! ? b : a));
    const east = byLon.reduce((a, b) => (b.r.lon! > a.r.lon! ? b : a));
    expect(west.t.col).toBeLessThan(east.t.col);
    const north = byLon.reduce((a, b) => (b.r.lat! > a.r.lat! ? b : a));
    const south = byLon.reduce((a, b) => (b.r.lat! < a.r.lat! ? b : a));
    expect(north.t.row).toBeLessThan(south.t.row);
  });

  it('never shows a price below the sample rule, and never as 0', () => {
    for (const t of wall.tiles) {
      if (t.price === null) expect(t.reliability).toBeNull();
      else {
        expect(t.price).toBeGreaterThan(0);
        expect(t.n!).toBeGreaterThanOrEqual(meta.thresholds.min_n);
      }
    }
  });
});
