// "What would flip it?" A sensitivity tornado for the Rent vs buy result (Addendum 1 §5). Each
// bar spans the result after moving one assumption one step down and one step up, everything else
// held; bars are sorted by how far they move it. The zero rule divides "renting ahead" from "buying
// ahead": a bar that crosses it would flip the decision, and is labelled so in words.
import { scaleLinear } from 'd3-scale';
import { useId, useMemo } from 'react';
import { tornado, tornadoSentence, type Bar } from '../../lib/analysis/tornado';
import { formatAud } from '../../lib/format';
import type { RvbInputs } from '../../lib/rentVsBuy';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { Hatch } from './kit';

const short = (v: number) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  return a >= 1_000_000 ? `${sign}$${(a / 1_000_000).toFixed(1)}M` : `${sign}$${Math.round(a / 1000)}k`;
};

const ahead = (v: number) => (Math.abs(v) < 1 ? 'even' : `${v > 0 ? 'buying' : 'renting'} ${formatAud(Math.abs(v))} ahead`);

export default function TornadoCard({ inputs, place }: { inputs: RvbInputs; place: string | null }) {
  const uid = useId().replace(/:/g, '');
  const t = useMemo(() => tornado(inputs), [inputs]);
  const takeaway = tornadoSentence(t, inputs, place);
  const flipping = (b: Bar) => b.flips;

  return (
    <ChartCard
      title="What would flip it?"
      takeaway={takeaway}
      how={{
        sentence:
          'Each bar moves one assumption one step down and one step up, with everything else held, and shows where the result after your horizon lands. Longer bars matter more. The rule in the middle is a tie: left of it renting is ahead, right of it buying is ahead. A bar that crosses the rule would change the answer.',
        example: 'a mortgage-rate bar running from "renting $20k ahead" to "buying $30k ahead" means half a point on the rate decides it.',
      }}
      rows={t.bars.length}
      minRows={2}
      table={() => (
        <VirtualTable
          label="Result after one step either way"
          rows={t.bars}
          rowKey={(b) => b.key}
          columns={[
            { header: 'Assumption', cell: (b) => b.label },
            { header: 'Step', cell: (b) => b.stepText },
            { header: 'One step lower', cell: (b) => ahead(b.low) },
            { header: 'One step higher', cell: (b) => ahead(b.high) },
            { header: 'Flips it', cell: (b) => (b.flips ? 'Yes' : 'No') },
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const labelW = narrow ? 0 : 200;
        const rowH = narrow ? 52 : 30;
        const top = 48;
        const height = top + t.bars.length * rowH + 30;
        const vals = [0, t.base, ...t.bars.flatMap((b) => [b.low, b.high])];
        const lim = Math.max(...vals.map(Math.abs)) * 1.08 || 1;
        const x = scaleLinear()
          .domain([Math.min(0, ...vals) < 0 ? -lim : 0, Math.max(0, ...vals) > 0 ? lim : 0])
          .nice(4)
          .range([labelW + 8, width - 8]);
        const x0 = x(0);
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Sensitivity of the result to each assumption, sorted. ${takeaway} The data table lists every bar.`}>
            <Hatch id={`th-${uid}`} colour="var(--ink-data-soft)" />
            <text x={x0 - 6} y={14} textAnchor="end" className="tick">
              ← renting ahead
            </text>
            <text x={x0 + 6} y={14} className="tick">
              buying ahead →
            </text>
            {x.ticks(narrow ? 3 : 5).map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={top - 4} y2={height - 24} stroke="var(--line)" />
                <text x={x(v)} y={height - 8} textAnchor="middle" className="tick">
                  {short(v)}
                </text>
              </g>
            ))}
            {t.bars.map((b, i) => {
              const yMid = top + i * rowH + (narrow ? 30 : rowH / 2);
              const lo = Math.min(b.low, b.high);
              const hi = Math.max(b.low, b.high);
              const label = `${b.label} ±${b.stepText}`;
              return (
                <g key={b.key}>
                  {narrow ? (
                    <text x={14} y={yMid - 16} fontSize={12} fill="var(--text)" fontWeight={flipping(b) ? 700 : 400}>
                      {label}
                      {b.flips && ' · flips it'}
                    </text>
                  ) : (
                    <text x={labelW} y={yMid} textAnchor="end" dominantBaseline="middle" fontSize={12} fill="var(--text)" fontWeight={flipping(b) ? 700 : 400}>
                      {label}
                    </text>
                  )}
                  {/* Renting-ahead part hatched, buying-ahead part solid, split at the tie. */}
                  {lo < 0 && <rect x={x(lo)} y={yMid - 7} width={Math.max(1, x(Math.min(0, hi)) - x(lo))} height={14} fill={`url(#th-${uid})`} stroke="var(--ink-data-soft)" strokeWidth={1} />}
                  {hi > 0 && <rect x={x(Math.max(0, lo))} y={yMid - 7} width={Math.max(1, x(hi) - x(Math.max(0, lo)))} height={14} fill="var(--ink-data)" />}
                  {b.flips && !narrow && (
                    <text x={x(hi) + 6} y={yMid} dominantBaseline="middle" fontSize={12} fontWeight={700} fill="var(--loud-text)">
                      flips it
                    </text>
                  )}
                </g>
              );
            })}
            {/* Today's result, and the tie. */}
            <line x1={x(t.base)} x2={x(t.base)} y1={top - 6} y2={height - 24} stroke="var(--text)" strokeWidth={1.5} strokeDasharray="4 3" />
            <line x1={x0} x2={x0} y1={top - 6} y2={height - 24} stroke="var(--text)" strokeWidth={2} />
            <text x={x(t.base)} y={32} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--text)">
              your inputs
            </text>
          </svg>
        );
      }}
    </ChartCard>
  );
}
