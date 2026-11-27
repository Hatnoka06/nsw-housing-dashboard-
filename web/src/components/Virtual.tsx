// Only the rows in view are put in the page, for lists longer than VIRTUAL_FROM.
import { useState, type ReactNode } from 'react';

export const VIRTUAL_FROM = 100;
const OVERSCAN = 8;

function useWindow(count: number, rowHeight: number, height: number) {
  const [top, setTop] = useState(0);
  const active = count > VIRTUAL_FROM;
  const start = active ? Math.max(0, Math.floor(top / rowHeight) - OVERSCAN) : 0;
  const end = active ? Math.min(count, Math.ceil((top + height) / rowHeight) + OVERSCAN) : count;
  return { start, end, before: start * rowHeight, after: (count - end) * rowHeight, onScroll: (v: number) => active && setTop(v) };
}

export function VirtualList({
  count,
  rowHeight,
  height,
  label,
  children,
}: {
  count: number;
  rowHeight: number;
  height: number;
  label: string;
  children: (index: number) => ReactNode;
}) {
  const w = useWindow(count, rowHeight, height);
  return (
    <div className="overflow-y-auto" style={{ maxHeight: height }} onScroll={(e) => w.onScroll(e.currentTarget.scrollTop)}>
      <ul aria-label={label} style={{ paddingTop: w.before, paddingBottom: w.after }}>
        {Array.from({ length: w.end - w.start }, (_, i) => w.start + i).map((index) => (
          <li key={index} style={{ height: rowHeight }} aria-setsize={count} aria-posinset={index + 1}>
            {children(index)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface Column<T> {
  header: string;
  numeric?: boolean;
  cell: (row: T) => ReactNode;
}

export function VirtualTable<T>({
  rows,
  columns,
  rowKey,
  label,
  height = 384,
  rowHeight = 48,
}: {
  rows: readonly T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  label: string;
  height?: number;
  rowHeight?: number;
}) {
  const w = useWindow(rows.length, rowHeight, height);
  const spacer = (h: number) =>
    h > 0 && (
      <tr aria-hidden="true">
        <td colSpan={columns.length} style={{ height: h, padding: 0, border: 0 }} />
      </tr>
    );
  return (
    <div
      className="overflow-auto rounded-2xl border border-line"
      style={{ maxHeight: height }}
      role="region"
      aria-label={label}
      tabIndex={0}
      onScroll={(e) => w.onScroll(e.currentTarget.scrollTop)}
    >
      <table className="table whitespace-nowrap" aria-rowcount={rows.length + 1}>
        <thead className="sticky top-0 bg-solid">
          <tr>
            {columns.map((c) => (
              <th key={c.header} scope="col" className={c.numeric ? 'num' : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spacer(w.before)}
          {rows.slice(w.start, w.end).map((row, i) => (
            <tr key={rowKey(row)} style={{ height: rowHeight }} aria-rowindex={w.start + i + 2}>
              {columns.map((c, at) => {
                const Cell = at === 0 ? 'th' : 'td';
                return (
                  <Cell key={c.header} scope={at === 0 ? 'row' : undefined} className={`!align-middle ${c.numeric ? 'num' : ''}`}>
                    {c.cell(row)}
                  </Cell>
                );
              })}
            </tr>
          ))}
          {spacer(w.after)}
        </tbody>
      </table>
    </div>
  );
}
