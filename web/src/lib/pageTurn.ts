// Page turns. BrowserRouter ignores the router's own `viewTransition` option (it works only with data
// routers), so the app holds the old page for a moment, lets the browser photograph it, then swaps.
// It also keeps the scroll position of each history entry, because the swap must land at the right
// height for a row's name to morph into the suburb title, and back again.
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigationType, type Location } from 'react-router';
import { motionOK } from './motion';

type Turn = { finished: Promise<void>; ready: Promise<void> };
type Doc = { startViewTransition?: (cb: () => void) => Turn };

const INPUTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Wait this long at most for the next page's code; after that, swap without a turn. */
const PRELOAD_MS = 250;

let opened: string | null = null;
/** The history entry on screen, and where the opened row stood on the screen when it was left. */
let entry = '';
let leftAt: { key: string; id: string; top: number } | null = null;
const rowOf = (id: string) => document.querySelector<HTMLElement>(`tr[data-id="${CSS.escape(id)}"]`);

/** A returned page goes on growing for a moment (charts measure themselves); hold the place this long. */
const SETTLE_MS = 600;
/** The row whose name is morphing into the suburb title, so Back can reverse it. */
export const markOpened = (id: string) => {
  opened = id;
  const row = rowOf(id);
  leftAt = row ? { key: entry, id, top: row.getBoundingClientRect().top } : null;
};
/** The row that was opened, once. */
export function takeOpened(): string | null {
  const id = opened;
  opened = null;
  return id;
}

/** The location to render: the new one, held back until the turn has photographed the old page. */
export function usePageTurn(location: Location, preload: (pathname: string) => Promise<unknown>): Location {
  const kind = useNavigationType();
  const [settled, setSettled] = useState(location.pathname);
  const held = useRef(location);
  const load = useRef(preload);
  load.current = preload;
  const here = location.pathname === settled;

  useLayoutEffect(() => {
    if (here) held.current = location;
  });

  useLayoutEffect(() => {
    const next = location.pathname;
    if (next === settled) return;
    const doc = document as unknown as Doc;
    if (!doc.startViewTransition || !motionOK()) {
      setSettled(next);
      return;
    }
    // A newer navigation makes this one stale; the browser drops a turn that is still playing.
    let stale = false;
    const swap = () => {
      if (!stale) flushSync(() => setSettled(next));
    };
    const ready = load.current(next).then(
      () => true,
      () => false,
    );
    const late = new Promise<boolean>((r) => window.setTimeout(() => r(false), PRELOAD_MS));
    void Promise.race([ready, late]).then((ok) => {
      if (stale) return;
      if (!ok) {
        swap();
        return;
      }
      const turn = doc.startViewTransition!(swap);
      // A skipped turn rejects these; the page has still been swapped.
      turn.ready.catch(() => {});
      turn.finished.catch(() => {});
    });
    return () => {
      stale = true;
    };
  }, [location.pathname, settled]);

  useScrollMemory(here ? location.key : held.current.key, settled, kind === 'POP');
  return here ? location : held.current;
}

/** A new page starts at the top; Back and Forward return to where the reader was. */
function useScrollMemory(key: string, settled: string, pop: boolean): void {
  const at = useRef(new Map<string, number>());
  const current = useRef(key);
  const first = useRef(true);

  useLayoutEffect(() => {
    const save = () => at.current.set(current.current, window.scrollY);
    // A reload or a return from another site is still the browser's to restore.
    const manual = () => {
      history.scrollRestoration = 'manual';
    };
    const auto = () => {
      history.scrollRestoration = 'auto';
    };
    manual();
    window.addEventListener('scroll', save, { passive: true });
    window.addEventListener('pagehide', auto);
    window.addEventListener('pageshow', manual);
    return () => {
      auto();
      window.removeEventListener('scroll', save);
      window.removeEventListener('pagehide', auto);
      window.removeEventListener('pageshow', manual);
    };
  }, []);

  useLayoutEffect(() => {
    current.current = key;
    entry = key;
  }, [key]);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const saved = (pop && at.current.get(current.current)) || 0;
    const place = leftAt?.key === current.current ? leftAt : null;
    const restore = () => {
      const row = pop && place ? rowOf(place.id) : null;
      const top = row && place ? window.scrollY + row.getBoundingClientRect().top - place.top : saved;
      if (Math.abs(top - window.scrollY) >= 1) window.scrollTo({ top, behavior: 'instant' });
    };
    restore();
    if (!saved) return;
    // Let go at the reader's first touch, so this never fights a real scroll.
    const ro = new ResizeObserver(restore);
    const stop = () => {
      ro.disconnect();
      window.clearTimeout(timer);
      INPUTS.forEach((t) => window.removeEventListener(t, stop));
    };
    const timer = window.setTimeout(stop, SETTLE_MS);
    ro.observe(document.body);
    INPUTS.forEach((t) => window.addEventListener(t, stop, { passive: true }));
    return stop;
    // Only when the page itself has changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);
}
