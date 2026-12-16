import { PRESTIGE_BADGE } from '../lib/constants';
import { spansLgas } from '../lib/flags';
import { formatPct, formatPrice } from '../lib/format';
import { shareWarning } from '../lib/metrics';
import type { Meta, Suburb } from '../types/data';
import { Tooltip } from './Tooltip';

export function RowBadges({ row, meta, partial }: { row: Suburb; meta: Meta; partial?: boolean }) {
  const [lo, hi] = meta.thresholds.yield_suspect_range;
  return (
    <span className="mt-1 flex flex-wrap gap-1 empty:hidden">
      {partial && (
        <span className="badge badge-info">
          <Tooltip text="At least one weighted measure is missing, so the score uses only the measures available and the suburb is listed after the complete ones.">
            Partial data
          </Tooltip>
        </span>
      )}
      {row.prestige === true && (
        <span className="badge badge-warn !whitespace-normal">
          <Tooltip
            text={`Median price above ${formatPrice(meta.thresholds.prestige_price)}. The yield is not ranked or used in the score.`}
          >
            {PRESTIGE_BADGE}
          </Tooltip>
        </span>
      )}
      {row.suspect_yield === true && (
        <span className="badge badge-bad">
          <Tooltip text={`Gross yield outside ${formatPct(lo)} to ${formatPct(hi)}. It is not ranked or used in the score.`}>
            Suspect yield
          </Tooltip>
        </span>
      )}
      {spansLgas(row) && (
        <span className="badge">
          <Tooltip text="This suburb straddles more than one council area, so do not rely on the single LGA shown.">
            Spans several LGAs
          </Tooltip>
        </span>
      )}
      {row.share_low === true && (
        <span className="badge badge-warn">
          <Tooltip text={shareWarning(row)!}>Low postcode share</Tooltip>
        </span>
      )}
    </span>
  );
}
