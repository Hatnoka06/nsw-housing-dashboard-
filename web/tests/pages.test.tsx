// Renders pages to static HTML (no browser needed) and checks what a reader would see.
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AreaCard from '../src/components/charts/AreaCard';
import PairCard from '../src/components/charts/PairCard';
import PriceLadderCard from '../src/components/charts/PriceLadderCard';
import RatioCard from '../src/components/charts/RatioCard';
import ReliabilityCard from '../src/components/charts/ReliabilityCard';
import ScatterCard from '../src/components/charts/ScatterCard';
import SegmentDonut from '../src/components/charts/SegmentDonut';
import TopListsCard from '../src/components/charts/TopListsCard';
import { Layout } from '../src/components/Layout';
import { renderMethodShell } from '../src/prerender';
import { CompareProvider } from '../src/hooks/useCompare';
import { DataProvider } from '../src/hooks/useData';
import { ShortlistProvider } from '../src/hooks/useShortlist';
import { FOOTER_DISCLAIMER } from '../src/lib/constants';
import { applyFilters, DEFAULT_FILTERS, type Filters } from '../src/lib/filters';
import { areaComparison, houseVersusUnit, priceLadder, priceToRent, reliabilityView, scatter, topLists } from '../src/lib/insights';
import { buildDataset, type Dataset } from '../src/lib/loadData';
import Compare from '../src/pages/Compare';
import Finder from '../src/pages/Finder';
import Insights from '../src/pages/Insights';
import MapPage from '../src/pages/MapPage';
import Method from '../src/pages/Method';
import RentVsBuy from '../src/pages/RentVsBuy';
import Shortlist from '../src/pages/Shortlist';
import SuburbDetail from '../src/pages/SuburbDetail';
import type { Meta, Suburb } from '../src/types/data';
import { dataset, meta, row, suburbs } from './fixtures';

function render(url: string, pattern: string, page: ReactElement, data: Dataset = dataset): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <CompareProvider>
        <ShortlistProvider>
          <DataProvider value={data}>
            <Routes>
              <Route path={pattern} element={page} />
            </Routes>
          </DataProvider>
        </ShortlistProvider>
      </CompareProvider>
    </MemoryRouter>,
  );
}

/** Visible and screen reader text, with tags removed. */
const text = (html: string) =>
  html
    .replace(/<!-- -->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/\s+/g, ' ');

const detail = (id: string) => render(`/suburb/${id}`, '/suburb/:id', <SuburbDetail />);

