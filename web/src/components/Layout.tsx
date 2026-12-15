// The app shell: a harbour-field sidebar on desktop, an icon rail on tablets, a top bar with
// bottom tabs on phones. The title block of each page and the footer sit on the field too.
import { EXPLORE_ENABLED } from '../lib/features';
import { m } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CurrentChip } from './CurrentChip';
import { CURRENT_KEY, useCurrentSuburb } from '../hooks/useCurrentSuburb';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useCompare } from '../hooks/useCompare';
import { useShortlist } from '../hooks/useShortlist';
import { FILTER_KEYS, parseFilters, writeFilters, type DwellingType } from '../lib/filters';
import { formatMonth } from '../lib/format';
import { SPRING, setMotionOff, useMotionOffSetting } from '../lib/motion';
import { SEGMENTS, type Meta, type Suburb } from '../types/data';
import { CommandPalette, PAGES } from './CommandPalette';
import { Footer } from './Footer';
import {
  CommandIcon,
  CompareIcon,
  DayIcon,
  FinderIcon,
  InsightsIcon,
  LogoMark,
  MapIcon,
  MethodIcon,
  NightIcon,
  RentBuyIcon,
  ShortlistIcon,
} from './icons';
import { Sheet } from './Sheet';
import { Trays } from './Trays';

type IconC = typeof FinderIcon;

interface Item {
  path: string;
  label: string;
  /** Under the icon on the tablet rail. */
  short: string;
  icon: IconC;
}

const FINDER: Item = { path: '/', label: 'Finder', short: 'Finder', icon: FinderIcon };
const INSIGHTS: Item = { path: '/insights', label: 'Insights', short: 'Insights', icon: InsightsIcon };
const MAP: Item = { path: '/map', label: 'Map', short: 'Map', icon: MapIcon };
const COMPARE: Item = { path: '/compare', label: 'Compare', short: 'Compare', icon: CompareIcon };
const SHORTLIST: Item = { path: '/shortlist', label: 'Shortlist', short: 'Shortlist', icon: ShortlistIcon };
const RVB: Item = { path: '/rent-vs-buy', label: 'Rent vs buy', short: 'Rent/buy', icon: RentBuyIcon };
const METHOD: Item = { path: '/method', label: 'Method and data quality', short: 'Method', icon: MethodIcon };
const CASE: Item = { path: '/case-study', label: 'Case study', short: 'Case study', icon: MethodIcon };
const EXPLORE: Item = { path: '/explore', label: 'Explore the wall', short: 'Explore', icon: MapIcon };

const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'Screen', items: [FINDER, INSIGHTS, MAP] },
  { title: 'Decide', items: [COMPARE, SHORTLIST, RVB] },
  { title: 'Trust', items: [METHOD] },
];

const SHARES_FILTERS = new Set(['/', '/insights', '/map', '/compare']);

/** The last filters used on a filtered page, so moving between pages keeps them. */
function useNavTargets() {
  const { pathname, search } = useLocation();
  const compare = useCompare();
  const [current] = useCurrentSuburb();
  const remembered = useRef('');
  if (SHARES_FILTERS.has(pathname)) {
    const current = new URLSearchParams(search);
    const kept = new URLSearchParams();
    for (const [key, value] of current) if (FILTER_KEYS.includes(key)) kept.append(key, value);
    remembered.current = kept.toString();
  }
  return useCallback(
    (path: string) => {
      // The current suburb travels with every tab (?s=), so it persists and shares.
      const params = SHARES_FILTERS.has(path) ? new URLSearchParams(remembered.current) : new URLSearchParams();
      if (path === '/compare' && compare.ids.length) params.set('ids', compare.ids.join(','));
      if (current) params.set(CURRENT_KEY, current);
      return { pathname: path, search: params.toString() ? `?${params}` : '' };
    },
    [compare.ids, current],
  );
}

function useDark(): [boolean, () => void] {
  const [dark, setDark] = useState(() => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));
  const toggle = useCallback(() => {
    const next = !document.documentElement.classList.contains('dark');
    const apply = () => {
      document.documentElement.classList.toggle('dark', next);
      setDark(next);
    };
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {
      // Storage can be blocked; the choice then lasts for this visit.
    }
    // The plotter redraw reveals the new theme with a scan line where the browser can.
    void import('../lib/plotter').then(({ plotterSwitch }) => plotterSwitch(apply), apply);
  }, []);
  return [dark, toggle];
}

function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, toggle] = useDark();
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" className={`btn ${className}`} onClick={toggle} aria-label={label} title={label}>
      {dark ? <DayIcon size={20} /> : <NightIcon size={20} />}
    </button>
  );
}

