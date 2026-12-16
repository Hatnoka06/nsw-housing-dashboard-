import { useShortlist } from '../hooks/useShortlist';
import { MAX_SHORTLIST } from '../lib/savedState';
import { stamp } from '../lib/stamp';
import { ShortlistIcon } from './icons';

/** The survey peg fills when the suburb is on the shortlist; the word "Shortlist" always shows beside it. */
export function ShortlistButton({ id, name, compact = false, primary = false }: { id: string; name: string; compact?: boolean; /** The screen's one primary action, until it is done. */ primary?: boolean }) {
  const shortlist = useShortlist();
  const saved = shortlist.has(id);
  const blocked = !saved && shortlist.full;
  const text = saved ? 'On shortlist' : blocked ? `Shortlist is full (${MAX_SHORTLIST})` : 'Add to shortlist';
  return (
    <button
      type="button"
      className={`btn shortlist-button ${primary && !saved ? 'btn-primary' : ''}`}
      aria-pressed={saved}
      disabled={blocked}
      title={text}
      aria-label={compact ? `Shortlist ${name}` : undefined}
      onClick={(e) => {
        if (!saved) stamp(e.currentTarget, name, 'shortlist');
        shortlist.toggle(id);
      }}
    >
      <ShortlistIcon size={18} active={saved} />
      {compact ? <span aria-hidden="true">Shortlist</span> : text}
    </button>
  );
}
