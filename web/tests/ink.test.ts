import { describe, expect, it } from 'vitest';
import { inkLine, inkRect } from '../src/lib/ink';

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('the sketchbook pen', () => {
  it('draws the same line every time (seeded, SSR-safe)', () => {
    expect(inkLine(0, 0, 100, 0)).toBe(inkLine(0, 0, 100, 0));
    expect(inkLine(0, 0, 100, 0, { seed: 1 })).not.toBe(inkLine(0, 0, 100, 0, { seed: 2 }));
  });

  it('keeps the wobble within its amplitude', () => {
    const [, sy, , c1y, , c2y, , ey] = numbers(inkLine(0, 10, 200, 10, { amp: 0.6 }));
    for (const y of [sy, c1y, c2y, ey]) expect(Math.abs(y! - 10)).toBeLessThanOrEqual(0.61);
  });

  it('overshoots each end by at most the overshoot', () => {
    const [sx, , , , , , ex] = numbers(inkLine(0, 0, 100, 0, { amp: 0, overshoot: 4 }));
    expect(sx).toBeLessThanOrEqual(0);
    expect(sx).toBeGreaterThanOrEqual(-4);
    expect(ex).toBeGreaterThanOrEqual(100);
    expect(ex).toBeLessThanOrEqual(104);
  });

  it('frames a rectangle with four sides and one doubled corner', () => {
    expect(inkRect(0, 0, 100, 50).match(/M/g)).toHaveLength(5);
  });
});
