import { useCountUp } from '../hooks/useCountUp';

/** A headline figure that counts up. Screen readers only hear the final value. */
export function BigNumber({ value, format }: { value: number; format: (v: number) => string }) {
  const shown = useCountUp(value);
  return (
    <>
      <span aria-hidden="true" className="inline-grid tabular-nums">
        {/* Holds the final width, so nothing beside it moves while it counts. */}
        <span className="invisible col-start-1 row-start-1">{format(value)}</span>
        <span className="col-start-1 row-start-1">{format(shown)}</span>
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
