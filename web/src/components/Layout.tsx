// The app shell (BUILD_SPEC 6.1 and 6.2): sidebar on desktop, icon rail on tablet,
// bottom tab bar on phone, with a top bar everywhere.
import { m, useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarRange,
  GitCompareArrows,
  LayoutList,
  Map as MapIcon,
  Menu,
  Moon,
  Scale,
  Search,
  Star,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useCompare } from '../hooks/useCompare';
import { usePhone } from '../hooks/useMedia';
import { useShortlist } from '../hooks/useShortlist';
import { FILTER_KEYS } from '../lib/filters';
import { formatDate, formatMonth } from '../lib/format';
import type { Meta, Suburb } from '../types/data';
import { Footer } from './Footer';
import { GlobalSearch } from './GlobalSearch';
import { Sheet } from './Sheet';

interface Item {
  path: string;
  label: string;
  short?: string;
  icon: LucideIcon;
}

const FINDER: Item = { path: '/', label: 'Finder', icon: LayoutList };
const INSIGHTS: Item = { path: '/insights', label: 'Insights', icon: BarChart3 };
const MAP: Item = { path: '/map', label: 'Map', icon: MapIcon };
const COMPARE: Item = { path: '/compare', label: 'Compare', icon: GitCompareArrows };
const SHORTLIST: Item = { path: '/shortlist', label: 'Shortlist', icon: Star };
const RVB: Item = { path: '/rent-vs-buy', label: 'Rent vs buy', icon: Scale };
const METHOD: Item = { path: '/method', label: 'Method and data quality', short: 'Method', icon: BookOpen };

const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'Explore', items: [FINDER, INSIGHTS, MAP] },
  { title: 'Decide', items: [COMPARE, SHORTLIST, RVB] },
  { title: 'About', items: [METHOD] },
];

const SHARES_FILTERS = new Set(['/', '/insights', '/map', '/compare']);

/** The last filters used on a filtered page, so moving between pages keeps them. */
function useNavTargets() {
  const { pathname, search } = useLocation();
  const compare = useCompare();
  const remembered = useRef('');
  if (SHARES_FILTERS.has(pathname)) {
    const current = new URLSearchParams(search);
    const kept = new URLSearchParams();
    for (const [key, value] of current) if (FILTER_KEYS.includes(key)) kept.append(key, value);
    remembered.current = kept.toString();
  }
  return (path: string) => {
    if (!SHARES_FILTERS.has(path)) return { pathname: path };
    const params = new URLSearchParams(remembered.current);
    if (path === '/compare' && compare.ids.length) params.set('ids', compare.ids.join(','));
    return { pathname: path, search: params.toString() ? `?${params}` : '' };
  };
}

function ThemeToggle() {
  const [dark, setDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {
      // Storage can be blocked; the choice then lasts for this visit.
    }
    setDark(next);
  };
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" className="btn !px-2" onClick={toggle} aria-label={label} title={label}>
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[0.7rem] font-bold text-accent-contrast">
      {n}
    </span>
  );
}

