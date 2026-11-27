import { Star } from 'lucide-react';
import { useShortlist } from '../hooks/useShortlist';
import { MAX_SHORTLIST } from '../lib/savedState';

export function ShortlistButton({ id, name, compact = false }: { id: string; name: string; compact?: boolean }) {
  const shortlist = useShortlist();
  const saved = shortlist.has(id);
  const blocked = !saved && shortlist.full;
  const text = saved ? 'On shortlist' : blocked ? `Shortlist is full (${MAX_SHORTLIST})` : 'Add to shortlist';
  return (
    <button
      type="button"
      className={`btn ${compact ? '!px-2' : ''}`}
      aria-pressed={saved}
      disabled={blocked}
      title={text}
      aria-label={compact ? `Shortlist ${name}` : undefined}
      onClick={() => shortlist.toggle(id)}
    >
      <Star size={16} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
      {!compact && text}
    </button>
  );
}
