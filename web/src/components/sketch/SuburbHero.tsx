// SUBURB signature "SUNSET SCROLL + INK REVEAL" (Addendum 1 §E.2). The hero photo (or the plate
// when there is no licensed photo) starts in daylight colour, since this is the current suburb.
// Scrolling it away moves it through golden hour into the night-plan duotone while the plate's
// linework draws over it in ink. Scroll-driven CSS only (animation-timeline: view()); where that
// is unsupported, or motion is reduced, the hero simply stays still.
import { useCredits, photoFor } from '../../lib/photos';
import { Photo } from './Photo';
import { Plate } from './Plate';

export function SuburbHero({ suburb, postcode }: { suburb: string; postcode: string }) {
  const credits = useCredits();
  const photo = photoFor(credits, suburb, postcode);
  if (!credits) return <div className="suburb-hero suburb-hero-wait" aria-hidden="true" />;
  return (
    <div className={`suburb-hero ${photo ? 'suburb-hero-photo' : 'suburb-hero-plate'}`} data-current>
      {photo ? (
        <>
          <Photo suburb={suburb} postcode={postcode} hero creditOnly className="photo-bloom" sizes="(min-width: 1200px) 70vw, 100vw" />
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
