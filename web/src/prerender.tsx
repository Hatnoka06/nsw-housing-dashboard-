// Run by scripts/postbuild.mjs to write the static top of the method page. It renders the
// same components the app does, so nothing moves or grows when the app takes over.
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { Layout } from './components/Layout';
import { NotebookRail } from './components/method/Notebook';
import { MethodArticle, MethodIntro } from './components/MethodIntro';
import { CompareProvider } from './hooks/useCompare';
import { ShortlistProvider } from './hooks/useShortlist';

export function renderMethodShell(sources: string[], base: string): string {
  return renderToStaticMarkup(
    <StaticRouter basename={base} location={`${base}method`}>
      <CompareProvider>
        <ShortlistProvider>
          <Layout meta={null} onNeedSuburbs={() => undefined}>
            <MethodArticle rail={<NotebookRail />}>
              <MethodIntro sources={sources} />
            </MethodArticle>
          </Layout>
        </ShortlistProvider>
      </CompareProvider>
    </StaticRouter>,
  );
}
