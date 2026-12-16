// Cleans the author of a Wikimedia Commons file for the credit line. Commons gives HTML, talk links and,
// for old uploads, a pasted Wikipedia signature ("Sardaka 02:05, 8 November 2010 (UTC)").
// Only the wrapping goes: a name, and any "at English Wikipedia" that identifies it, stays.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, n) => ENTITIES[n.toLowerCase()]);

export function cleanAuthor(raw) {
  let s = String(raw ?? '')
    // Machine-only text that Commons hides from readers.
    .replace(/<(\w+)[^>]*display:\s*none[^>]*>.*?<\/\1>/gis, '')
    .replace(/<[^>]+>/g, '');
  s = decode(s)
    .replace(/\s+/g, ' ')
    // "02:05, 8 November 2010 (UTC)"
    .replace(/,?\s*\d{1,2}:\d{2},? \d{1,2} \p{L}+ \d{4}(?: \((?:UTC|GMT|[A-Z]{3,4})\))?/gu, '')
    // "(talk)", "(talk · contribs)", "/talk", a trailing "talk"
    .replace(/\s*\((?:user )?talk\b[^)]*\)/gi, '')
    .replace(/(?:\/|\s)talk$/i, '')
    .replace(/https?:\/\/\S+\s*/g, '')
    .replace(/\b(?:\w{2}:)?User:/g, '')
    .replace(/~commonswiki\b/g, '')
    .trim();
  s = s
    .replace(/^No machine-readable author provided\.\s*(.+?) assumed\b.*$/i, '$1 (assumed author)')
    .replace(/^(?:The )?original uploader was (.+?)\.?$/i, '$1 (uploader)')
    .replace(/^Own(?: work)? \((.+)\)$/i, '$1')
    .replace(/^Anonymous\s*Unknown author.*$/i, 'Anonymous')
    .replace(/^(?:Unknown author\s*)+$/i, 'Unknown author')
    .replace(/[\s,;·|]+$/, '')
    .trim();
  return s || 'Unknown author';
}
