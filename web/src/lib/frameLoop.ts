// One shared animation frame loop for everything drawn on a canvas. Each task is given its own
// elapsed time and returns false when it has finished. The loop stops when nothing is left to do,
// a task pauses while its element is off screen, and everything pauses while the tab is hidden.

/** Draws one frame; returns whether there is more to draw. Times are in milliseconds. */
export type Step = (elapsed: number, dt: number) => boolean;

interface Task {
  step: Step;
  elapsed: number;
  visible: boolean;
  io?: IntersectionObserver;
}

/** After a stall, carry on from where the drawing was instead of jumping to the end. */
const MAX_DT = 100;

let tasks: Task[] = [];
let raf = 0;
let last = 0;

function loop(now: number): void {
  raf = 0;
  const dt = Math.min(MAX_DT, Math.max(0, now - last));
  last = now;
  let live = false;
  for (let i = tasks.length - 1; i >= 0; i--) {
    const t = tasks[i];
    if (!t?.visible) continue;
    t.elapsed += dt;
    if (t.step(t.elapsed, dt)) live = true;
    else end(t);
  }
  if (live) request();
}

function request(): void {
  if (!raf && !document.hidden) raf = requestAnimationFrame(loop);
}

function wake(): void {
  if (!raf) last = performance.now();
  request();
}

function end(t: Task): void {
  t.io?.disconnect();
  tasks = tasks.filter((x) => x !== t);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (tasks.length) wake();
  });
}

/** Adds a task to the shared loop. Returns a function that stops it where it is. */
export function addFrame(step: Step, el?: Element | null): () => void {
  const t: Task = { step, elapsed: 0, visible: true };
  if (el && typeof IntersectionObserver !== 'undefined') {
    t.io = new IntersectionObserver(([e]) => {
      t.visible = !!e?.isIntersecting;
      if (t.visible) wake();
    });
    t.io.observe(el);
  }
  tasks.push(t);
  wake();
  return () => end(t);
}

/** Tasks still waiting or running, for the leak check. */
export const frameTasks = () => tasks.length;
