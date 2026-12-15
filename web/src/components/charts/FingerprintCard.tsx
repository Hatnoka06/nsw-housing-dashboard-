// SUBURB FINGERPRINT (brief §5.3): one row per metric. Every eligible NSW suburb of this dwelling
// type as a faint strip of ticks, the council's middle half as a band, and this suburb as the loud
// peg (it is the current suburb). Rows without a ranked value say why instead of drawing a peg.
import { scaleLinear, scaleLog } from 'd3-scale';
import { useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { FP_LABEL, FP_LOG, fingerprint, fingerprintVerdict, type FpMetric, type FpRow } from '../../lib/analysis/fingerprint';
import { SEGMENT_SHORT } from '../../lib/constants';
import { formatAud, formatDecimal, formatInt, formatPct, formatPrice, titleCase } from '../../lib/format';
import type { Suburb } from '../../types/data';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';

const FORMAT: Record<FpMetric, (v: number) => string> = {
  price: formatPrice,
  rent: (v) => `${formatAud(v)}/wk`,
  yield: (v) => formatPct(v),
  ratio: (v) => formatDecimal(v),
  gain: (v) => formatPct(v),
};

const ROW_H = 46;
const LABEL_W = 168;

const ordinal = (n: number): string => {
  const tail = n % 100;
  return `${n}${tail >= 11 && tail <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
};

/** The peg's percentile: the share of the pool below this suburb. */
function place(r: FpRow): string {
  if (r.own === null) return 'Not ranked';
  return `${ordinal(Math.round((r.below ?? 0) * 100))} percentile`;
}

/**
 * `over` is TRACE OVER (Addendum 2 §6): another suburb's marks laid over this one's on tracing
 * vellum, on the same scales, as open squares, so the differences read at once.
 */
export default function FingerprintCard({ row, over = null, title = 'Where does it sit in NSW?' }: { row: Suburb; over?: Suburb | null; title?: string }) {
  const { meta, suburbs } = useData();
  const fp = useMemo(() => fingerprint(row, suburbs, meta), [row, suburbs, meta]);
  const fpOver = useMemo(() => (over ? fingerprint(over, suburbs, meta) : null), [over, suburbs, meta]);
  const verdict = fpOver && over
    ? `${titleCase(row.suburb)}: ${fingerprintVerdict(row, fp)} Traced over, ${titleCase(over.suburb)}: ${fingerprintVerdict(over, fpOver)}`
    : fingerprintVerdict(row, fp);
  const kind = SEGMENT_SHORT[row.segment].toLowerCase();
  const pool = fp[0]?.values.length ?? 0;

  return (
    <ChartCard
      title={title}
      takeaway={verdict}
      how={{
        sentence: `Each row is one measure. The faint ticks are every ${kind} suburb in NSW with a figure reliable enough to rank, the shaded band is the middle half of ${row.lga}, and the peg is this suburb. Money axes are logarithmic.`,
        example: 'a peg near the right end of the price row means few suburbs of this type cost more; a peg inside the band means typical for its council.',
      }}
      rows={pool}
      table={() => (
        <VirtualTable
          label={`Fingerprint of ${row.suburb}`}
          rows={fp}
          rowKey={(r) => r.metric}
          columns={[
            { header: 'Measure', cell: (r) => FP_LABEL[r.metric] },
            { header: 'This suburb', numeric: true, cell: (r) => (r.own === null ? 'Not ranked' : FORMAT[r.metric](r.own)) },
            { header: 'Share of NSW below', numeric: true, cell: (r) => (r.below === null ? '' : `${Math.round(r.below * 100)}%`) },
            { header: 'NSW suburbs (n)', numeric: true, cell: (r) => formatInt(r.values.length) },
            ...(fpOver && over
              ? [
                  {
                    header: `Traced: ${titleCase(over.suburb)}`,
                    numeric: true,
                    cell: (r: FpRow) => {
                      const o = fpOver.find((x) => x.metric === r.metric)!;
                      return o.own === null ? 'Not ranked' : `${FORMAT[r.metric](o.own)} (${place(o)})`;
                    },
                  },
                ]
              : []),
            {
              header: `${row.lga} middle half`,
              numeric: true,
              cell: (r) => (r.lga.p25 === null || r.lga.p75 === null ? `n=${r.lga.n}` : `${FORMAT[r.metric](r.lga.p25)} to ${FORMAT[r.metric](r.lga.p75)} (n=${r.lga.n})`),
            },
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const labelW = narrow ? 0 : LABEL_W;
        const rowH = narrow ? ROW_H + 22 : ROW_H;
        const height = fp.length * rowH + 8;
        const x0 = labelW + 8;
        const x1 = width - (narrow ? 8 : 112);
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Fingerprint of ${row.suburb} against NSW ${kind} suburbs. ${verdict}`}>
            {fp.map((r, i) => {
              const top = i * rowH + (narrow ? 22 : 0);
              const mid = top + rowH / 2 - (narrow ? 11 : 0);
              const label = (
                <text x={narrow ? 0 : 0} y={narrow ? top - 6 : mid} dominantBaseline="middle" fontSize={12} fontWeight={600} fill="var(--text)">
                  {FP_LABEL[r.metric]}
                  {r.own !== null && <tspan fontWeight={400} fill="var(--muted)">{`  ${FORMAT[r.metric](r.own)}`}</tspan>}
                </text>
              );
              if (!r.domain || r.values.length === 0) {
                return (
                  <g key={r.metric}>
                    {label}
                    <text x={x0} y={mid} dominantBaseline="middle" className="tick">
                      No suburbs of this type have this figure
                    </text>
                  </g>
                );
              }
              const [lo, hi] = r.domain;
              const scale = FP_LOG[r.metric] && lo > 0 ? scaleLog().domain([lo, hi]) : scaleLinear().domain([lo, hi]);
              scale.range([x0, x1]).clamp(true);
              // One path for every NSW tick: cheap to draw however many suburbs there are.
              let d = '';
              for (const v of r.values) d += `M${scale(v).toFixed(1)} ${mid - 7}v14`;
              const band = r.lga.p25 !== null && r.lga.p75 !== null && r.lga.n >= 4;
              const px = r.own === null ? null : scale(r.own);
              return (
                <g key={r.metric}>
                  {label}
                  {band && (
                    <rect x={scale(r.lga.p25!)} y={mid - 11} width={Math.max(2, scale(r.lga.p75!) - scale(r.lga.p25!))} height={22} fill="var(--ink-data-faint)" />
                  )}
                  <path d={d} stroke="var(--ink-data)" strokeOpacity={0.22} strokeWidth={1} />
                  <line x1={x0} x2={x1} y1={mid + 11.5} y2={mid + 11.5} stroke="var(--line)" />
                  {fpOver && (() => {
                    const o = fpOver.find((x) => x.metric === r.metric)!;
                    if (o.own === null) return null;
                    const ox = scale(o.own);
                    return (
                      <g>
                        {/* Tracing vellum: the strip fades behind the traced marks. */}
                        <rect x={x0} y={mid - 11} width={x1 - x0} height={22} fill="var(--sheet)" opacity={0.55} />
                        <rect x={ox - 5.5} y={mid - 5.5} width={11} height={11} fill="var(--sheet)" stroke="var(--text)" strokeWidth={2} />
                      </g>
                    );
                  })()}
                  {px !== null ? (
                    <g data-current>
                      <line x1={px} x2={px} y1={mid - 14} y2={mid + 12} stroke="var(--text)" strokeWidth={1.5} />
                      <circle cx={px} cy={mid - 15} r={5} fill="var(--loud)" stroke="var(--text)" strokeWidth={1} />
                    </g>
                  ) : null}
                  {!narrow && (
                    <text x={width} y={mid} textAnchor="end" dominantBaseline="middle" className="tick">
                      {place(r)}
                    </text>
                  )}
                  {narrow && (
                    <text x={width} y={top - 6} textAnchor="end" dominantBaseline="middle" className="tick">
                      {place(r)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartCard>
  );
}
