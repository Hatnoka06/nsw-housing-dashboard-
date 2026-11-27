// Backdrop blur is expensive. Turn it off on weak touch devices, or if frames are slow.
export function reduceBlurWhenSlow(): void {
  const root = document.documentElement;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (coarse && ((navigator.hardwareConcurrency ?? 8) <= 4 || (memory ?? 8) <= 4)) {
    root.classList.add('no-blur');
    return;
  }
  // Sample the frame rate for a second once the page has settled.
  window.setTimeout(() => {
    if (document.visibilityState !== 'visible') return;
    let frames = 0;
    const start = performance.now();
    const tick = (now: number) => {
      frames++;
      if (now - start < 1000) requestAnimationFrame(tick);
      else if (frames < 30) root.classList.add('no-blur');
    };
    requestAnimationFrame(tick);
  }, 2500);
}
