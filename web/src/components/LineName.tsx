import type { Line } from './measureLines';

export function LineName({ line }: { line: Line }) {
  return (
    <>
      {line.label}
      {line.note && <span className="mt-1 block text-xs font-medium text-muted">{line.note}</span>}
    </>
  );
}
