// Every photo's author, licence and source, and the plate credits (Method page).
import { useCredits } from '../../lib/photos';

export function PhotoCredits() {
  const credits = useCredits();
  const list = credits ? Object.values(credits).sort((a, b) => a.suburb.localeCompare(b.suburb)) : [];
  return (
    <>
      <p>
        Suburb photographs come from Wikimedia Commons through Wikidata, and only public domain, CC0, CC BY and CC BY-SA images are
        used. Each one is credited where it appears and listed below. A suburb without a reusable photograph shows a drawn plan
        instead of a stand-in. Plans are drawn from ABS suburb boundaries (CC BY 4.0) and, where shown, OpenStreetMap linework
        (© OpenStreetMap contributors, ODbL).
      </p>
      {credits && (
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold">Photo credits ({list.length})</summary>
          <ul className="credit-list mt-2 text-sm">
            {list.map((c) => (
              <li key={`${c.suburb}-${c.postcode}`}>
                <span className="code">{c.suburb}</span> ·{' '}
                <a href={c.source} target="_blank" rel="noopener noreferrer">
                  {c.title}
                </a>{' '}
                by {c.author},{' '}
                {c.licenceUrl ? (
                  <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer">
                    {c.licence}
                  </a>
                ) : (
                  c.licence
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
