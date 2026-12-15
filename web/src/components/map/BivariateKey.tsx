// The square legend for the yield × gain map: lightness = gross yield tercile (before costs),
// dot size = resale gain tercile. Each cell shows how many suburbs fall in it.
import { BIVARIATE_SIZES, BIVARIATE_STEPS, type Bivariate } from '../../lib/mapData';
import { formatInt, formatPct } from '../../lib/format';

const BAND = ['Low', 'Mid', 'High'];

export function BivariateKey({ b }: { b: Bivariate }) {
  const range = (cuts: [number, number], i: number) =>
    i === 0 ? `up to ${formatPct(cuts[0])}` : i === 1 ? `${formatPct(cuts[0])} to ${formatPct(cuts[1])}` : `over ${formatPct(cuts[1])}`;
  return (
    <figure className="biv-key" aria-label="Key: yield by shade, resale gain by dot size">
      <table className="biv-grid">
        <caption className="sr-only">Suburbs in each yield and gain band</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Gross yield, before costs</span>
            </th>
            {BAND.map((g, j) => (
              <th key={g} scope="col" title={range(b.gainCuts, j)}>
                {g} gain
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[2, 1, 0].map((i) => (
            <tr key={i}>
              <th scope="row" title={range(b.yieldCuts, i)}>
                {BAND[i]} yield
              </th>
              {[0, 1, 2].map((j) => (
                <td key={j}>
                  <svg width="28" height="28" aria-hidden="true">
                    <circle cx="14" cy="14" r={BIVARIATE_SIZES[j]} fill={BIVARIATE_STEPS[i]} stroke="var(--text)" strokeOpacity="0.55" strokeWidth="0.75" />
                  </svg>
                  <span className="biv-n">{formatInt(b.cells[i]![j]!)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="text-xs text-muted">
        Shade: gross yield, before costs ({range(b.yieldCuts, 0)}, {range(b.yieldCuts, 1)}, {range(b.yieldCuts, 2)}). Size: typical
        annual resale gain ({range(b.gainCuts, 0)}, {range(b.gainCuts, 1)}, {range(b.gainCuts, 2)}). Thirds of the suburbs shown.
      </figcaption>
    </figure>
  );
}
