import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatAud } from '../lib/format';
import type { RvbYear } from '../lib/rentVsBuy';

const short = (v: number) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  return a >= 1_000_000 ? `${sign}$${(a / 1_000_000).toFixed(1)}M` : `${sign}$${Math.round(a / 1000)}k`;
};

export default function RvbChart({ years, breakEvenYear }: { years: RvbYear[]; breakEvenYear: number | null }) {
  return (
    <div
      className="mt-3 h-80"
      role="img"
      aria-label="Line chart of cumulative net cost by year for buying and for renting. The data table below lists every year."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={years} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
          <CartesianGrid stroke="var(--line)" />
          <XAxis
            dataKey="year"
            type="number"
            domain={[0, 'dataMax']}
            allowDecimals={false}
            tick={{ fill: 'var(--muted)', fontSize: 12 }}
            stroke="var(--control-line)"
            label={{ value: 'Years', position: 'bottom', offset: 4, fill: 'var(--muted)', fontSize: 12 }}
          />
          <YAxis tickFormatter={short} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--control-line)" width={64} />
          <Tooltip
            isAnimationActive={false}
            formatter={(v) => formatAud(Number(v))}
            labelFormatter={(y) => `Year ${y}`}
            contentStyle={{ background: 'var(--sheet)', border: '1px solid var(--control-line)', borderRadius: 12, color: 'var(--text)' }}
          />
          <Legend verticalAlign="top" wrapperStyle={{ fontSize: 12 }} formatter={(value: string) => <span style={{ color: 'var(--text)' }}>{value}</span>} />
          <ReferenceLine y={0} stroke="var(--control-line)" />
          {breakEvenYear !== null && (
            <ReferenceLine x={breakEvenYear} stroke="var(--muted)" strokeDasharray="4 4" label={{ value: 'Break even', fill: 'var(--muted)', fontSize: 12, position: 'insideTopRight' }} />
          )}
          <Line dataKey="buyNetCost" name="Buying: net cost" stroke="var(--series-1)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line dataKey="rentNetCost" name="Renting: net cost (dashed)" stroke="var(--series-4)" strokeWidth={2.5} strokeDasharray="7 4" dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
