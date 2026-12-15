import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/martian-mono/wdth.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App, { type Initial } from './App';
import { CompareProvider } from './hooks/useCompare';
import { ShortlistProvider } from './hooks/useShortlist';
import './index.css';
import { loadMeta } from './lib/loadData';


const base = import.meta.env.BASE_URL;
const route = window.location.pathname.slice(base.length - 1).replace(/\/+$/, '') || '/';

// Entering on the map: fetch the map library alongside the data.
if (route === '/map') void import('./components/map/MapView');

/**
 * The method page arrives with its top already drawn. Fetch what the full page needs
 * before the first render, so React replaces it in one step with no loading screen.
 */
async function prepare(): Promise<Initial | undefined> {
  if (route !== '/method') return undefined;
  try {
    const [meta, page] = await Promise.all([loadMeta(base), import('./pages/Method')]);
    return { meta, Method: page.default };
  } catch (e) {
    // The app loads again below and shows what is wrong.
    console.warn(e);
    return undefined;
  }
}

const start = async () => {
  const initial = await prepare();
  // Addendum 3's loud budget, watched while developing; never shipped in a build.
  if (import.meta.env.DEV) void import('./lib/loudCheck').then((m) => m.watchLoud());
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      {/* The filters live in the URL. Without this, URL updates are low priority transitions
          and a quick second change can overwrite the first. Heavy result work is debounced. */}
      <BrowserRouter basename={base} useTransitions={false}>
        <CompareProvider>
          <ShortlistProvider>
            <App initial={initial} />
          </ShortlistProvider>
        </CompareProvider>
      </BrowserRouter>
    </StrictMode>,
  );
};

// Let the browser paint the text in index.html first; a hidden tab has no frames to wait for.
if (document.visibilityState === 'visible') requestAnimationFrame(() => window.setTimeout(start, 0));
else start();
