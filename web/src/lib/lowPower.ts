/**
 * A device that should get less animation detail: four or fewer cores, or the reader asked
 * the browser to save data. The Atlas draws fewer dots per frame and a shorter stagger there.
 */
export function isLowPower(): boolean {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return (navigator.hardwareConcurrency ?? 8) <= 4 || connection?.saveData === true;
}
