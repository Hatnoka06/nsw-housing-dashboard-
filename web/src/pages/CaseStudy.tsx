// CASE STUDY (/case-study, Addendum 2 §8 and Addendum 4): a write-up for people reviewing the
// work. Read mode: the field-notebook layout of the Method page. Numbers come from the data at
// runtime or from measured results (content/caseStudyResults.ts); nothing is estimated.
import { Link } from 'react-router';
import { MethodArticle, Section } from '../components/MethodIntro';
import { PaperCutSydney } from '../components/PaperCutSydney';
import { NotebookRail, PipelineDiagram } from '../components/method/Notebook';
import { RESULTS } from '../content/caseStudyResults';
import { useData } from '../hooks/useData';
import { useTitle } from '../hooks/useTitle';
import { formatInt } from '../lib/format';

const base = import.meta.env.BASE_URL;

function Shot({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="cs-shot">
      <img src={`${base}case-study/${src}`} alt={alt} loading="lazy" decoding="async" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const ANALYSES = [
  {
    title: 'Price against rent, with yield lines',
    shot: 'analysis-isolines.webp',
    body: 'Typical price on a log scale against weekly rent, with straight lines at 2%, 3%, 4% and 5% gross yield before costs. Yield becomes geometry: a suburb above a line earns more than that yield, so a reader compares hundreds of suburbs with one glance instead of reading a column.',
  },
  {
    title: 'Funnel plot: small samples swing wildly',
    shot: 'analysis-funnel.webp',
    body: 'Each suburb’s yield or resale gain against its sample size, inside 95% and 99.8% bands that narrow as n grows. The bands come from the data (between-suburb spread plus a sampling term), so a suburb outside them is unusual for its sample, and a striking figure from 25 sales is shown as likely noise.',
  },
  {
    title: 'Distance decay',
    shot: 'analysis-decay.webp',
    body: 'Price against distance from the Sydney CBD, houses and units faceted on one log scale with a LOESS line. The page only says “halves every N km” when a fit on the log price explains enough (R² ≥ 0.3 within 80 km); for units it does not, so it says nothing.',
  },
  {
    title: 'The yield and growth frontier',
    shot: 'analysis-frontier.webp',
    body: 'Among suburbs with high-reliability figures, the ones no other suburb beats on both gross yield and resale gain. It replaces a single blended score with the trade-off itself, and it never ranks weak figures.',
  },
  {
    title: 'Against its neighbours',
    shot: 'analysis-neighbours.webp',
    body: 'Each suburb against the median of same-type suburbs within 10 km, on price, rent, yield and gain. On the map, the same comparison finds value hotspots: price to rent at least 15% below the neighbours, high-reliability rows only.',
  },
] as const;

export default function CaseStudy() {
  const { meta } = useData();
  useTitle('Case study');
  const c = meta.counts;
  const minN = meta.thresholds.min_n;
  return (
    <MethodArticle rail={<NotebookRail />}>
      <PaperCutSydney>
        <p className="sheet-mark">Case study</p>
        <h1 className="cs-title">Lotline: screening NSW suburbs with the evidence in view</h1>
      </PaperCutSydney>
      <div className="px-1 pb-6 pt-6">
        <p className="text-muted measure">
          A static site that turns public NSW sales and rental bond records into one row per suburb and dwelling type, and helps a
          buyer or investor decide which suburbs deserve a closer look, and whether to rent or buy. This page explains the
          decisions behind it.
        </p>
      </div>

      <Section title="Problem, users and decisions">
        <p>
          Property sites show asking prices and a headline median with no idea of how many sales sit behind it. A first-home buyer
          with a budget, or an investor comparing yields, cannot tell a solid figure from a noisy one.
        </p>
        <ul>
          <li>
            <strong>Users.</strong> First-home buyers with a fixed budget; investors screening for yield; anyone checking whether
            renting is cheaper than buying in one suburb.
          </li>
          <li>
            <strong>Decision 1: evidence travels with every number.</strong> Each median carries its n, and below {minN} records
            the figure is not shown at all.
          </li>
          <li>
            <strong>Decision 2: screen, don’t predict.</strong> No forecasts and no time series: the site narrows a list and shows
            the limits of what the data can say.
          </li>
          <li>
            <strong>Decision 3: one question per page.</strong> Finder (which suburbs fit?), Suburb (what is behind the numbers?),
            Compare, Rent or buy, and Insights for the market as a whole.
          </li>
        </ul>
      </Section>

      <Section title="Data pipeline and how quality is enforced">
        <PipelineDiagram minN={minN} />
        <p>
          A Python pipeline reads the NSW Valuer General sales and NSW Fair Trading rental bonds, classifies dwelling types,
          removes outliers, and publishes {formatInt(c.rows)} suburb and type rows. No individual sale leaves the pipeline.
        </p>
        <ul>
          <li>A typed data contract (validated with a schema in the app) is the only thing the site reads.</li>
          <li>Missing is never shown as 0; it is shown as unavailable with the reason.</li>
          <li>Weak figures (low sample, implausible or prestige yields) are listed but never ranked.</li>
          <li>Gross yield is labelled “before costs” wherever it appears.</li>
        </ul>
        <p>
          <Link to="/method#data-coverage" className="link">
            See how much of NSW the data covers
          </Link>
        </p>
      </Section>

      <Section title="Design principles">
        <ul>
          <li>
            <strong>A survey plan, not a dashboard.</strong> Pages are chapters on paper with sheet marks and title blocks; the
            controls are drafting tools (a ruler for the budget, pegs for the shortlist).
          </li>
          <li>
            <strong>Two quiet inks and one loud colour.</strong> The loud colour marks only the current suburb, the budget line,
            the primary action and focus, so it always means “this one”.
          </li>
          <li>
            <strong>Evidence as line quality.</strong> Solid, dashed and dotted rules show high, medium and low reliability, always
            with a text label.
          </li>
          <li>
            <strong>Every chart answers its question in words.</strong> A takeaway sentence, “How to read this”, a data table,
            PNG export and a “Too few suburbs” state.
          </li>
          <li>
            <strong>Data is never sketched.</strong> The hand-drawn plates and ink live in frames and illustrations; marks, axes
            and numbers stay exact.
          </li>
        </ul>
      </Section>

      <Section title="Before and after">
        <p>The same pages before the redesign (left) and after (right).</p>
        <div className="cs-pairs">
          {(['finder', 'suburb', 'insights', 'rent-vs-buy'] as const).map((p) => (
            <div key={p} className="cs-pair">
              <Shot src={`before-${p}.jpg`} alt={`The ${p.replace(/-/g, ' ')} page before the redesign`} caption="Before" />
              <Shot src={`after-${p}.webp`} alt={`The ${p.replace(/-/g, ' ')} page after the redesign`} caption="After" />
            </div>
          ))}
        </div>
      </Section>

      <Section title="The sketchbook system">
        <p>
          Every suburb page opens with a picture. Where a freely licensed photograph exists (Wikimedia Commons, licence checked,
          credited on the image) it is used; otherwise a pen-and-ink plate is drawn from OpenStreetMap linework (roads, rail,
          water and buildings) or, at least, the suburb boundary as a survey line with corner pegs, a north arrow and a scale bar.
          Plates are SVG, inlined so they take the page’s inks, and they draw themselves in when they first appear.
        </p>
        <p>
          A few pieces of craft carry the idea further. Every chart and the key figures have a folded corner: peel it to read the
          method note underneath (source, basis, window, sample and formula). This page opens on a paper-cut Sydney whose
          planes separate as you scroll. Explore, still behind a flag while it misses its frame budget on WebKit, lays every
          suburb’s plate on one wall by geography: a map of plates from afar, readable cards up close.
        </p>
        <div className="cs-analysis">
          <Shot src="craft-peel.webp" alt="A chart with its corner peeled back to show the method note" caption="Peel the corner" />
          <Shot src="craft-paper-cut.webp" alt="Paper-cut Sydney: ridge, skyline, terraces, cliffs and harbour as cut-paper planes" caption="Paper-cut Sydney" />
          <Shot src="craft-explore.webp" alt="The Explore wall zoomed in on Castle Hill, each card with its median and sample" caption="Explore (behind a flag)" />
        </div>
      </Section>

      <Section title="Analysis">
        <p>Five ways the site reads the market, each a method rather than a decoration.</p>
        <div className="cs-analysis">
          {ANALYSES.map((a) => (
            <article key={a.title} className="cs-analysis-item">
              <h3>{a.title}</h3>
              <Shot src={a.shot} alt={`${a.title} chart`} caption={a.title} />
              <p>{a.body}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section title="Accessibility and performance">
        <ul>
          <li>Every chart has a data table, a text takeaway and keyboard access; colour is never the only signal.</li>
          <li>Motion respects “reduce motion” and the site’s own “Motion off” switch.</li>
          <li>The overflow gate in the build fails if any page scrolls sideways at any width from 320 to 1920 pixels.</li>
          {RESULTS.unitTests !== null && RESULTS.e2eTests !== null && (
            <li>
              {formatInt(RESULTS.unitTests)} unit tests and {formatInt(RESULTS.e2eTests)} end-to-end tests
              {RESULTS.devices ? `, run on ${RESULTS.devices.join(', ')}` : ''}.
            </li>
          )}
        </ul>
        {RESULTS.lighthouse && (
          <div className="overflow-x-auto">
            <table className="table mt-3">
              <caption className="sr-only">Lighthouse scores, mobile</caption>
              <thead>
                <tr>
                  <th scope="col">Page (mobile)</th>
                  <th scope="col" className="num">Performance</th>
                  <th scope="col" className="num">Accessibility</th>
                  <th scope="col" className="num">Best practices</th>
                  <th scope="col" className="num">SEO</th>
                </tr>
              </thead>
              <tbody>
                {RESULTS.lighthouse.map((r) => (
                  <tr key={r.page}>
                    <th scope="row">{r.page}</th>
                    <td className="num">{r.performance}</td>
                    <td className="num">{r.accessibility}</td>
                    <td className="num">{r.bestPractices}</td>
                    <td className="num">{r.seo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="What I would do next">
        <ul>
          <li>Suburb boundaries on the map instead of points, so hotspots and the ripple read as areas.</li>
          <li>A shared tap readout for every chart, not only the core ones.</li>
          <li>Full drawn plates for every suburb without a photograph, once the map data service allows it.</li>
        </ul>
      </Section>
    </MethodArticle>
  );
}
