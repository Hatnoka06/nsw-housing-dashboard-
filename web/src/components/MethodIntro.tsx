// The top of the method page. It needs no suburb data, so the build also writes it into
// dist/method.html (see src/prerender.tsx) and it is on screen before the app starts.
import type { ReactNode } from 'react';
import { ATTRIBUTION, NOT_ADVICE } from '../lib/constants';

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** A notebook page: the title sits in the margin on wide screens. */
export function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id ?? slug(title)} className="nb-page prose">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** The field notebook: a margin column (contents and reading rule, filled in by the app) and the text. */
export function MethodArticle({ children, rail }: { children: ReactNode; rail?: ReactNode }) {
  return (
    <article className="nb">
      <aside className="nb-margin">{rail}</aside>
      <div className="nb-body">{children}</div>
    </article>
  );
}

export function MethodIntro({ sources }: { sources: string[] }) {
  return (
    <>
      <div className="px-1">
        <h1>Method and data quality</h1>
        <p className="mt-2 text-muted">
          This dashboard answers one question: with a given budget and goal, which New South Wales suburbs deserve a closer look,
          and should you rent or buy? It is a screening tool. It narrows the list and shows how much evidence sits behind each
          number; it does not value a property or predict the market.
        </p>
      </div>

      <Section title="Sources">
        <ul>
          {sources.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p>
          Only aggregated figures are published here. Individual sales stay with the data pipeline and are not part of this site.
        </p>
        <p>
          Location data: NSW government schools (NSW Department of Education), train and metro station entrances (Transport for
          NSW), public hospital sites (NSW Health), and suburb boundaries from the Australian Bureau of Statistics. The map
          background is from OpenFreeMap with data from OpenStreetMap contributors.
        </p>
        <p className="text-sm text-muted">
          {ATTRIBUTION}. {NOT_ADVICE}.
        </p>
      </Section>
    </>
  );
}
