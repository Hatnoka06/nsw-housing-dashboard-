// "What this means for <Suburb>" (Addendum 1 §D): the narrator's lines as a field note. With no
// current suburb it explains the tab and invites a pick. Caution lines carry the dotted rule of
// the reliability grammar, never colour alone.
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useCurrentSuburb } from '../hooks/useCurrentSuburb';
import { useData } from '../hooks/useData';
import { titleCase } from '../lib/format';
import { narrateSuburb, TAB_INTRO, type Line } from '../lib/narrate';
import { positionsFor } from '../lib/position';

export function NarratorPanel({ tab, lead }: { tab: keyof typeof TAB_INTRO; lead?: string }) {
  const { meta, suburbs, byId } = useData();
  const [id] = useCurrentSuburb();
  const row = id ? byId.get(id) : undefined;
  const story = useMemo(() => (row ? narrateSuburb(row, suburbs, meta, positionsFor(row, suburbs, meta)) : null), [row, suburbs, meta]);
  const lines: Line[] = story?.lines ?? [];
  return (
    <aside className="narrator vellum" aria-labelledby="narrator-title" data-current={row ? '' : undefined}>
      <p className="narrator-kicker code">Field note</p>
      <h2 id="narrator-title" className="narrator-title">
        {row ? `What this means for ${titleCase(row.suburb)}` : 'What this page is for'}
      </h2>
      {lead && <p className="narrator-lead">{lead}</p>}
      {story ? (
        <>
          <p className="narrator-headline">{story.headline}</p>
          <ul className="narrator-lines">
            {lines.map((l) => (
              <li key={l.text} className={l.tone === 'caution' ? 'narrator-caution' : undefined}>
                {l.tone === 'caution' && <span className="sr-only">Caution: </span>}
                {l.text}
              </li>
            ))}
          </ul>
          {/* On the suburb's own page the link would lead back to itself. */}
          {tab !== 'suburb' && (
            <Link to={`/suburb/${row!.id}`} className="link tap mt-2 text-sm font-semibold">
              Open {titleCase(row!.suburb)}
            </Link>
          )}
        </>
      ) : (
        <p className="narrator-lead">{TAB_INTRO[tab]}</p>
      )}
    </aside>
  );
}
