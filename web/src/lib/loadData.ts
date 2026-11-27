// Downloads the data files. The large one is read and checked in a worker, off the main thread.
import type { Amenities, Meta, Suburb } from '../types/data';
import { DataError, parseAmenities, parseMeta, parseSuburbs, readSuburbs, type WorkerReply } from './parse';

export { DataError, parseAmenities, parseMeta, parseSuburbs, readSuburbs };

async function download(url: string, file: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new DataError(`Could not download ${file}.`, ['Check your connection and reload the page.']);
  }
  if (!response.ok) throw new DataError(`Could not download ${file}.`, [`HTTP ${response.status}`]);
  return response;
}

async function getJson(url: string, file: string): Promise<unknown> {
  const response = await download(url, file);
  try {
    return await response.json();
  } catch {
    throw new DataError(`${file} is not valid JSON.`);
  }
}

/** Falls back to the main thread where a worker cannot start. */
function readInWorker(bytes: ArrayBuffer): Promise<Suburb[]> {
  if (typeof Worker === 'undefined') return Promise.resolve().then(() => readSuburbs(bytes));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./suburbs.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<WorkerReply>) => {
      worker.terminate();
      if ('rows' in e.data) resolve(e.data.rows);
      else reject(new DataError(e.data.message, e.data.details));
    };
    worker.onerror = () => {
      worker.terminate();
      try {
        resolve(readSuburbs(bytes));
      } catch (error) {
        reject(error);
      }
    };
    worker.postMessage(bytes);
  });
}

export interface Dataset {
  meta: Meta;
  suburbs: Suburb[];
  byId: Map<string, Suburb>;
  lgas: string[];
  /** The location fields are loaded; amenity features are hidden otherwise. */
  hasLocations: boolean;
}

export function buildDataset(meta: Meta, suburbs: Suburb[]): Dataset {
  return {
    meta,
    suburbs,
    byId: new Map(suburbs.map((r) => [r.id, r])),
    lgas: [...new Set(suburbs.map((r) => r.lga))].sort((a, b) => a.localeCompare(b)),
    hasLocations: suburbs.some((r) => r.lat !== null && r.km_school !== null),
  };
}

export const loadMeta = async (base: string): Promise<Meta> => parseMeta(await getJson(`${base}data/meta.json`, 'meta.json'));

export async function loadDataset(base: string, onMeta?: (meta: Meta) => void): Promise<Dataset> {
  const suburbsRequest = download(`${base}data/suburbs.json`, 'suburbs.json').then((r) => r.arrayBuffer());
  // Avoid an unhandled rejection if meta fails first.
  suburbsRequest.catch(() => undefined);
  const meta = await loadMeta(base);
  onMeta?.(meta);
  return buildDataset(meta, await readInWorker(await suburbsRequest));
}

let amenitiesRequest: Promise<Amenities> | null = null;

/** Loaded only when a map, a station picker or a nearby card needs it. */
export function loadAmenities(base: string): Promise<Amenities> {
  amenitiesRequest ??= getJson(`${base}data/amenities.json`, 'amenities.json')
    .then(parseAmenities)
    .catch((e: unknown) => {
      amenitiesRequest = null;
      throw e;
    });
  return amenitiesRequest;
}
