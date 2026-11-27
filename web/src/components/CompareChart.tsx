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
              cursor={{ fill: 'var(--accent-soft)' }}
              contentStyle={{ background: 'var(--solid)', border: '1px solid var(--control-line)', borderRadius: 12, color: 'var(--text)' }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value: string) => <span style={{ color: 'var(--text)' }}>{value}</span>} />
            {series.map((s, i) => (
              <Bar key={s.id} dataKey={s.id} name={`${i + 1}. ${s.name}`} fill={`var(--series-${i + 1})`} radius={phone ? [0, 6, 6, 0] : [6, 6, 0, 0]} isAnimationActive={false} />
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