function Sidebar({ meta, to }: { meta: Meta | null; to: (path: string) => object }) {
  const compare = useCompare();
  const shortlist = useShortlist();
  const counts: Record<string, number> = { '/compare': compare.ids.length, '/shortlist': shortlist.ids.length };
  return (
    <aside className="no-print sticky top-4 hidden h-[calc(100dvh-2rem)] w-18 shrink-0 sm:block lg:w-62">
      <div className="glass flex h-full flex-col gap-4 overflow-y-auto p-3">
        <Link to="/" className="flex min-h-11 items-center justify-center gap-3 lg:justify-start lg:px-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-strong text-strong-contrast">
            <Building2 size={20} aria-hidden="true" />
          </span>
          <span className="sr-only leading-tight lg:not-sr-only">
            <span className="block font-bold">NSW Housing</span>
            <span className="block text-xs text-muted">Suburb dashboard</span>
          </span>
        </Link>
        <nav aria-label="Main" className="grid gap-3">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="sr-only px-3 pb-1 text-[0.68rem] font-bold tracking-wider text-muted uppercase lg:not-sr-only">
                {group.title}
              </p>
              <ul className="grid gap-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={to(item.path)}
                      end={item.path === '/'}
                      title={item.label}
                      className="relative flex min-h-11 items-center justify-center rounded-full text-sm font-semibold lg:justify-start lg:px-3"
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <m.span
                              layoutId="nav-pill"
                              className="absolute inset-0 rounded-full bg-accent"
                              transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                            />
                          )}
                          <span
                            className={`relative flex items-center gap-3 ${isActive ? 'text-accent-contrast' : ''}`}
                          >
                            <item.icon size={18} aria-hidden="true" />
                            <span className="sr-only lg:not-sr-only">{item.short ?? item.label}</span>
                          </span>
                          <span className="absolute top-0 right-0 lg:top-auto lg:right-2">
                            <Count n={counts[item.path] ?? 0} />
                          </span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {meta && (
          <div className="mt-auto hidden rounded-2xl border border-line bg-solid p-3 text-xs lg:block">
            <p className="flex items-center gap-2 font-bold">
              <CalendarRange size={14} aria-hidden="true" /> Data window
            </p>
            <p className="mt-1 text-muted">
              Sales {formatDate(meta.sales_window.start)} to {formatDate(meta.sales_window.end)}
            </p>
            <p className="text-muted">
              Rent {formatMonth(meta.rent_window.start)} to {formatMonth(meta.rent_window.end)}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

function BottomTabs({ to }: { to: (path: string) => object }) {
  const [more, setMore] = useState(false);
  const { pathname } = useLocation();
  const compare = useCompare();
  const shortlist = useShortlist();
  const counts: Record<string, number> = { '/compare': compare.ids.length, '/shortlist': shortlist.ids.length };
  useEffect(() => setMore(false), [pathname]);
  const cell = 'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.7rem] font-semibold';
  const rest = [MAP, RVB, METHOD];
  return (
    <>
      <nav
        aria-label="Main tabs"
        data-testid="bottom-tabs"
        className="no-print fixed inset-x-0 bottom-0 z-40 flex gap-1 border-t border-line bg-solid px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] sm:hidden"
      >
        {[FINDER, INSIGHTS, COMPARE, SHORTLIST].map((item) => (
          <NavLink
            key={item.path}
            to={to(item.path)}
            end={item.path === '/'}
            className={({ isActive }) => `${cell} ${isActive ? 'bg-accent text-accent-contrast' : ''}`}
          >
            <item.icon size={20} aria-hidden="true" />
            {item.label}
            <span className="absolute top-0.5 right-2">
              <Count n={counts[item.path] ?? 0} />
            </span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`${cell} ${rest.some((i) => i.path === pathname) ? 'bg-accent text-accent-contrast' : ''}`}
          aria-haspopup="dialog"
          onClick={() => setMore(true)}
        >
          <Menu size={20} aria-hidden="true" />
          More
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="More">
        <ul className="grid gap-2">
          {rest.map((item) => (
            <li key={item.path}>
              <Link to={to(item.path)} className="btn w-full !justify-start !rounded-2xl">
                <item.icon size={18} aria-hidden="true" /> {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

export function Layout({
  meta,
  suburbs,
  onNeedSuburbs,
  children,
}: {
  meta: Meta | null;
  suburbs?: Suburb[];
  /** Set on a page that has not loaded the suburbs: the search box asks for them. */
  onNeedSuburbs?: () => void;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const shortlist = useShortlist();
  const to = useNavTargets();
  const first = useRef(true);
  const [searching, setSearching] = useState(false);
  const searchable = suburbs !== undefined || onNeedSuburbs !== undefined;
  const search = (props: { autoFocus?: boolean; onDone?: () => void }) => (
    <GlobalSearch suburbs={suburbs ?? []} loading={!suburbs} onFocus={onNeedSuburbs} {...props} />
  );
  const phone = usePhone();

  // A new page starts at the top. Query string changes keep the scroll position.
  useEffect(() => {
    if (first.current) first.current = false;
    else window.scrollTo(0, 0);
    setSearching(false);
  }, [pathname]);

  return (
    <>
      <div className="backdrop" aria-hidden="true" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:btn">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-[100rem] items-start gap-4 px-2 pt-2 pb-24 sm:px-4 sm:py-4">
        {!phone && <Sidebar meta={meta} to={to} />}
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
          <header className="no-print glass relative z-30 flex items-center gap-2 !rounded-full px-3 py-2">
            <Link to="/" className="mr-auto flex min-h-11 items-center gap-2 font-bold sm:hidden">
              <Building2 size={20} aria-hidden="true" /> NSW Housing
            </Link>
            <div className="hidden min-w-0 flex-1 sm:block">{searchable && search({})}</div>
            {searchable && (
              <button type="button" className="btn !px-2 sm:!hidden" aria-label="Search suburbs" onClick={() => setSearching(true)}>
                <Search size={18} aria-hidden="true" />
              </button>
            )}
            <ThemeToggle />
            <Link to="/shortlist" className="btn !hidden sm:!inline-flex" aria-label={`Shortlist, ${shortlist.ids.length} suburbs`}>
              <Star size={16} aria-hidden="true" /> <span className="hidden lg:inline">Shortlist</span>
              <Count n={shortlist.ids.length} />
            </Link>
          </header>
          <div className="sm:panel sm:p-4 lg:p-5">
            <main id="main" tabIndex={-1} className="min-h-dvh min-w-0 outline-none">
              <m.div
                key={pathname}
                // Position only: fading the whole page would delay the largest paint.
                initial={reduced ? false : { y: 8 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.2 }}
              >
                {children}
              </m.div>
            </main>
            <Footer meta={meta} />
          </div>
        </div>
      </div>
      <BottomTabs to={to} />
      {searchable && (
        <Sheet open={searching} onClose={() => setSearching(false)} title="Search suburbs">
          <div className="min-h-[50dvh]">{search({ autoFocus: true, onDone: () => setSearching(false) })}</div>
        </Sheet>
      )}
    </>
  );
}
