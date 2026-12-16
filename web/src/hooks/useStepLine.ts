// Scrollytelling steps: the active step is the last one whose top has passed a trigger line. The
// positions are read only when the page changes height; while scrolling they are just compared, so a
// fast scroll can never skip a step and scrolling never forces a layout.
import { useRef, useState } from 'react';
import { useScrollScene } from '../lib/scrollKit';

/** Index of the last top at or above `y` (0 when none is yet). */
export function lastPassed(tops: readonly number[], y: number): number {
  let at = 0;
  for (let i = 0; i < tops.length; i++) if (tops[i]! <= y) at = i;
  return at;
}

/** `line` is the trigger line as a share of the viewport height, by device. `key` renews the steps. */
export function useStepLine(nodes: () => readonly (Element | null | undefined)[], key: unknown, line = { phone: 0.72, wide: 0.5 }): number {
  const [active, setActive] = useState(0);
  const read = useRef(nodes);
  read.current = nodes;
  useScrollScene(
    ({ ScrollTrigger }, onLayout) => {
      let tops: number[] = [];
      let offset = 0;
      const pick = () => setActive(lastPassed(tops, window.scrollY + offset));
      const measure = () => {
        const y = window.scrollY;
        offset = window.innerHeight * (window.matchMedia('(max-width: 63.99rem)').matches ? line.phone : line.wide);
        tops = read.current().map((n) => (n ? n.getBoundingClientRect().top + y : Infinity));
        pick();
      };
      onLayout(measure);
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: pick, onRefresh: measure });
    },
    [key, line.phone, line.wide],
  );
  return active;
}
