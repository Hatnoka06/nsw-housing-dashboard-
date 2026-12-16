// PAPER-CUT SYDNEY (Addendum 2 §1): a pop-up book of flat cut-paper planes (the Blue Mountains
// ridge, the CBD skyline, terrace rows, sandstone cliffs, harbour water) with ink edges. On scroll
// the planes separate in depth (translate and scale only) and reveal the title. Composed twice, for
// portrait and landscape, so it never just crops. Reduced motion or "Motion off": the final frame.
import { useRef, type ReactNode } from 'react';
import { useScrollScene } from '../lib/scrollKit';
import { useMotionOK } from '../lib/motion';

type Plane = { key: string; depth: number; className: string; d: string };

// Deterministic "cut" outlines, so the art is the same on every load.
function skyline(w: number, base: number, seed: number, min: number, max: number, step: [number, number]): string {
  let x = 0;
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let d = `M0 ${base}`;
  while (x < w) {
    const bw = step[0] + rnd() * (step[1] - step[0]);
    const h = min + rnd() * (max - min);
    d += ` L${x.toFixed(1)} ${(base - h).toFixed(1)} L${Math.min(w, x + bw).toFixed(1)} ${(base - h).toFixed(1)}`;
    x += bw;
  }
  return `${d} L${w} ${base} L${w} ${base + 400} L0 ${base + 400} Z`;
}

function ridge(w: number, base: number, amp: number, seed: number): string {
  let d = `M0 ${base}`;
  for (let x = 0; x <= w; x += w / 24) {
    const y = base - amp * (0.55 + 0.45 * Math.sin(x / (w / 5) + seed)) - amp * 0.25 * Math.sin(x / (w / 17) + seed * 2);
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} L${w} ${base + 400} L0 ${base + 400} Z`;
}

function terraces(w: number, base: number, unit: number): string {
  let d = `M0 ${base}`;
  for (let x = 0; x < w; x += unit) {
    // A row house: wall, pitched roof, chimney.
    d += ` L${x} ${base - unit * 0.9} L${x + unit * 0.5} ${base - unit * 1.35} L${x + unit * 0.62} ${base - unit * 1.27} L${x + unit * 0.62} ${base - unit * 1.5} L${x + unit * 0.74} ${base - unit * 1.5} L${x + unit * 0.74} ${base - unit * 1.18} L${x + unit} ${base - unit * 0.9}`;
  }
  return `${d} L${w} ${base} L${w} ${base + 400} L0 ${base + 400} Z`;
}

function cliffs(w: number, base: number): string {
  return `M0 ${base - 30} L${w * 0.18} ${base - 46} L${w * 0.24} ${base - 10} L${w * 0.42} ${base - 22} L${w * 0.47} ${base + 14} L${w * 0.66} ${base - 8} L${w * 0.72} ${base + 22} L${w} ${base + 4} L${w} ${base + 400} L0 ${base + 400} Z`;
}

function water(w: number, base: number): string {
  let d = `M0 ${base}`;
  for (let x = 0; x <= w; x += w / 40) d += ` L${x.toFixed(1)} ${(base + 3 * Math.sin(x / 14)).toFixed(1)}`;
  return `${d} L${w} ${base + 400} L0 ${base + 400} Z`;
}

function planes(w: number, h: number, portrait: boolean): Plane[] {
  const k = portrait ? 0.62 : 1;
  return [
    { key: 'ridge', depth: 0.15, className: 'pc-ridge', d: ridge(w, h * 0.62, 46 * k, 1.3) },
    { key: 'cbd', depth: 0.35, className: 'pc-cbd', d: skyline(w, h * 0.7, 7, 24 * k, (portrait ? 120 : 130) * k, portrait ? [14, 30] : [20, 44]) },
    { key: 'terraces', depth: 0.55, className: 'pc-terraces', d: terraces(w, h * 0.79, portrait ? 34 : 52) },
    { key: 'cliffs', depth: 0.75, className: 'pc-cliffs', d: cliffs(w, h * 0.86) },
    { key: 'water', depth: 1, className: 'pc-water', d: water(w, h * 0.92) },
  ];
}

// Each plane is its own <svg>, so the browser moves finished pictures instead of redrawing the paths.
function Scene({ w, h, portrait }: { w: number; h: number; portrait: boolean }) {
  return (
    <div className={`pc-scene ${portrait ? 'pc-portrait' : 'pc-landscape'}`} aria-hidden="true">
      {planes(w, h, portrait).map((p) => (
        <svg key={p.key} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax slice" className={`pc-plane ${p.className}`} data-depth={p.depth} style={{ ['--depth' as string]: p.depth }}>
          <path d={p.d} />
        </svg>
      ))}
    </div>
  );
}

export function PaperCutSydney({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotionOK();
  useScrollScene(
    ({ gsap, ScrollTrigger }) => {
      const el = ref.current;
      if (!el || !motion) return;
      // The book opens over half the hero's height: nearer planes drop and grow more.
      const open = (scene: string, travel: number, grow: number, scrub: number) => {
        const cut = [...el.querySelectorAll<SVGElement>(`${scene} .pc-plane`)];
        const depth = (i: number) => Number(cut[i]!.dataset.depth);
        const tl = gsap
          .timeline({ defaults: { ease: 'none', duration: 1 }, paused: true })
          .fromTo(cut, { yPercent: 0, scale: 1 }, { yPercent: (i: number) => depth(i) * travel, scale: (i: number) => 1 + depth(i) * grow }, 0)
          .fromTo(el.querySelector('.pc-title'), { y: 0 }, { y: -24 }, 0);
        ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: () => `+=${el.offsetHeight * 0.5}`,
          scrub,
          animation: tl,
          onToggle: (self) => gsap.set(cut, { willChange: self.isActive ? 'transform' : 'auto' }),
        });
      };
      const mm = gsap.matchMedia();
      mm.add({ tall: '(orientation: portrait) and (max-width: 63.99rem)', all: 'all' }, (c) => {
        if (c.conditions?.tall) open('.pc-portrait', 12, 0.04, 0.5);
        else open('.pc-landscape', 18, 0.06, 0.8);
      });
    },
    [motion],
  );
  return (
    <div ref={ref} className={`paper-cut ${motion ? '' : 'is-open'}`}>
      <div className="pc-stage">
        <Scene w={1200} h={640} portrait={false} />
        <Scene w={420} h={640} portrait />
      </div>
      <div className="pc-title">{children}</div>
    </div>
  );
}
