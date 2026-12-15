// "Where does the money go in year one?" (Addendum 4, chart 7). Year-one costs of buying, step by
// step, against a year of rent, from the Rent vs buy model and its defaults. ILLUSTRATIVE: the
// rates are placeholders and the title says so. Used on Suburb and Compare.
import { useMemo } from 'react';
import { yearOneCosts, waterfallTakeaway, type CostStep } from '../../lib/analysis/waterfall';
import { formatAud } from '../../lib/format';
import type { RvbInputs } from '../../lib/rentVsBuy';
import { VirtualTable } from '../Virtual';
import { ChartCard } from './ChartCard';
import { Hatch } from './kit';

const kAud = (v: number) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : formatAud(v));

export default function WaterfallCard({ inputs, title = 'Where does the money go in year one? (illustrative)', id = 'wf' }: { inputs: RvbInputs; title?: string; id?: string }) {
  const w = useMemo(() => yearOneCosts(inputs), [inputs]);
  const takeaway = waterfallTakeaway(w);
  const hatch = `hatch-${id}`;
  const steps: { side: 'Buy' | 'Rent'; step: CostStep }[] = [...w.buy.map((step) => ({ side: 'Buy' as const, step })), ...w.rent.map((step) => ({ side: 'Rent' as const, step }))];

  return (
    <ChartCard
      title={title}
      takeaway={takeaway}
      how={{
        sentence:
          'The top bar builds the cost of buying in its first year, one part after another. The bottom bar is a year of rent. Loan repayments of principal are left out because they come back as equity, and nothing is assumed about the home rising or falling in value. The rates are the calculator\'s placeholders.',
        example: 'if the interest step alone is longer than the rent bar, the loan costs more than renting before rates and upkeep.',
      }}
      rows={1}
      minRows={1}
      table={() => (
        <VirtualTable
          label="Year one costs"
          rows={[...steps, { side: 'Buy' as const, step: { key: 'interest' as const, label: 'Total buying', amount: w.buyTotal } }, { side: 'Rent' as const, step: { key: 'rent' as const, label: 'Total renting', amount: w.rentTotal } }]}
          rowKey={(r) => `${r.side}-${r.step.label}`}
          columns={[
            { header: '', cell: (r) => r.side },
            { header: 'Cost', cell: (r) => r.step.label },
            { header: 'Year one', numeric: true, cell: (r) => formatAud(r.step.amount) },
          ]}
        />
      )}
    >
      {(width) => {
        const narrow = width < 560;
        const labelW = narrow ? 0 : 64;
        const x0 = labelW;
        const x1 = width - 8;
        const max = Math.max(w.buyTotal, w.rentTotal) * 1.02;
        const x = (v: number) => x0 + (v / max) * (x1 - x0);
        const stepH = 22;
        const buyTop = 20;
        const height = buyTop + w.buy.length * (stepH + 18) + 24 + 56;
        let acc = 0;
        const rentY = buyTop + w.buy.length * (stepH + 18) + 18;
        // The rent label goes inside its bar near the right edge, or when it would cross the
        // buy-total line just to its right (about 80px of label).
        const gapToBuy = x(w.buyTotal) - x(w.rentTotal);
        const rentInside = x(w.rentTotal) > width * 0.6 || (gapToBuy > 0 && gapToBuy < 86 && x(w.rentTotal) - x0 > 86);
        return (
          <svg data-chart width={width} height={height} role="img" aria-label={`Waterfall of year one costs, buying against renting. ${takeaway}`}>
            <Hatch id={hatch} />
            {!narrow && (
              <>
                <text x={0} y={buyTop + 14} fontSize={12} fontWeight={700} fill="var(--text)">
                  Buy
                </text>
                <text x={0} y={rentY + 14} fontSize={12} fontWeight={700} fill="var(--text)">
                  Rent
                </text>
              </>
            )}
            {w.buy.map((s, i) => {
              const from = acc;
              acc += s.amount;
              const y = buyTop + i * (stepH + 18);
              // The label sits above its step, running away from whichever edge is closer.
              const fromLeft = x(from) < (x0 + x1) / 2;
              return (
                <g key={s.key}>
                  <rect x={x(from)} y={y} width={Math.max(1.5, x(acc) - x(from))} height={stepH} fill="var(--ink-data)" />
                  {i > 0 && <line x1={x(from)} x2={x(from)} y1={y - 18} y2={y} stroke="var(--text)" strokeDasharray="2 2" />}
                  <text x={fromLeft ? x(from) : x(acc)} y={y - 5} textAnchor={fromLeft ? 'start' : 'end'} fontSize={11} fill="var(--text)" stroke="var(--sheet)" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
                    {s.label} <tspan fontWeight={700}>{kAud(s.amount)}</tspan>
                  </text>
                </g>
              );
            })}
            <line x1={x(w.buyTotal)} x2={x(w.buyTotal)} y1={buyTop} y2={rentY + stepH + 8} stroke="var(--text)" strokeWidth={1} />
            <rect x={x(0)} y={rentY} width={Math.max(1.5, x(w.rentTotal) - x(0))} height={stepH} fill={`url(#${hatch})`} stroke="var(--ink-data)" strokeWidth={1.5} />
            <text
              x={rentInside ? x(w.rentTotal) - 6 : x(w.rentTotal) + 6}
              y={rentY + stepH / 2}
              textAnchor={rentInside ? 'end' : 'start'}
              dominantBaseline="middle"
              fontSize={11}
              fill="var(--text)"
              stroke="var(--sheet)"
              strokeWidth={3}
              style={{ paintOrder: 'stroke' }}
            >
              Rent <tspan fontWeight={700}>{kAud(w.rentTotal)}</tspan>
            </text>
            <line x1={x0} x2={x1} y1={rentY + stepH + 14} y2={rentY + stepH + 14} stroke="var(--text)" />
            <text x={x(w.buyTotal)} y={rentY + stepH + 30} textAnchor={x(w.buyTotal) > width * 0.8 ? 'end' : 'middle'} className="tick">
              Buying, year one {kAud(w.buyTotal)}
            </text>
          </svg>
        );
      }}
    </ChartCard>
  );
}
