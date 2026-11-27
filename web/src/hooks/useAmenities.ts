import { useEffect, useState } from 'react';
import { loadAmenities } from '../lib/loadData';
import type { Amenities } from '../types/data';

/** Loads amenities.json the first time something on the page needs it. */
export function useAmenities(wanted: boolean): { data: Amenities | null; failed: boolean } {
  const [data, setData] = useState<Amenities | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!wanted || data) return;
    let live = true;
    loadAmenities(import.meta.env.BASE_URL).then(
      (a) => live && setData(a),
      (e: unknown) => {
        console.warn(e);
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [wanted, data]);
  return { data, failed };
}
