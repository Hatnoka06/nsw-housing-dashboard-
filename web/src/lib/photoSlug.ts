// The asset key shared by photos and plates. Must match slugOf in scripts/fetch-photos.mjs.
export function slugOf(suburb: string, postcode: string): string {
  const name = suburb
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/,.*$/, '')
    .replace(/\bsaint\b/g, 'st')
    .replace(/\bmount\b/g, 'mt')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/ /g, '-');
  return `${name}-${postcode}`;
}
