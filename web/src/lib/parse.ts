// Checks the data files against the contract. Used by the page and by the data worker.
import { z } from 'zod';
import { amenitiesSchema, metaSchema, suburbsSchema, type Amenities, type Meta, type Point, type Suburb } from '../types/data';

export class DataError extends Error {
  constructor(
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'DataError';
  }
}

function fail(file: string, issues: readonly z.core.$ZodIssue[]): never {
  const details = issues.slice(0, 8).map((i) => {
    const path = i.path.join('.');
    return `${path || '(root)'}: ${i.message}`;
  });
  if (issues.length > details.length) details.push(`and ${issues.length - details.length} more`);
  throw new DataError(`${file} does not match the data contract.`, details);
}

function check<T>(schema: z.ZodType<T>, value: unknown, file: string): T {
  const result = schema.safeParse(value);
  return result.success ? result.data : fail(file, result.error.issues);
}

export const parseMeta = (value: unknown): Meta => check(metaSchema, value, 'meta.json');

function assertUniqueIds(rows: readonly Suburb[]) {
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) throw new DataError('suburbs.json has a duplicate id.', [row.id]);
    seen.add(row.id);
  }
}

export function parseSuburbs(value: unknown): Suburb[] {
  const rows = check(suburbsSchema, value, 'suburbs.json');
  assertUniqueIds(rows);
  return rows;
}

/** Points without a name or position cannot be drawn or picked, so they are dropped. */
export function parseAmenities(value: unknown): Amenities {
  const raw = check(amenitiesSchema, value, 'amenities.json');
  const usable = (list: (typeof raw)['stations']): Point[] =>
    list.filter((p): p is Point => p.name !== null && p.lat !== null && p.lon !== null);
  return { stations: usable(raw.stations), hospitals: usable(raw.hospitals), schools: usable(raw.schools) };
}

export type WorkerReply = { rows: Suburb[] } | { message: string; details: string[] };

export function readSuburbs(bytes: ArrayBuffer): Suburb[] {
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new DataError('suburbs.json is not valid JSON.');
  }
  return parseSuburbs(json);
}
