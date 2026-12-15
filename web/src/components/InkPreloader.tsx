// INK PRELOADER (Addendum 2 §7): while a route's code loads, the parcel mark and the destination's
// name are drawn in one ink line. It stays invisible for the first 300 ms, so a fast load never
// shows it, and it never holds content back: the page replaces it the moment it is ready.
const NAMES: [RegExp, string][] = [
  [/^\/$/, 'Finder'],
  [/^\/insights/, 'Insights'],
  [/^\/map/, 'Map'],
  [/^\/explore/, 'Explore'],
  [/^\/suburb\//, 'Suburb'],
  [/^\/compare/, 'Compare'],
  [/^\/shortlist/, 'Shortlist'],
  [/^\/rent-vs-buy/, 'Rent or buy'],
  [/^\/method/, 'Method'],
  [/^\/case-study/, 'Case study'],
];

export function destination(pathname: string): string {
  return NAMES.find(([re]) => re.test(pathname))?.[1] ?? 'Lotline';
}

export function InkPreloader({ pathname }: { pathname: string }) {
  const name = destination(pathname);
  // The parcel (as the logo mark), then the pen runs on under the name in the same stroke.
  const w = 40 + name.length * 36;
  return (
    <div className="ink-preloader" role="status">
      <svg viewBox={`0 0 ${w + 80} 96`} className="ink-preloader-svg" aria-hidden="true">
        <path d={`M12 30 L66 18 L78 78 L18 84 Z M78 78 L${w + 70} 78`} pathLength={1} className="ink-preloader-line" />
        <text x="96" y="64" className="ink-preloader-name">
          {name}
        </text>
      </svg>
      <span className="sr-only">Loading page: {name}…</span>
    </div>
  );
}
