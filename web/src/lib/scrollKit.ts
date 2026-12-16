// GSAP ScrollTrigger, fetched only by routes with scroll-driven motion (never by the Finder).
// Native scrolling is left alone: no smoothing library, no scroll-jacking, no pins. GSAP is loaded
// on demand, so this uses gsap.context() rather than @gsap/react, which would import it up front.
import { useEffect, type DependencyList } from 'react';

async function load() {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
  gsap.registerPlugin(ScrollTrigger);
  return { gsap, ScrollTrigger };
}

export type ScrollKit = Awaited<ReturnType<typeof load>>;
let kit: Promise<ScrollKit> | null = null;
/** Scenes on the page. ScrollTrigger asks for a frame for ever once loaded, so it is off while there are none. */
let scenes = 0;
let off = false;

/** Triggers alive now, for the leak check (scripts/nav-check.mjs). */
export const liveTriggers = async () => (kit ? (await kit).ScrollTrigger.getAll().length : 0);

/**
 * Builds a scroll scene once the kit has arrived, and reverts everything it made (tweens, triggers,
 * inline styles) on unmount. `onLayout` runs now and whenever the page changes height, so a scene can
 * read positions there and never while scrolling.
 */
export function useScrollScene(build: (kit: ScrollKit, onLayout: (read: () => void) => void) => void, deps: DependencyList): void {
  useEffect(() => {
    let undo: (() => void) | undefined;
    let gone = false;
    kit ??= load();
    kit.then(
      (k) => {
        if (gone) return;
        const reads: (() => void)[] = [];
        if (off) k.ScrollTrigger.enable();
        off = false;
        scenes++;
        const ctx = k.gsap.context(() =>
          build(k, (read) => {
            reads.push(read);
            read();
          }),
        );
        let height = document.body.offsetHeight;
        const ro = new ResizeObserver(() => {
          const now = document.body.offsetHeight;
          if (now === height) return;
          height = now;
          reads.forEach((r) => r());
          // "Safe": waits for the scroll to end, so it never interrupts iOS momentum.
          k.ScrollTrigger.refresh(true);
        });
        ro.observe(document.body);
        undo = () => {
          ro.disconnect();
          ctx.revert();
          if (--scenes === 0) {
            k.ScrollTrigger.disable();
            k.gsap.ticker.sleep();
            off = true;
          }
        };
      },
      (e: unknown) => {
        // Offline or blocked: the page reads the same, it just does not move.
        kit = null;
        console.warn(e);
      },
    );
    return () => {
      gone = true;
      undo?.();
    };
    // The caller lists what its scene depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
