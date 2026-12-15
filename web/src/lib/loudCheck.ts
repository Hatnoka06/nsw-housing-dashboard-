// Dev-only guard for Addendum 3: loud may cover at most about 5% of the viewport, and no more
// than about three separate loud elements may be visible at once besides the current suburb's
// (anything inside [data-current]). It reads computed colours, so it catches loud from any source.
const LOUD = ['rgb(232, 80, 26)', 'rgb(196, 62, 12)', 'rgb(255, 106, 43)'];
const MAX_ELEMENTS = 3;
const MAX_AREA = 0.05;

function isLoud(value: string | null): boolean {
  return value !== null && LOUD.some((c) => value.startsWith(c));
}

export function loudReport(root: ParentNode = document): { elements: Element[]; area: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const elements: Element[] = [];
  let area = 0;
  for (const el of root.querySelectorAll('body *')) {
    if (el.closest('[data-current], .sr-only, [hidden], dialog:not([open])')) continue;
    const style = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const loud =
      isLoud(style.backgroundColor) ||
      (svg && (isLoud(style.fill) || isLoud(style.stroke))) ||
      // Text counts only where the element holds text itself.
      (isLoud(style.color) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== ''));
    if (!loud) continue;
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || box.bottom < 0 || box.top > vh || box.right < 0 || box.left > vw) continue;
    // A loud child of a loud element is the same thing.
    if (elements.some((e) => e.contains(el))) continue;
    elements.push(el);
    const w = Math.min(box.right, vw) - Math.max(box.left, 0);
    const h = Math.min(box.bottom, vh) - Math.max(box.top, 0);
    area += Math.max(0, w) * Math.max(0, h);
  }
  return { elements, area: area / (vw * vh) };
}

/** Starts the watch in development builds only; logs a warning when the budget is broken. */
export function watchLoud(): void {
  let timer = 0;
  let last = '';
  const run = () => {
    const { elements, area } = loudReport();
    const key = `${elements.length}:${area.toFixed(3)}`;
    if (key === last) return;
    last = key;
    if (elements.length > MAX_ELEMENTS || area > MAX_AREA) {
      console.warn(
        `[loud] ${elements.length} loud elements, ${(area * 100).toFixed(1)}% of the viewport (budget ${MAX_ELEMENTS} and ${MAX_AREA * 100}%).`,
        elements,
      );
    }
  };
  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 600);
  };
  new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, attributes: true });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  schedule();
}
