import { addFrame } from './frameLoop';
import { SPRING } from './motion';

/**
 * Runs the one spring from `from` to 0, starting at `velocity` (px/s), and returns a function that stops
 * it where it is. Written out here because the animation library's version adds 22 KB to first load.
 */
export function springTo0(from: number, velocity: number, set: (v: number) => void): () => void {
  let x = from;
  let v = velocity;
  return addFrame((_, dt) => {
    // Small fixed steps: the spring is stiff, and a long frame must not make it overshoot.
    for (let left = dt / 1000; left > 0; left -= 0.004) {
      const h = Math.min(left, 0.004);
      v += ((-SPRING.stiffness * x - SPRING.damping * v) / SPRING.mass) * h;
      x += v * h;
    }
    const done = Math.abs(x) < 0.5 && Math.abs(v) < 10;
    set(done ? 0 : x);
    return !done;
  });
}
