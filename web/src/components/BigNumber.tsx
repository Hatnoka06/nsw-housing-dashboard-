import { useCountUp } from '../hooks/useCountUp';

/** A headline figure that counts up. Screen readers only hear the final value. */
export function BigNumber({ value, format }: { value: number; format: (v: number) => string }) {
  const shown = useCountUp(value);
  return (
    <>
      <span aria-hidden="true" className="tabular-nums">
        {format(shown)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
