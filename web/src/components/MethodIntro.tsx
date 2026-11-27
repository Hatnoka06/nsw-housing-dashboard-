// The top of the method page. It needs no suburb data, so the build also writes it into
// dist/method.html (see src/prerender.tsx) and it is on screen before the app starts.
import type { ReactNode } from 'react';
import { ATTRIBUTION, NOT_ADVICE } from '../lib/constants';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="glass card prose">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function MethodArticle({ children }: { children: ReactNode }) {
  return <article className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-5">{children}</article>;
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