function MotionToggle() {
  const off = useMotionOffSetting();
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={off} onChange={(e) => setMotionOff(e.target.checked)} />
      Motion off
    </label>
  );
}

function Count({ n, tray }: { n: number; tray?: string }) {
  if (!n) return null;
  return (
    <span className="nav-count code" data-tray={tray}>
      {n}
    </span>
  );
}

function Lockup() {
  return (
    <Link to="/" className="lockup" aria-label="Lotline, NSW suburb screening. Go to the Finder">
      <LogoMark size={28} draw />
      <span className="lockup-words">
        <span className="lockup-name">Lotline</span>
        <span className="label lockup-descriptor">NSW suburb screening</span>
      </span>
    </Link>
  );
}

function Sidebar({ meta, to }: { meta: Meta | null; to: (path: string) => object }) {
  const compare = useCompare();
  const shortlist = useShortlist();
  const counts: Record<string, number> = { '/compare': compare.ids.length, '/shortlist': shortlist.ids.length };
  return (
    <aside className="app-nav on-field no-print">
      <div className="app-nav-inner">
        <Lockup />
        <nav aria-label="Main" className="grid gap-5">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <p className="nav-group label">{group.title}</p>
              <ul className="grid">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink to={to(item.path)} end={item.path === '/'} title={item.label} className="nav-item" viewTransition>
                      {({ isActive }) => (
                        <>
                          {isActive && <m.span layoutId="nav-bar" className="nav-bar" transition={SPRING} />}
                          <item.icon size={22} active={isActive} />
                          <span className="nav-label">{item.label}</span>
                          <span className="nav-short" aria-hidden="true">
                            {item.short}
                          </span>
                          <Count n={counts[item.path] ?? 0} tray={item.path === '/shortlist' ? 'shortlist' : undefined} />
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
          <dl className="app-nav-window">
            <div>
              <dt className="label">Sales</dt>
              <dd className="code">
                {formatMonth(meta.sales_window.start)} – {formatMonth(meta.sales_window.end)}
              </dd>
            </div>
            <div>
              <dt className="label">Rental bonds</dt>
              <dd className="code">
                {formatMonth(meta.rent_window.start)} – {formatMonth(meta.rent_window.end)}
              </dd>
            </div>
          </dl>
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
  useEffect(() => setMore(false), [pathname]);
  const rest = EXPLORE_ENABLED ? [EXPLORE, COMPARE, RVB, METHOD, CASE] : [COMPARE, RVB, METHOD, CASE];
  const restActive = rest.some((i) => i.path === pathname);
  const counts: Record<string, number> = { '/shortlist': shortlist.ids.length, '/compare': compare.ids.length };
  return (
    <>
      <nav aria-label="Main tabs" data-testid="bottom-tabs" className="bottom-tabs on-field no-print">
        {[FINDER, INSIGHTS, MAP, SHORTLIST].map((item) => (
          <NavLink key={item.path} to={to(item.path)} end={item.path === '/'} className="tab">
            {({ isActive }) => (
              <>
                {isActive && <m.span layoutId="tab-bar" className="tab-bar" transition={SPRING} />}
                <item.icon size={22} active={isActive} />
                <span>{item.label}</span>
                <Count n={counts[item.path] ?? 0} tray={item.path === '/shortlist' ? 'shortlist' : undefined} />
              </>
            )}
          </NavLink>
        ))}
        <button type="button" className="tab" aria-haspopup="dialog" aria-current={restActive ? 'page' : undefined} onClick={() => setMore(true)}>
          {restActive && <span className="tab-bar" />}
          <MethodIcon size={22} active={restActive} />
          <span>More</span>
          <Count n={counts['/compare'] ?? 0} />
        </button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="More">
        <ul className="grid divide-y divide-line border-y border-line">
          {rest.map((item) => (
            <li key={item.path}>
              <Link to={to(item.path)} className="flex min-h-14 items-center gap-3 font-semibold">
                <item.icon size={22} active={item.path === pathname} /> {item.label}
                {item.path === '/compare' && compare.ids.length > 0 && <span className="code text-muted">{compare.ids.length} chosen</span>}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex items-center justify-between gap-3">
          <MotionToggle />
          <ThemeToggle />
        </div>
      </Sheet>
    </>
  );
}

const SHORTCUTS: [string, string][] = [
  ['/  or  Ctrl K / ⌘K', 'Search suburbs, postcodes, councils and pages'],
  ...PAGES.filter((p) => p.keys).map((p): [string, string] => [p.keys!, `Go to ${p.label}`]),
  ['[  and  ]', 'Switch dwelling type (both, houses, units), or the segment on a suburb page'],
  ['?', 'Show these shortcuts'],
  ['Esc', 'Close a panel'],
];

const TYPES: DwellingType[] = ['both', 'house', 'unit'];

/** Keyboard shortcuts that work anywhere outside a text field. */
function useShortcuts(openPalette: () => void, openHelp: () => void, suburbs?: Suburb[]) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [, setParams] = useSearchParams();
  const pending = useRef<number | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest('input,textarea,select,[contenteditable]');
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        openPalette();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (pending.current !== null) {
        const target = ({ f: '/', i: '/insights', m: '/map' } as Record<string, string>)[e.key];
        window.clearTimeout(pending.current);
        pending.current = null;
        if (target) {
          e.preventDefault();
          navigate(target);
          return;
        }
      }
      if (e.key === '/') {
        e.preventDefault();
        openPalette();
      } else if (e.key === '?') {
        e.preventDefault();
        openHelp();
      } else if (e.key === 'g') {
        pending.current = window.setTimeout(() => (pending.current = null), 1200);
      } else if (e.key === '[' || e.key === ']') {
        const step = e.key === ']' ? 1 : -1;
        const suburbPage = /^\/suburb\/(.+)$/.exec(pathname);
        if (suburbPage && suburbs) {
          const row = suburbs.find((r) => r.id === decodeURIComponent(suburbPage[1]!));
          if (!row) return;
          const siblings = SEGMENTS.flatMap((s) => suburbs.filter((r) => r.suburb === row.suburb && r.segment === s));
          const at = siblings.findIndex((r) => r.id === row.id);
          const next = siblings[(at + step + siblings.length) % siblings.length];
          if (next && next.id !== row.id) navigate(`/suburb/${next.id}`, { replace: true });
        } else if (SHARES_FILTERS.has(pathname)) {
          setParams(
            (current) => {
              const f = parseFilters(current);
              const at = Math.max(0, TYPES.indexOf(f.type));
              return writeFilters({ ...f, type: TYPES[(at + step + TYPES.length) % TYPES.length]! }, current);
            },
            { replace: true },
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, openPalette, openHelp, pathname, setParams, suburbs]);
}

export function Layout({
  meta,
  suburbs,
  onNeedSuburbs,
  children,
}: {
  meta: Meta | null;
  suburbs?: Suburb[];
  /** Set on a page that has not loaded the suburbs: the search asks for them. */
  onNeedSuburbs?: () => void;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const to = useNavTargets();
  const first = useRef(true);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const byId = useMemo(() => new Map((suburbs ?? []).map((s) => [s.id, s])), [suburbs]);
  const openPalette = useCallback(() => setPalette(true), []);
  const closePalette = useCallback(() => setPalette(false), []);
  const openHelp = useCallback(() => setHelp(true), []);
  useShortcuts(openPalette, openHelp, suburbs);

  // A new page starts at the top. Query string changes keep the scroll position.
  useEffect(() => {
    if (first.current) first.current = false;
    else window.scrollTo(0, 0);
    setPalette(false);
  }, [pathname]);

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="app">
        <Sidebar meta={meta} to={to} />
        <div className="app-main">
          <header className="top-bar no-print">
            <span className="top-bar-logo sm:hidden">
              <Lockup />
            </span>
            <button type="button" className="search-trigger" aria-label="Search suburbs" aria-haspopup="dialog" onClick={openPalette}>
              <CommandIcon size={20} />
              <span className="search-trigger-text">Suburb, postcode or council</span>
              <kbd className="code search-trigger-key" aria-hidden="true">
                /
              </kbd>
            </button>
            <CurrentChip byId={byId} />
            <Trays byId={byId} />
            <ThemeToggle className="hidden sm:inline-flex" />
          </header>
          {/* Ink bleed for headings of 64px and up (.ink-bleed): a static, faint displacement. */}
          <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
            <filter id="ink-bleed" x="-2%" y="-5%" width="104%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
          <main id="main" tabIndex={-1} className="app-content">
            {children}
          </main>
          <Footer meta={meta}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link to="/case-study" className="link tap">
                Case study
              </Link>
              <MotionToggle />
              <button type="button" className="btn btn-ghost hidden sm:inline-flex" onClick={openHelp}>
                Keyboard shortcuts <kbd className="code">?</kbd>
              </button>
              <ThemeToggle className="sm:hidden" />
            </div>
          </Footer>
        </div>
      </div>
      <BottomTabs to={to} />
      <CommandPalette open={palette} onClose={closePalette} suburbs={suburbs ?? []} loading={!suburbs} onNeedSuburbs={onNeedSuburbs} />
      <Sheet open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
          {SHORTCUTS.map(([keys, what]) => (
            <div key={keys} className="contents">
              <dt>
                <kbd className="code">{keys}</kbd>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </Sheet>
    </>
  );
}
