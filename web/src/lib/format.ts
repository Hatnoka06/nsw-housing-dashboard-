// Display formatting (Australian English, AUD). null and NaN are always "not available".

export const NOT_AVAILABLE = 'Not available';
const MINUS = '−';

const isNumber = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

export function formatInt(v: number | null | undefined): string {
  return isNumber(v) ? Math.round(v).toLocaleString('en-AU') : NOT_AVAILABLE;
}

export function formatAud(v: number | null | undefined): string {
  if (!isNumber(v)) return NOT_AVAILABLE;
  const sign = v < 0 ? MINUS : '';
  return `${sign}$${Math.abs(Math.round(v)).toLocaleString('en-AU')}`;
}

/** Prices above $1,000,000 are shortened ("$1.25M"); the rest keep every digit. */
export function formatPrice(v: number | null | undefined): string {
  if (!isNumber(v)) return NOT_AVAILABLE;
  if (Math.abs(v) <= 1_000_000) return formatAud(v);
  const sign = v < 0 ? MINUS : '';
  return `${sign}$${Math.round(Math.abs(v) / 10_000) / 100}M`;
}

/** `fraction` 0.0444 becomes "4.4%". */
export function formatPct(fraction: number | null | undefined, digits = 1): string {
  if (!isNumber(fraction)) return NOT_AVAILABLE;
  const text = (fraction * 100).toFixed(digits);
  // Avoid "-0.0%".
  const clean = Number(text) === 0 ? (0).toFixed(digits) : text;
  return `${clean.replace('-', MINUS)}%`;
}

export function formatDecimal(v: number | null | undefined, digits = 1): string {
  return isNumber(v) ? v.toFixed(digits) : NOT_AVAILABLE;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(iso: string): [number, number, number] {
  const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
  return [y, m, d];
}

export function formatDate(iso: string): string {
  const [y, m, d] = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatMonth(iso: string): string {
  const [y, m] = parts(iso);
  return `${MONTHS[m - 1]} ${y}`;
}

/** First day of the `months` long window that ends on `endIso`. */
export function windowStart(endIso: string, months: number): string {
  const [y, m, d] = parts(endIso);
  const target = new Date(Date.UTC(y, m - 1 - months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  target.setUTCDate(target.getUTCDate() + 1);
  return target.toISOString().slice(0, 10);
}

/** "CASTLE HILL" becomes "Castle Hill", "O'CONNELL" becomes "O'Connell". */
export function titleCase(name: string): string {
  return name
    .toLowerCase()
    .replace(/(^|[\s\-('/.])([a-z])/g, (_, lead: string, ch: string) => lead + ch.toUpperCase())
    .replace(/'S\b/g, "'s")
    .replace(/\bMc([a-z])/g, (_, ch: string) => `Mc${ch.toUpperCase()}`);
}

export function formatKm(v: number | null | undefined): string {
  return isNumber(v) ? `${v.toFixed(1)} km` : NOT_AVAILABLE;
}

export function formatArea(v: number | null | undefined): string {
  return isNumber(v) ? `${formatInt(v)} m²` : NOT_AVAILABLE;
}
