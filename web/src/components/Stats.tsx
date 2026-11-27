// How a figure is displayed: the value always travels with its n.
import { formatInt } from '../lib/format';
import { reliability, type Stat } from '../lib/metrics';
import { Tooltip } from './Tooltip';

/** "n=303", optionally with an explanation such as the price basis. */
export function SampleSize({ n, suffix, tip }: { n: number | null; suffix?: string; tip?: string }) {
  if (n === null) return null;
  const text = `n=${formatInt(n)}${suffix ? ` · ${suffix}` : ''}`;
  return <span className="block text-xs font-normal text-muted">{tip ? <Tooltip text={tip}>{text}</Tooltip> : text}</span>;
}

/** A table cell body: value over n, or the reason it is missing over n. */
export function StatValue({
  stat,
  format,
  suffix,
  tip,
}: {
  stat: Stat;
  format: (v: number) => string;
  suffix?: string;
  tip?: string;
}) {
  return (
    <>
      {stat.value === null ? (
        <span className="block min-w-24 text-xs whitespace-normal text-muted">{stat.reason}</span>
      ) : (
        <span className="block font-semibold">{format(stat.value)}</span>
      )}
      <SampleSize n={stat.n} suffix={suffix} tip={tip} />
    </>
  );
}

export function ReliabilityBadge({ n, minN, flagged = false }: { n: number | null; minN: number; flagged?: boolean }) {
  const level = reliability(n, minN, flagged);
  if (!level) return <span className="badge badge-warn">Not enough data</span>;
  return (
    <span className="badge" title={flagged ? 'Reliability is Low because of the warnings on this card' : 'Reliability is based on the sample size'}>
      {level} reliability
    </span>
  );
}
