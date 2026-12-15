/** A count in tabular figures, so its width never jumps while filters change. */
export function Odometer({ value, format }: { value: number; format: (v: number) => string }) {
  return <span className="tabular-nums">{format(value)}</span>;
}
