import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { usePhone } from '../hooks/useMedia';
import { DataTableToggle } from './DataTableToggle';

export interface PercentileSeries {
  id: string;
  name: string;
  /** In the order of CompareChart's measures; null when not ranked. */
  values: Array<number | null>;
  /** Sample size behind each value. */
  samples: Array<number | null>;
}

export const COMPARE_MEASURES = ['Gross yield (before costs)', 'Annual gain on resales', 'Affordability'];

const show = (v: number | null) => (v === null ? 'Not ranked' : String(Math.round(v)));

export default function CompareChart({ series }: { series: PercentileSeries[] }) {
  const phone = usePhone();
  const data = COMPARE_MEASURES.map((measure, i) => ({
    measure,
    ...Object.fromEntries(series.map((s) => [s.id, s.values[i] === null ? null : Math.round(s.values[i] as number)])),
  }));
  return (
    <>
      <div
        className="mt-3"
        style={{ height: phone ? 120 + series.length * 66 : 320 }}
        role="img"
        aria-label="Grouped bar chart of NSW percentiles for gross yield, annual gain and affordability. The data table below lists every value."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout={phone ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            {/* A–D share one ink and differ by texture (Addendum 3): solid, hatch, outline, dots. */}
            <defs>
              <pattern id="cmp-b" width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width={4} height={4} fill="var(--sheet)" />
                <line x1={0} y1={0} x2={0} y2={4} stroke="var(--ink-data)" strokeWidth={1.5} />
              </pattern>
              <pattern id="cmp-d" width={5} height={5} patternUnits="userSpaceOnUse">
                <rect width={5} height={5} fill="var(--sheet)" />
                <circle cx={2.5} cy={2.5} r={1.1} fill="var(--ink-data)" />
              </pattern>
            </defs>
            <CartesianGrid stroke="var(--line)" vertical={phone} horizontal={!phone} />
            {phone ? (
              <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--control-line)" />
            ) : (
              <XAxis dataKey="measure" tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--control-line)" />
            )}
            {phone ? (
              <YAxis type="category" dataKey="measure" tick={{ fill: 'var(--muted)', fontSize: 11 }} stroke="var(--control-line)" width={96} />
            ) : (
              <YAxis domain={[0, 100]} tick={{ fill: 'var(--muted)', fontSize: 12 }} stroke="var(--control-line)" width={36} />
            )}
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: 'var(--tint)' }}
              contentStyle={{ background: 'var(--sheet)', border: '1px solid var(--control-line)', borderRadius: 2, color: 'var(--text)' }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value: string) => <span style={{ color: 'var(--text)' }}>{value}</span>} />
            {series.map((s, i) => (
              <Bar
                key={s.id}
                dataKey={s.id}
                name={`${'ABCD'[i]}. ${s.name}`}
                fill={['var(--ink-data)', 'url(#cmp-b)', 'var(--sheet)', 'url(#cmp-d)'][i]}
                stroke="var(--ink-data)"
                strokeWidth={1}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTableToggle label="Percentile chart data">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Suburb</th>
              {COMPARE_MEASURES.map((m) => (
                <th key={m} scope="col" className="num">
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {series.map((s) => (
              <tr key={s.id}>
                <th scope="row">{s.name}</th>
                {s.values.map((v, i) => (
                  <td key={COMPARE_MEASURES[i]} className="num">
                    {show(v)}
                    {s.samples[i] != null && ` (n=${s.samples[i]})`}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableToggle>
    </>
  );
}