describe('acceptance 1: Finder page for budget 1,500,000, House, Invest', () => {
  const html = render('/?budget=1500000&type=house&goal=invest', '/', <Finder />);
  const rowsHtml = [...html.matchAll(/<tr[^>]*data-id="([^"]+)"[\s\S]*?<\/tr>/g)];

  it('lists ranked rows within budget and says what is hidden', () => {
    expect(text(html)).toMatch(/Within budget: [\d,]+ ranked at or under \$1\.5M/);
    expect(text(html)).toContain('more hidden to keep rankings reliable');
    expect(text(html)).toMatch(/show [\d,]+ not enough sales/);
    expect(rowsHtml.length).toBeGreaterThanOrEqual(25);
    for (const [, id] of rowsHtml) {
      const r = suburbs.find((x) => x.id === id)!;
      expect(r.segment).toBe('house_urban');
      expect(r.prestige || r.suspect_yield || r.low_sample_yield || r.low_sample_price).toBeFalsy();
    }
  });

  it('lists low sample rows greyed, without ranking, when asked to include them', () => {
    const open = text(render('/?budget=1500000&type=house&low=1', '/', <Finder />));
    expect(open).toContain('Listed but not ranked');
    expect(open).toContain('Not enough');
  });

  it('shows an n beside every median in the table', () => {
    for (const [rowHtml] of rowsHtml) {
      const cells = [...rowHtml.matchAll(/<td class="num" data-label="[^"]+">([\s\S]*?)<\/td>/g)].map((m) => text(m[1]!));
      expect(cells.length).toBe(6);
      // Price, rent, yield, price to rent, gain; the last cell is the n column itself.
      for (const cell of cells.slice(0, 5)) {
        if (/[$%]|\d+\.\d/.test(cell)) expect(cell).toMatch(/n=[\d,]+/);
      }
    }
  });

  it('says that gross yield is before costs and counts matches out of every suburb', () => {
    expect(text(html)).toContain('Gross yield (before costs)');
    expect(text(html)).toMatch(/[\d,]+ of 3,020 suburbs/);
  });
});

describe('acceptance 2: Castle Hill house page', () => {
  const html = detail('castle-hill-2154-house_urban');
  const page = text(html);

  it('shows price $2.53M, rent $950 per week and yield 1.96%', () => {
    expect(page).toContain('$2.53M');
    expect(page).toContain('$2,525,000');
    expect(page).toMatch(/\$950 (\$950 )?per week/);
    expect(page).toContain('1.96%');
  });

  it('shows the sample sizes and the resale gain label', () => {
    expect(page).toContain('n=381');
    expect(page).toContain('n=527');
    expect(page).toContain('Typical annual gain on homes resold in the last 2 years');
    expect(page).toContain('Median price change (can be distorted by new developments)');
  });

  it('shows the typical block, the LGA note and nearby places with their limits', () => {
    expect(page).toContain('Typical block 811 m² (middle half 696 to 938 m²), n=796.');
    expect(page).toContain('not the size of any particular home');
    expect(page).toContain('This suburb spans several LGAs');
    expect(page).toContain('Castle Hill, 0.7 km');
    expect(page).toContain('Nearest public hospital site');
    expect(page).toContain('government schools only');
    expect(page).toContain('not travel time');
  });

  it('shows the unit price and yield', () => {
    const unit = text(detail('castle-hill-2154-unit'));
    expect(unit).toContain('$1,007,000');
    expect(unit).toContain('4.13%');
  });

  it('says price and yield are for the main postcode, with a price basis tooltip', () => {
    // Once beside the price and once beside the yield.
    expect(html.match(/data-testid="postcode-note"/g)).toHaveLength(2);
    expect(page).toContain("Price and yield are based on the suburb's main postcode.");
    expect(page).toContain("Price basis 12m: median of the latest 12 months of sales across the suburb's main postcode 2154");
    expect(page).not.toContain('data-testid="share-warning"');
    expect(html).not.toContain('data-testid="share-warning"');
  });

  it('links to a portal search in a new tab', () => {
    expect(html).toMatch(/href="https:\/\/www\.domain\.com\.au\/sale\/castle-hill-nsw-2154\/house\/\?price=2100000-2900000" target="_blank" rel="noopener noreferrer"/);
    expect(page).toContain('See homes for sale in this suburb');
  });
});

describe('detail pages with thin or missing data', () => {
  it('hides the median of a low sample row and gives its n', () => {
    const r = suburbs.find((x) => x.id === 'lismore-2480-unit')!;
    expect(r.low_sample_price).toBe(true);
    const page = text(detail(r.id));
    expect(page).toContain('Not enough sales');
    expect(page).toContain(`n=${r.n_price_24m} · 24m basis`);
    expect(page).not.toContain('$542,500 \u00b7');
    expect(page).not.toMatch(/Typical price (Not enough data )?\$542,500/);
    expect(page).not.toContain('Typical block');
  });

  it('says no station is listed rather than none', () => {
    const r = suburbs.find((x) => x.km_station === null && x.lat !== null)!;
    expect(text(detail(r.id))).toContain('No listed station within 50 km');
  });

  it('never prints NaN, undefined or null on any kind of row', () => {
    const kinds = [
      suburbs.find((r) => r.segment === 'rural_house')!,
      suburbs.find((r) => r.prestige === true)!,
      suburbs.find((r) => r.suspect_yield === true)!,
      suburbs.find((r) => r.low_sample_price)!,
      suburbs.find((r) => r.rent_median === null && r.segment !== 'rural_house'),
      suburbs.find((r) => r.lat === null),
      suburbs.find((r) => r.mix_shift === true)!,
      ...suburbs.filter((_, i) => i % 97 === 0),
    ];
    for (const r of kinds) {
      if (!r) continue;
      expect(text(detail(r.id)), r.id).not.toMatch(/\bNaN\b|\bundefined\b|\bnull\b|Infinity/);
    }
  });

  it('warns beside price and yield when share_low is true', () => {
    const split = suburbs.find((r) => r.share_low === true && !r.low_sample_price)!;
    const html = detail(split.id);
    expect(html.match(/data-testid="share-warning"/g)).toHaveLength(2);
    expect(text(html)).toContain(`of this suburb's sales are in its main postcode ${split.postcode}`);
    expect(text(html)).toContain('Low postcode share');
    const rvb = render(`/rent-vs-buy?suburb=${split.id}`, '/rent-vs-buy', <RentVsBuy />);
    expect(rvb).toContain('data-testid="share-warning"');
  });

  it('flags prestige yields', () => {
    const r = suburbs.find((x) => x.prestige === true && !x.low_sample_price)!;
    expect(text(detail(r.id))).toContain('Yield indicative: rented homes here are smaller than homes sold');
  });

  it('handles an unknown id', () => {
    expect(text(detail('nowhere'))).toContain('Suburb not found');
  });
});

describe('How this compares: small groups show a rank, not a percentile', () => {
  /** The suburb's page among `inLga` suburbs of its council plus `elsewhere` in another, dearest first. */
  const comparison = (inLga: number, elsewhere: number, place: number) => {
    const rows = [
      ...Array.from({ length: inLga }, (_, i) => row({ id: `in-${i + 1}`, price: 2_000_000 - i * 10_000 })),
      ...Array.from({ length: elsewhere }, (_, i) => row({ id: `out-${i}`, lga: 'Elsewhere', price: 500_000 })),
    ];
    const html = render(`/suburb/in-${place}`, '/suburb/:id', <SuburbDetail />, buildDataset(meta, rows));
    const section = html.slice(html.indexOf('aria-labelledby="compare-title"'), html.indexOf('aria-labelledby="rvb-title"'));
    // Price, yield and gain, each for all of NSW and then the council.
    const bars = section.split('data-testid="position"').slice(1);
    return { section: text(section), price: { nsw: bars[0]!, lga: bars[1]! } };
  };

  it('shows the rank for a council with 29 suburbs and a percentile for all of NSW', () => {
    const { price, section } = comparison(29, 20, 3);
    expect(text(price.lga)).toContain('Ranked 3 of 29');
    expect(text(price.lga)).not.toContain('percentile');
    expect(price.lga).not.toContain('bg-ink-data');
    expect(text(price.nsw)).toMatch(/\d+(st|nd|rd|th) percentile of 49/);
    expect(price.nsw).toContain('bg-ink-data');
    expect(section).toContain('Where fewer than 30 suburbs can be compared, a rank is shown instead');
  });

  it('shows a percentile from 30 suburbs', () => {
    const { price } = comparison(30, 0, 1);
    expect(text(price.lga)).toContain('100th percentile of 30');
    expect(text(price.lga)).not.toContain('Ranked');
  });

  it('ranks all of NSW too when it holds fewer than 30', () => {
    const { price, section } = comparison(5, 4, 5);
    expect(text(price.nsw)).toContain('Ranked 5 of 9');
    expect(text(price.lga)).toContain('Ranked 5 of 5');
    expect(section).not.toMatch(/\d(st|nd|rd|th) percentile/);
  });
});

describe('Median price change card: warnings lower the reliability', () => {
  const card = (over: Partial<Suburb>) => {
    const r = row(over);
    const html = render(`/suburb/${r.id}`, '/suburb/:id', <SuburbDetail />, buildDataset(meta, [r]));
    const from = html.indexOf('Median price change (can be distorted');
    return text(html.slice(from, html.indexOf('</section>', from)));
  };

  it('keeps the level from the sample size when there is no warning', () => {
    expect(card({ n_growth: 200 })).toContain('High reliability');
    expect(card({ n_growth: 50 })).toContain('Medium reliability');
  });

  it.each([
    ['unstable growth', { unstable_growth: true }, ['Unstable growth']],
    ['a mix shift', { mix_shift: true }, ['Mix shift']],
    ['both', { unstable_growth: true, mix_shift: true }, ['Unstable growth', 'Mix shift']],
  ])('shows Low for %s and keeps the warning', (_, flags, warnings) => {
    for (const n of [200, 50, 25]) {
      const page = card({ ...flags, n_growth: n });
      expect(page).toContain('Low reliability');
      expect(page).not.toMatch(/High reliability|Medium reliability/);
      for (const warning of warnings) expect(page).toContain(warning);
    }
  });

  it('does not raise a card with too few sales to Low', () => {
    const page = card({ unstable_growth: true, n_growth: 10 });
    expect(page).toContain('Not enough data');
    expect(page).not.toContain('Low reliability');
    expect(page).toContain('Unstable growth');
  });

  it('lowers only this card', () => {
    const r = row({ mix_shift: true });
    const page = text(render(`/suburb/${r.id}`, '/suburb/:id', <SuburbDetail />, buildDataset(meta, [r])));
    expect(page.match(/Low reliability/g)).toHaveLength(1);
    expect(page).toContain('High reliability');
  });
});

describe('Compare and rent versus buy pages', () => {
  const ids = ['castle-hill-2154-house_urban', 'castle-hill-2154-unit', 'blacktown-2148-unit', 'orange-2800-house_urban', 'dubbo-2830-unit'];
  const page = text(render(`/compare?ids=${ids.join(',')}&budget=1500000`, '/compare', <Compare />));

  it('compares up to four suburbs without the median change figures', () => {
    expect(page).toContain('Blacktown');
    expect(page).not.toContain('Dubbo');
    expect(page).toContain('Highest');
    expect(page).not.toContain('Change over 1 year');
  });

  it('adds the typical block and marks suburbs outside the shared filters', () => {
    expect(page).toContain('Typical block (houses sold)');
    expect(page).toContain('Nearest station (straight line)');
    expect(page).toContain('Outside current filters');
    expect(page).toMatch(/of 3,020 suburbs/);
  });

  it('prefills the calculator from a suburb and labels placeholders', () => {
    const html = render('/rent-vs-buy?suburb=castle-hill-2154-house_urban', '/rent-vs-buy', <RentVsBuy />);
    expect(html).toContain('value="2525000"');
    expect(html).toContain('value="950"');
    expect(html).toContain('value="7.52"');
    expect(text(html)).toContain('Main postcode median price (12m), n=381');
    expect(text(html)).toContain('Main postcode median rent, n=527');
    expect(text(html)).toContain('Suburb median resale gain, n=98');
    expect(text(html)).toContain('Illustrative placeholder, not market data');
    expect(text(html)).toContain('ignores tax');
  });
});

describe('Insights, Map and Shortlist pages', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows a KPI strip with an n on every figure', () => {
    const page = text(render('/insights', '/insights', <Insights />));
    expect(page).toContain('Market overview');
    for (const label of ['Suburbs in view', 'Median typical price', 'Median gross yield (before costs)', 'Median annual resale gain', 'Median price to rent']) {
      expect(page).toContain(label);
    }
    expect((page.match(/n=[\d,]+/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it('names the most restrictive filter when nothing matches', () => {
    const page = text(render('/insights?miny=50', '/insights', <Insights />));
    expect(page).toContain('0 of 3,020 suburbs');
    expect(page).toContain('The most restrictive filter is Gross yield at least 50%');
  });

  it('renders the map page with its notes before the map library loads', () => {
    const page = text(render('/map', '/map', <MapPage />));
    expect(page).toContain('suburbs on the map');
    expect(page).toContain('Public hospital sites');
    expect(page).toContain('Government schools');
    expect(page).toContain('not travel time');
  });

  it('prints a shortlist summary with flags, windows and the advice line', () => {
    const store = { getItem: () => JSON.stringify(['castle-hill-2154-house_urban', 'lismore-2480-unit']), setItem: () => {} };
    vi.stubGlobal('window', { localStorage: store, addEventListener: () => {}, removeEventListener: () => {} });
    const page = text(render('/shortlist', '/shortlist', <Shortlist />));
    expect(page).toContain('2 of 6 places used');
    expect(page).toContain('Not financial advice');
    expect(page).toContain('sales 10 Aug 2024 to 9 Aug 2026');
    expect(page).toContain('Spans several LGAs');
    expect(page).toContain('Low sample');
    expect(page).toContain('High reliability');
  });
});

describe('postcode label on every page that lists prices and yields', () => {
  it.each([
    ['/', <Finder key="f" />],
    ['/insights', <Insights key="i" />],
    ['/map', <MapPage key="m" />],
    ['/compare?ids=castle-hill-2154-house_urban,castle-hill-2154-unit', <Compare key="c" />],
  ] as const)('%s', (url, page) => {
    expect(text(render(url, url.split('?')[0]!, page))).toContain("Price and yield are based on the suburb's main postcode.");
  });
});

describe('acceptance 7 and 9: the seven chart groups', () => {
  const filters: Filters = { ...DEFAULT_FILTERS, budget: 1_200_000 };
  const view = applyFilters(suburbs, filters, meta);
  const noop = () => {};
  const charts = (v = view, f = filters) =>
    render(
      '/insights',
      '/insights',
      <>
        <PriceLadderCard view={v} filters={f} />
        <ScatterCard view={v} filters={f} onBrush={noop} />
        <RatioCard view={v} />
        <AreaCard view={v} filters={f} change={noop} />
        <PairCard view={v} filters={f} />
        <ReliabilityCard view={v} />
        <TopListsCard view={v} filters={f} />
        <SegmentDonut view={v} filters={f} change={noop} />
      </>,
    );
  const html = charts();
  const page = text(html);

  it('draws all seven with the takeaway computed from the filtered rows', () => {
    for (const title of ['Where is my budget going?', 'Where is the best return?', 'Is it cheaper to rent or buy here?', 'How do areas compare?', 'House or unit?', 'How much can I trust it?', 'Highest gross yield (before costs)', 'Highest resale gain', 'Most room under budget', 'Highest combined score']) {
      expect(page).toContain(title);
    }
    for (const takeaway of [
      priceLadder(view, filters, meta).takeaway,
      scatter(view, filters, meta).takeaway,
      priceToRent(view, meta).takeaway,
      areaComparison(view, 'price', meta).takeaway,
      houseVersusUnit(view, filters, meta).takeaway,
      reliabilityView(view, meta).takeaway,
      ...topLists(view, filters, meta).map((l) => l.takeaway),
    ]) {
      expect(page).toContain(takeaway);
    }
    expect((html.match(/<svg data-chart/g) ?? []).length).toBe(10);
    expect(page).toContain('How to read this');
  });

  it('says how many rows each chart hides and draws no trend line', () => {
    expect((html.match(/data-testid="chart-hidden"/g) ?? []).length).toBe(10);
    expect(page).toMatch(/Hidden: [\d,]+ not enough sales/);
    // Only median guides are drawn: no fitted line, and nothing described as a trend.
    expect(html).not.toMatch(/<polyline|recharts-line/);
    expect(page.toLowerCase()).not.toContain('trend');
  });

  it('refuses to chart fewer than ten suburbs', () => {
    const few = applyFilters(suburbs, { ...filters, search: 'castle hill' }, meta);
    const thin = text(charts(few));
    expect(thin).toContain('Too few suburbs to chart');
    expect((charts(few).match(/<svg data-chart/g) ?? []).length).toBeLessThan(3);
  });
});

describe('method page prerender', () => {
  const html = renderMethodShell(meta.sources, '/');

  it('holds the title and the longest paragraph without any suburb data', () => {
    expect(html).toContain('<h1>Method and data quality</h1>');
    expect(text(html)).toContain('Location data: NSW government schools');
    expect(text(html)).toContain(meta.sources[0]!);
    // Search is a command palette opened from the top bar (Lotline P3).
    expect(html).toContain('aria-label="Search suburbs"');
    // Nothing that depends on meta.json beyond the source names, so nothing can go stale.
    expect(text(html)).not.toContain('3,020');
    expect(text(html)).not.toContain('Time windows');
  });

  it('matches the markup the app renders for the same part', () => {
    const app = render('/method', '/method', <Method />);
    const article = (s: string) => s.slice(s.indexOf('<article'), s.indexOf('</section>'));
    expect(article(app)).toBe(article(html));
  });
});

describe('footer', () => {
  it('carries the disclaimer, data windows and attribution', () => {
    const page = text(
      renderToStaticMarkup(
        <MemoryRouter>
          <CompareProvider>
            <ShortlistProvider>
              <Layout meta={meta}>
                <p>page</p>
              </Layout>
            </ShortlistProvider>
          </CompareProvider>
        </MemoryRouter>,
      ),
    );
    expect(page).toContain(FOOTER_DISCLAIMER);
    // Written out in full: the licence wording must not drift.
    expect(page).toContain(
      'Contains data from NSW Valuer General (property sales) and NSW Fair Trading (rental bonds), licensed under CC BY 3.0 Australia; NSW Department of Education (schools) and Transport for NSW (stations), CC BY; ABS ASGS boundaries, CC BY 4.0. Hospital locations: NSW Health / AIHW MyHospitals (licence not specified). Screening tool using historical data. Not financial advice.',
    );
    expect(page).not.toContain('to be confirmed');
    expect(page).toContain('Sales 10 Aug 2024 to 9 Aug 2026');
    expect(page).toContain('Rental bonds Sep 2025 to Aug 2026');
  });
});

describe('acceptance 6: method page reads meta.json', () => {
  const method = (m: Meta) => text(render('/method', '/method', <Method />, { ...dataset, meta: m }));

  it('shows the published windows and counts', () => {
    const page = method(meta);
    for (const value of ['10 Aug 2024', '9 Aug 2026', '10 Aug 2025', 'Sep 2025', 'Aug 2026', '3,020', '1,954', '996', '2,948', '126']) {
      expect(page).toContain(value);
    }
  });

  it('changes when meta.json changes', () => {
    const changed: Meta = {
      ...meta,
      sales_window: { start: '2030-03-02', end: '2032-03-01', months: 24, rule_used: 'lag_85pct' },
      rent_window: { start: '2031-04-01', end: '2032-03-01', months: 12 },
      thresholds: { ...meta.thresholds, min_n: 33, prestige_price: 4_500_000 },
      counts: { rows: 12_345, by_segment: { house_urban: 7_001, unit: 5_002, rural_house: 342 }, with_yield: 9_876, lgas: 77 },
      sources: ['A different source'],
    };
    const page = method(changed);
    for (const value of ['2 Mar 2030', '1 Mar 2032', 'Apr 2031', '85%', '12,345', '7,001', '5,002', '342', '9,876', '77', 'at least 33', '$4.5M', 'A different source']) {
      expect(page).toContain(value);
    }
    for (const published of ['3,020', '1,954', '2,948', '10 Aug 2024']) expect(page).not.toContain(published);
  });
});
