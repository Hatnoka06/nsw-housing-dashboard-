// Gross yield against resale gain. Quadrant guides at the medians, up to five direct
// labels, drag to select with a mouse, tap to inspect on touch.
import { brush as d3Brush, type D3BrushEvent } from 'd3-brush';
import { scaleLinear, scaleSqrt } from 'd3-scale';
import { select } from 'd3-selection';
import { useEffect, useMemo, useRef, type MouseEvent } from 'react';
import { notablePoints, rowName, spreadLabels, type ScatterPoint } from '../../lib/insights';
import type { Brush } from '../../lib/filters';
import { dotStyle } from './colours';

const M = { top: 22, right: 16, bottom: 40, left: 46 };

interface Props {
  points: ScatterPoint[];
  medianYield: number | null;
  medianGain: number | null;
  width: number;
  height: number;
  coarse: boolean;
  brush: Brush | null;
  /** Show only the selected area. */
  zoom?: boolean;
  selectedId?: string | null;
  onBrush?: (brush: Brush | null) => void;
  onPick: (point: ScatterPoint) => void;
  onHover: (e: MouseEvent<Element>, point: ScatterPoint) => void;
  onLeave: () => void;
}

const round = (v: number) => Math.round(v * 100) / 100;

export function ScatterPlot(props: Props) {
  const { points, width, height, coarse, brush, zoom, selectedId, onBrush, onPick, onHover, onLeave } = props;
  const layer = useRef<SVGGElement>(null);

  const { x, y, r } = useMemo(() => {
    const extent = (values: number[]): [number, number] => {
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      const pad = (hi - lo) * 0.05 || 0.5;
      return [lo - pad, hi + pad];
    };
    const area = zoom && brush ? brush : null;
    return {
      x: scaleLinear()
        .domain(area ? [area.yieldMin, area.yieldMax || area.yieldMin + 1] : extent(points.map((p) => p.x)))
        .range([M.left, width - M.right]),
      y: scaleLinear()
        .domain(area ? [area.gainMin, area.gainMax || area.gainMin + 1] : extent(points.map((p) => p.y)))
        .range([height - M.bottom, M.top]),
      r: scaleSqrt()
        .domain([20, Math.max(100, ...points.map((p) => p.n))])
        .range([3, coarse ? 9 : 11]),
    };
  }, [points, width, height, zoom, brush, coarse]);

  // The drag to select layer sits under the points, so points stay clickable.
  const onBrushRef = useRef(onBrush);
  onBrushRef.current = onBrush;
  const canBrush = !coarse && onBrush !== undefined;
  useEffect(() => {
    const node = layer.current;
    if (!node || !canBrush) return;
    const behaviour = d3Brush<unknown>()
      .extent([
        [M.left, M.top],
        [width - M.right, height - M.bottom],
      ])
      .on('end', (event: D3BrushEvent<unknown>) => {
        // Ignore moves made by code below.
        if (!event.sourceEvent) return;
        const s = event.selection as [[number, number], [number, number]] | null;
        if (!s) return onBrushRef.current?.(null);
        onBrushRef.current?.({
          yieldMin: round(x.invert(s[0][0])),
          yieldMax: round(x.invert(s[1][0])),
          gainMin: round(y.invert(s[1][1])),
          gainMax: round(y.invert(s[0][1])),
        });
      });
    const group = select<SVGGElement, unknown>(node);
    group.call(behaviour);
    group.call(
      behaviour.move,
      brush
        ? [
            [x(brush.yieldMin), y(brush.gainMax)],
            [x(brush.yieldMax), y(brush.gainMin)],
          ]
        : null,
    );
    group.select('.selection').attr('style', 'fill: var(--ink-data); fill-opacity: 0.08; stroke: var(--text); stroke-dasharray: 4 3');
    return () => {
      behaviour.on('end', null);
      group.on('.brush', null);
      group.selectAll('*').remove();
    };
  }, [canBrush, brush, x, y, width, height]);

  const anySelected = points.some((p) => p.selected);
  const visible = points.filter((p) => {
    const [x0, x1] = x.domain() as [number, number];
    const [y0, y1] = y.domain() as [number, number];
    return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  });
  const labels = notablePoints(visible, width < 520 ? 3 : 5);
  const labelY = spreadLabels(
    labels.map((p) => y(p.y)),
    14,
    M.top + 22,
    height - M.bottom - 20,
  );

  // A finger cannot hit a 3 px dot: take the nearest point within 22 px of the tap.
  const tap = (e: MouseEvent<SVGSVGElement>) => {
    if (!coarse) return;
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    let best: ScatterPoint | null = null;
    let distance = 22;
    for (const p of visible) {
      const d = Math.hypot(x(p.x) - px, y(p.y) - py);
      if (d < distance) {
        best = p;
        distance = d;
      }
    }
    if (best) onHover(e, best);
    else onLeave();
  };

  const mx = props.medianYield;
  const my = props.medianGain;
  const corner = 'text-xs font-semibold';

  return (
    <svg
      data-chart
      width={width}
      height={height}
      role="img"
      aria-label={`Scatter chart of ${visible.length} suburbs: gross yield before costs across, annual resale gain upwards. The data table lists every point.`}
      onClick={tap}
      onMouseLeave={onLeave}
    >
      {y.ticks(5).map((t) => (
        <g key={t}>
          <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="tick">
            {t}%
          </text>
        </g>
      ))}
      {x.ticks(width < 520 ? 4 : 8).map((t) => (
        <text key={t} x={x(t)} y={height - M.bottom + 16} textAnchor="middle" className="tick">
          {t}%
        </text>
      ))}
      <text x={(width + M.left) / 2} y={height - 6} textAnchor="middle" className="tick">
        Gross yield, before costs
      </text>
      <text x={4} y={12} className="tick">
        Annual resale gain
      </text>
      <g ref={layer} />
      {mx !== null && my !== null && (
        <g pointerEvents="none">
          {x(mx) >= M.left && x(mx) <= width - M.right && (
            <line x1={x(mx)} x2={x(mx)} y1={M.top} y2={height - M.bottom} stroke="var(--control-line)" strokeDasharray="4 4" />
          )}
          {y(my) >= M.top && y(my) <= height - M.bottom && (
            <line x1={M.left} x2={width - M.right} y1={y(my)} y2={y(my)} stroke="var(--control-line)" strokeDasharray="4 4" />
          )}
          <g fill="var(--muted)" className={corner}>
            <text x={width - M.right - 4} y={M.top + 10} textAnchor="end">
              High yield and gain
            </text>
            <text x={width - M.right - 4} y={height - M.bottom - 6} textAnchor="end">
              Income only
            </text>
            <text x={M.left + 4} y={M.top + 10}>
              Growth only
            </text>
            <text x={M.left + 4} y={height - M.bottom - 6}>
              Weak on both
            </text>
          </g>
        </g>
      )}
      {visible.map((p) => {
        const dim = anySelected && !p.selected;
        const picked = p.row.id === selectedId;
        const st = dotStyle(p.row.segment);
        // The picked suburb is the loud point; every other dot is quiet ink, filled for houses
        // and an open ring for units.
        return (
          <circle
            key={p.row.id}
            data-point={p.row.id}
            cx={x(p.x)}
            cy={y(p.y)}
            r={r(p.n)}
            fill={picked ? 'var(--loud)' : st.fill}
            fillOpacity={picked ? 1 : p.row.segment === 'unit' ? 0 : 0.55}
            stroke={picked ? 'var(--sheet)' : p.row.segment === 'unit' ? st.stroke : 'none'}
            strokeOpacity={dim ? 0.2 : 0.85}
            strokeWidth={picked ? 2 : st.strokeWidth}
            opacity={dim ? 0.35 : 1}
            cursor="pointer"
            onMouseMove={coarse ? undefined : (e) => onHover(e, p)}
            onMouseLeave={coarse ? undefined : onLeave}
            onClick={coarse ? undefined : () => onPick(p)}
          />
        );
      })}
      <g pointerEvents="none">
        {labels.map((p, i) => {
          const right = x(p.x) > width * 0.65;
          return (
            <text
              key={p.row.id}
              x={x(p.x) + (right ? -r(p.n) - 4 : r(p.n) + 4)}
              y={labelY[i]}
              textAnchor={right ? 'end' : 'start'}
              dominantBaseline="middle"
              fontSize={11}
              fontWeight={600}
              fill="var(--text)"
              stroke="var(--sheet)"
              strokeWidth={3}
              style={{ paintOrder: 'stroke' }}
            >
              {rowName(p.row)}
            </text>
          );
        })}
      </g>
    </svg>
  );
}
