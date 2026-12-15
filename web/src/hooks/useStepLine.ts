// Scrollytelling steps: the active step is the last one whose top has passed a trigger line, read
// from scroll position. Unlike an IntersectionObserver band, a fast scroll can never skip a step.
import { useEffect, useState, type RefObject } from 'react';

/** `line` is the trigger line as a share of the viewport height, by device. */
export function useStepLine(refs: RefObject<(HTMLElement | null)[]>, count: number, line = { phone: 0.72, wide: 0.5 }): number {
  const [active, setActive] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const at = window.innerHeight * (window.matchMedia('(max-width: 63.99rem)').matches ? line.phone : line.wide);
      let current = 0;
      refs.current?.forEach((n, i) => {
        if (n && i < count && n.getBoundingClientRect().top <= at) current = i;
      });
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [refs, count, line.phone, line.wide]);
  return active;
}
