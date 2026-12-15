// EXPLORE (Addendum 2 §3): every suburb's plate on one wall, laid out by real geography. Each
// suburb (one plate per suburb and postcode) takes the free grid cell nearest its own position, so
// the wall reads as NSW with the dense coast spread out just enough for every plate to show.
import type { Meta, Suburb } from '../types/data';
import { priceStat, reliability, type Reliability } from './metrics';
import { slugOf } from './photoSlug';

/** Grid cell size in degrees of latitude. */
export const CELL_DEG = 0.03;
const COS_LAT = Math.cos((33 * Math.PI) / 180);
const ORDER = { house_urban: 0, unit: 1, rural_house: 2 } as const;

export interface WallTile {
  slug: string;
  /** The row the card reads from: houses first, then units, then rural houses. */
  id: string;
  suburb: string;
  postcode: string;
  segment: Suburb['segment'];
  col: number;
  row: number;
  /** Median price or null below the sample rule (never 0). */
  price: number | null;
  n: number | null;
  reliability: Reliability | null;
}

export interface Wall {
  tiles: WallTile[];
  cols: number;
  rows: number;
  /** Suburbs without a position, left off the wall. */
  unplaced: number;
  at: Map<number, number>;
}

export function buildWall(all: readonly Suburb[], meta: Meta): Wall {
  const pick = new Map<string, Suburb>();
  let unplaced = new Set<string>();
  for (const r of all) {
    const slug = slugOf(r.suburb, r.postcode);
    if (r.lat == null || r.lon == null) {
      unplaced.add(slug);
      continue;
    }
    const had = pick.get(slug);
    if (!had || ORDER[r.segment] < ORDER[had.segment]) pick.set(slug, r);
  }
  unplaced = new Set([...unplaced].filter((s) => !pick.has(s)));
  const rows = [...pick.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const lons = rows.map(([, r]) => r.lon! * COS_LAT);
  const lats = rows.map(([, r]) => r.lat!);
  const x0 = Math.min(...lons);
  const y0 = Math.max(...lats);
  // Room around the extent for the dense coast to spread into.
  const pad = 12;
  const cols = Math.ceil((Math.max(...lons) - x0) / CELL_DEG) + pad * 2;
  const height = Math.ceil((y0 - Math.min(...lats)) / CELL_DEG) + pad * 2;
  const at = new Map<number, number>();
  const key = (c: number, r: number) => r * cols + c;
  const tiles: WallTile[] = [];
  rows.forEach(([slug, r], i) => {
    const c0 = Math.round((lons[i]! - x0) / CELL_DEG) + pad;
    const r0 = Math.round((y0 - lats[i]!) / CELL_DEG) + pad;
    // Nearest free cell, ring by ring; within a ring the closest by distance.
    let cell: [number, number] | null = null;
    for (let d = 0; !cell; d++) {
      let best = Infinity;
      for (let dc = -d; dc <= d; dc++) {
        for (let dr = -d; dr <= d; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== d) continue;
          const c = c0 + dc;
          const rr = r0 + dr;
          if (c < 0 || rr < 0 || c >= cols || rr >= height || at.has(key(c, rr))) continue;
          const dist = dc * dc + dr * dr;
          if (dist < best) {
            best = dist;
            cell = [c, rr];
          }
        }
      }
    }
    const p = priceStat(r, meta);
    at.set(key(cell[0], cell[1]), tiles.length);
    tiles.push({
      slug,
      id: r.id,
      suburb: r.suburb,
      postcode: r.postcode,
      segment: r.segment,
      col: cell[0],
      row: cell[1],
      price: p.value,
      n: p.n,
      reliability: p.value === null ? null : reliability(p.n, meta.thresholds.min_n, r.low_sample_price),
    });
  });
  return { tiles, cols, rows: height, unplaced: unplaced.size, at };
}

export const tileAt = (wall: Wall, col: number, row: number): WallTile | null => {
  if (col < 0 || row < 0 || col >= wall.cols || row >= wall.rows) return null;
  const i = wall.at.get(row * wall.cols + col);
  return i === undefined ? null : wall.tiles[i]!;
};
