import { describe, expect, it } from 'vitest';
import { blockStat, blockText, nearby } from '../src/lib/location';
import { portalSearchUrl, searchPriceRange } from '../src/lib/portal';
import {
  MAX_SHORTLIST,
  parseMode,
  parsePresets,
  parseShortlist,
  read,
  savePreset,
  toggleShortlist,
  write,
} from '../src/lib/savedState';
import { haversineKm } from '../src/lib/geo';
import { amenities, meta, rawAmenities, row, suburbs } from './fixtures';

const castle = suburbs.find((r) => r.id === 'castle-hill-2154-house_urban')!;

describe('new data fields', () => {
  it('reads land and location values', () => {
    expect(castle).toMatchObject({ land_median: 811, n_land: 796, station_name: 'Castle Hill' });
    expect(amenities.stations.length).toBeGreaterThan(300);
    expect(amenities.hospitals.length).toBeGreaterThan(200);
    expect(amenities.schools.length).toBeGreaterThan(2000);
    for (const list of Object.values(rawAmenities() as Record<string, object[]>)) {
      for (const point of list) expect(Object.keys(point).sort()).toEqual(['lat', 'lon', 'name']);
    }
  });

  it('agrees with the published distance to the nearest station', () => {
    const station = amenities.stations.find((s) => s.name === castle.station_name)!;
    // The published distance is to the nearest entrance, so the station point is close but not identical.
    expect(Math.abs(haversineKm(castle.lat!, castle.lon!, station.lat, station.lon) - castle.km_station!)).toBeLessThan(0.5);
  });
});

describe('typical block', () => {
  it('reads as a typical value with its middle half', () => {
    expect(blockText(castle, meta)).toBe('Typical block 811 m² (middle half 696 to 938 m²)');
    expect(blockStat(castle, meta).n).toBe(796);
  });

  it('is never shown for units or thin samples', () => {
    expect(blockStat(row({ segment: 'unit' }), meta).value).toBeNull();
    expect(blockStat(row({ n_land: 12 }), meta).value).toBeNull();
    expect(blockStat(row({ land_median: null, n_land: null }), meta).value).toBeNull();
  });
});

describe('nearby wording', () => {
  it('says unknown, never none, when no station is listed within 50 km', () => {
    const far = nearby(row({ km_station: null, station_name: null }))[0]!;
    expect(far.text).toBe('No listed station within 50 km');
    for (const r of suburbs.filter((x) => x.km_station === null && x.lat !== null).slice(0, 20)) {
      expect(nearby(r)[0]!.text).toBe('No listed station within 50 km');
    }
  });

  it('does not claim anything about a suburb with no position', () => {
    const lost = row({ lat: null, lon: null, km_station: null, station_name: null, km_hospital: null, hospital_name: null });
    expect(nearby(lost)[0]!.text).toBe('Location not available');
    expect(nearby(lost)[1]!.text).toBe('Location not available');
  });

  it('labels hospitals and schools precisely', () => {
    expect(nearby(castle).map((x) => x.label)).toEqual(['Nearest station', 'Nearest public hospital site', 'Nearest government school']);
  });
});

describe('portal search link', () => {
  it('prefills the suburb, dwelling type and price range', () => {
    const url = new URL(portalSearchUrl(castle, meta));
    expect(url.origin).toBe('https://www.domain.com.au');
    expect(url.pathname).toBe('/sale/castle-hill-nsw-2154/house/');
    expect(url.searchParams.get('price')).toBe('2100000-2900000');
    expect(portalSearchUrl(row({ suburb: "O'CONNELL", segment: 'unit' }), meta)).toContain('/sale/oconnell-nsw-2000/apartment/');
  });

  it('leaves the price out when no reliable figure exists', () => {
    const thin = row({ low_sample_price: true, n_price_24m: 3, price_p25_24m: null, price_p75_24m: null });
    expect(searchPriceRange(thin, meta)).toBeNull();
    expect(new URL(portalSearchUrl(thin, meta)).search).toBe('');
  });
});

describe('saved on this device', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };
  const broken = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('full');
    },
  };

  it('survives blocked storage and junk', () => {
    expect(read('x', broken)).toBeNull();
    expect(write('x', 1, broken)).toBe(false);
    const store = memory();
    store.setItem('x', '{not json');
    expect(read('x', store)).toBeNull();
    expect(parseShortlist('nope')).toEqual([]);
    expect(parsePresets([{ name: 1 }, { name: 'ok', query: 'a=1' }])).toEqual([{ name: 'ok', query: 'a=1' }]);
    expect(parseMode('weird')).toBe('simple');
  });

  it('keeps at most six suburbs on the shortlist', () => {
    let list: string[] = [];
    for (const id of 'abcdefgh') list = toggleShortlist(list, id);
    expect(list).toHaveLength(MAX_SHORTLIST);
    expect(toggleShortlist(list, 'a')).toHaveLength(5);
    expect(parseShortlist(['a', 'a', 2, 'b', 'c', 'd', 'e', 'f', 'g'])).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('round trips and replaces named presets', () => {
    const store = memory();
    let presets = savePreset([], ' First ', 'budget=1');
    presets = savePreset(presets, 'First', 'budget=2');
    presets = savePreset(presets, '   ', 'budget=3');
    expect(write('p', presets, store)).toBe(true);
    expect(parsePresets(read('p', store))).toEqual([{ name: 'First', query: 'budget=2' }]);
  });
});
