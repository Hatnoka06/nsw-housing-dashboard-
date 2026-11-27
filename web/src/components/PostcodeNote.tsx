import { TriangleAlert } from 'lucide-react';
import { POSTCODE_NOTE } from '../lib/constants';
import { shareWarning } from '../lib/metrics';
import type { Suburb } from '../types/data';

export function PostcodeNote({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs font-semibold text-muted ${className}`} data-testid="postcode-note">
      {POSTCODE_NOTE}
    </p>
  );
}

/** Shown beside the price and yield of a suburb whose sales mostly sit elsewhere. */
export function ShareWarning({ row, className = '' }: { row: Suburb; className?: string }) {
  const text = shareWarning(row);
  if (!text) return null;
  return (
    <p role="note" data-testid="share-warning" className={`badge-warn flex items-start gap-2 rounded-2xl p-3 text-sm font-medium ${className}`}>
      <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>{text}</span>
    </p>
  );
}
