import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { lastPassed } from '../src/hooks/useStepLine';

// The loop drives a clock we move by hand.
let queue: ((t: number) => void)[] = [];
let now = 0;
const frame = (ms = 16) => {
  now += ms;
  const run = queue;
  queue = [];
  run.forEach((f) => f(now));
};

describe('the shared frame loop', () => {
  let loop: typeof import('../src/lib/frameLoop');
  beforeEach(async () => {
    queue = [];
    now = 1000;
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => queue.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => (queue = []));
    vi.stubGlobal('performance', { now: () => now });
    vi.resetModules();
    loop = await import('../src/lib/frameLoop');
  });
  afterEach(() => vi.unstubAllGlobals());

  test('two drawings share one frame, and the loop stops when both are done', () => {
    let a = 0;
    let b = 0;
    loop.addFrame(() => ++a < 2);
    loop.addFrame(() => ++b < 3);
    expect(queue.length).toBe(1);
    frame();
    expect([a, b, queue.length]).toEqual([1, 1, 1]);
    frame();
    frame();
    expect([a, b]).toEqual([2, 3]);
    expect(queue.length).toBe(0);
    expect(loop.frameTasks()).toBe(0);
  });

  test('a stopped drawing never runs again', () => {
    let ran = 0;
    const stop = loop.addFrame(() => (ran++, true));
    frame();
    stop();
    frame();
    expect(ran).toBe(1);
    expect(loop.frameTasks()).toBe(0);
    expect(queue.length).toBe(0);
  });

  test('a long stall does not skip to the end', () => {
    let at = 0;
    loop.addFrame((elapsed) => ((at = elapsed), elapsed < 600));
    frame(5000);
    expect(at).toBe(100);
  });
});

test('the active step is the last one passed, however far a scroll jumps', () => {
  const tops = [100, 500, 900];
  expect(lastPassed(tops, 0)).toBe(0);
  expect(lastPassed(tops, 500)).toBe(1);
  expect(lastPassed(tops, 5000)).toBe(2);
  expect(lastPassed(tops, 100)).toBe(0);
  // A step that is not on the page yet is never the active one.
  expect(lastPassed([100, Infinity, Infinity], 5000)).toBe(0);
});
