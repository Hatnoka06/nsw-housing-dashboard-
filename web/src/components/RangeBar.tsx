/** The middle half of values (25th to 75th percentile) with the median marked. */
export function RangeBar({
  low,
  high,
  mark,
  format,
  caption,
}: {
  low: number;
  high: number;
  mark: number;
  format: (v: number) => string;
  caption: string;
}) {
  // The median can sit outside the range when it covers a different window, so include it.
  const min = Math.min(low, mark);
  const max = Math.max(high, mark);
  const pad = (max - min || Math.abs(max) || 1) * 0.12;
  const at = (v: number) => ((v - (min - pad)) / (max - min + 2 * pad)) * 100;
  return (
    <figure className="mt-3">
      <div
        className="relative h-3 rounded-full bg-line"
        role="img"
        aria-label={`25th percentile ${format(low)}, median ${format(mark)}, 75th percentile ${format(high)}`}
      >
        <span className="absolute inset-y-0 rounded-full bg-accent opacity-45" style={{ left: `${at(low)}%`, width: `${at(high) - at(low)}%` }} />
        <span className="absolute -top-1 -bottom-1 w-1 -translate-x-1/2 rounded bg-ink" style={{ left: `${at(mark)}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>25th: {format(low)}</span>
        <span>75th: {format(high)}</span>
      </div>
      <figcaption className="mt-1 text-xs text-muted">{caption}</figcaption>
    </figure>
  );
}
