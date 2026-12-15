// Photo credits (public/photos/credits.json, written by scripts/fetch-photos.mjs). Loaded once,
// on demand; a suburb without an entry uses its sketch plate instead.
import { useEffect, useState } from 'react';
import { slugOf } from './photoSlug';

export type PhotoCredit = {
  suburb: string;
  postcode: string;
  lga: string;
  title: string;
  author: string;
  licence: string;
  licenceUrl: string | null;
  source: string;
  wikidata: string;
  v: number;
  sizes: { '3x2': number[] };
  lqip: string;
};

let promise: Promise<Record<string, PhotoCredit>> | null = null;
// Kept once loaded, so a later mount (the next suburb) renders its placeholder on the first frame.
let loaded: Record<string, PhotoCredit> | null = null;

export function loadCredits(): Promise<Record<string, PhotoCredit>> {
  promise ??= fetch(`${import.meta.env.BASE_URL}photos/credits.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((c: Record<string, PhotoCredit>) => (loaded = c));
  return promise;
}

export function useCredits(): Record<string, PhotoCredit> | null {
  const [credits, setCredits] = useState<Record<string, PhotoCredit> | null>(loaded);
  useEffect(() => {
    let live = true;
    void loadCredits().then((c) => live && setCredits(c));
    return () => {
      live = false;
    };
  }, []);
  return credits;
}

/** The credit line every photo carries: "photo: J. Smith, CC BY-SA 4.0". */
export function creditLine(c: Pick<PhotoCredit, 'author' | 'licence'>): string {
  const author = c.author.length > 48 ? `${c.author.slice(0, 46)}…` : c.author;
  return `photo: ${author}, ${c.licence}`;
}

export function photoFor(credits: Record<string, PhotoCredit> | null, suburb: string, postcode: string): PhotoCredit | null {
  return credits?.[slugOf(suburb, postcode)] ?? null;
}
