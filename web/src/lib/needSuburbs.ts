// The method page loads only meta.json. A part of it that needs the suburb rows (the coverage
// chart) asks for them here when it comes near the screen; App listens and loads them.
const listeners = new Set<() => void>();

export function onNeedSuburbs(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function needSuburbs(): void {
  listeners.forEach((l) => l());
}
