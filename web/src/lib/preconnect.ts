/** Opens the connection early. Does nothing if the page already asked for it. */
export function preconnect(origin: string): void {
  const asked = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preconnect"]')];
  if (asked.some((l) => l.href.startsWith(origin))) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = origin;
  // Tiles are fetched without credentials, so the connection must be too.
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
}
