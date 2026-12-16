// SUBURB signature "SUNSET SCROLL + INK REVEAL" (Addendum 1 §E.2). The hero photo (or the plate
// when there is no licensed photo) starts in daylight colour, since this is the current suburb.
// Scrolling it away moves it through golden hour into the night-plan duotone while the plate's
// linework is revealed over it in ink. The two later lights are printed once from the same photo, and
// scrolling only fades them in, so no filter is recomputed while the page moves. With
// motion reduced, the hero simply stays still.
import { useRef } from 'react';
import { useMotionOK } from '../../lib/motion';
import { useScrollScene } from '../../lib/scrollKit';
import { useCredits, photoFor } from '../../lib/photos';
import { Photo } from './Photo';
import { Plate } from './Plate';

/** Paper and harbour, the two inks of the night plan. */
const PAPER = [196, 208, 202] as const;
const HARBOUR = [12, 38, 42] as const;

/** Prints the photo in another light: a warm golden hour, or the two-ink night plan. */
function printLight(c: HTMLCanvasElement, img: HTMLImageElement, night: boolean): void {
  // Soft light needs no more detail than this, and it keeps the printing to a few milliseconds.
  const w = Math.min(640, img.naturalWidth);
  const h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h);
  const d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) / 255;
    if (night) {
      for (let k = 0; k < 3; k++) d[i + k] = HARBOUR[k as 0]! + (PAPER[k as 0]! - HARBOUR[k as 0]!) * l;
    } else {
      d[i] = d[i]! * 0.6 + 255 * l * 0.48;
      d[i + 1] = d[i + 1]! * 0.6 + 225 * l * 0.36;
      d[i + 2] = d[i + 2]! * 0.5 + 170 * l * 0.28;
    }
  }
  ctx.putImageData(px, 0, 0);
}

export function SuburbHero({ suburb, postcode }: { suburb: string; postcode: string }) {
  const credits = useCredits();
  const photo = photoFor(credits, suburb, postcode);
  const motion = useMotionOK();
  const hero = useRef<HTMLDivElement>(null);
  useScrollScene(
    ({ gsap, ScrollTrigger }) => {
      const el = hero.current;
      const img = el?.querySelector<HTMLImageElement>('.photo-media img');
      if (!el || !img || !motion) return;
      const all = (sel: string) => [...el.querySelectorAll<HTMLElement>(sel)];
      const lights = [...el.querySelectorAll<HTMLCanvasElement>('.hero-light')];
      const ink = all('.hero-ink');
      const fill = () => lights.forEach((l) => printLight(l, img, l.classList.contains('is-night')));
      if (img.complete) fill();
      else img.addEventListener('load', fill, { once: true });
      const build = (scrub: number, reveal: boolean) => {
        const tl = gsap
          .timeline({ defaults: { ease: 'none' }, paused: true })
          .fromTo(all('.is-golden'), { opacity: 0 }, { opacity: 1, duration: 0.45 }, 0)
          .fromTo(all('.is-night'), { opacity: 0 }, { opacity: 1, duration: 0.55 }, 0.3)
          .fromTo(ink, { opacity: 0 }, { opacity: 0.85, duration: reveal ? 0.2 : 0.6 }, 0.1);
        if (reveal) tl.fromTo(ink, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7 }, 0.1);
        tl.set({}, {}, 1);
        ScrollTrigger.create({
          trigger: el,
          start: 'top top+=56',
          end: 'bottom top+=56',
          scrub,
          animation: tl,
          onToggle: (self) => gsap.set([...lights, ...ink], { willChange: self.isActive ? 'opacity' : 'auto' }),
        });
      };
      const mm = gsap.matchMedia();
      mm.add('(max-width: 639px)', () => build(0.5, false));
      mm.add('(min-width: 640px)', () => build(0.8, true));
    },
    [motion, !!photo, suburb, postcode],
  );
  if (!credits) return <div className="suburb-hero suburb-hero-wait" aria-hidden="true" />;
  return (
    <div ref={hero} className={`suburb-hero ${photo ? 'suburb-hero-photo' : 'suburb-hero-plate'}`} data-current>
      {photo ? (
        <>
          <Photo suburb={suburb} postcode={postcode} hero creditOnly className="photo-bloom" sizes="(min-width: 1200px) 70vw, 100vw">
            <canvas className="hero-light is-golden" aria-hidden="true" />
            <canvas className="hero-light is-night" aria-hidden="true" />
          </Photo>
          <div className="hero-ink" aria-hidden="true">
            <Plate suburb={suburb} postcode={postcode} draw={false} />
          </div>
        </>
      ) : (
        <figure className="photo photo-plate">
          <Plate suburb={suburb} postcode={postcode} />
          <figcaption className="photo-caption code">{suburb.toUpperCase()} · drawn plan, no reusable photograph found</figcaption>
        </figure>
      )}
    </div>
  );
}
