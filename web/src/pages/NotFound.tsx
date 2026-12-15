// CREATIVE 404 "UNSURVEYED LAND" (Addendum 2 §8): an empty plate with a survey boundary drawn
// halfway and the pen still resting on it. Search and the way back are right there.
import { Link, useNavigate } from 'react-router';
import { SuburbSearch } from '../components/SuburbSearch';
import { useData } from '../hooks/useData';
import { useTitle } from '../hooks/useTitle';
import { EXPLORE_ENABLED } from '../lib/features';

// A parcel boundary, as a survey line: the pen has drawn the first half.
const PARCEL = 'M60 210 L92 74 L230 52 L318 96 L340 214 L246 268 L110 262 Z';

export default function NotFound() {
  useTitle('Page not found');
  const { suburbs } = useData();
  const navigate = useNavigate();
  return (
    <div className="unsurveyed">
      <figure className="unsurveyed-plate" aria-hidden="true">
        <svg viewBox="0 0 400 320">
          <rect x="8" y="8" width="384" height="304" className="unsurveyed-frame" />
          <path d={PARCEL} pathLength={1} className="unsurveyed-ghost" />
          <path d={PARCEL} pathLength={1} className="unsurveyed-line" />
          {[
            [60, 210],
            [92, 74],
            [230, 52],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="4" className="unsurveyed-peg" />
          ))}
          {/* The pen, resting where the line stops. */}
          <g className="unsurveyed-pen" transform="translate(318 96) rotate(35)">
            <path d="M0 0 L-5 -14 L-5 -70 L5 -70 L5 -14 Z" />
            <line x1="0" y1="0" x2="0" y2="-14" />
          </g>
          <text x="24" y="296" className="unsurveyed-mark">
            LOT ? · DP UNSURVEYED
          </text>
        </svg>
      </figure>
      <div className="unsurveyed-copy">
        <p className="sheet-mark">Error 404</p>
        <h1 className="unsurveyed-h">This parcel hasn't been surveyed.</h1>
        <p className="mt-3 text-muted">That address does not match any page. Search for a suburb, or go back to the Finder.</p>
        <div className="mt-5 max-w-md">
          <SuburbSearch label="Search suburbs" suburbs={suburbs} exclude={[]} onPick={(id) => navigate(`/suburb/${id}`)} />
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/" className="btn btn-primary">
            Go to the Finder
          </Link>
          {EXPLORE_ENABLED && (
            <Link to="/explore" className="btn">
              Explore the sketchbook
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
