// A chapter of the sketchbook (design escalation §2): a full-bleed spread that opens with a sheet
// mark and its title in the margin column, a margin note with a leader into the content, and the
// content offset to the right. Chapters alternate paper and harbour field.
import type { ReactNode } from 'react';

export function Chapter({
  id,
  mark,
  title,
  note,
  field = false,
  children,
  className = '',
}: {
  id: string;
  mark: string;
  title: ReactNode;
  note?: ReactNode;
  field?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`chapter suburb-section ${field ? 'on-field' : ''} ${className}`} aria-labelledby={`${id}-h`}>
      <div className="spread">
        <header className="spread-margin">
          <p className="sheet-mark">{mark}</p>
          <h2 id={`${id}-h`} className="chapter-h chapter-h-sm">
            {title}
          </h2>
          {note && <p className="margin-col-note mt-3">{note}</p>}
        </header>
        <div className="spread-body">{children}</div>
      </div>
    </section>
  );
}
