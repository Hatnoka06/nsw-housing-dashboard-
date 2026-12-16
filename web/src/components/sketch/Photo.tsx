// A real photograph "printed into the sketchbook" (Addendum 1 §B): 1px ink frame, harbour × paper
// duotone at rest, a mono caption that always carries the credit. Only the current suburb's hero
// may bloom to full colour (Addendum 3). Without a licensed photo the suburb's sketch plate shows.
import type { ReactNode } from 'react';
import { slugOf } from '../../lib/photoSlug';
import { creditLine, photoFor, useCredits } from '../../lib/photos';
import type { DrawingName } from '../../lib/illustrations';
import { Plate } from './Plate';

type Props = {
  suburb: string;
  postcode: string;
  crop?: '3x2';
  /** CSS sizes for srcset selection. */
  sizes?: string;
  /** The suburb hero: eager, high fetch priority, allowed to bloom. */
  hero?: boolean;
  className?: string;
  /** Leave the place name out of the caption where it already stands beside the photo. */
  creditOnly?: boolean;
  /** Drawing for a suburb with neither a photo nor a plate. */
  fallback?: DrawingName;
  /** Layers drawn over the picture, inside its frame. */
  children?: ReactNode;
};

export function Photo({ suburb, postcode, crop = '3x2', sizes = '(min-width: 1200px) 40vw, 100vw', hero = false, className = '', creditOnly = false, fallback, children }: Props) {
  const credits = useCredits();
  const credit = photoFor(credits, suburb, postcode);
  const name = suburb.toUpperCase();
  if (credits && !credit) {
    return (
      <figure className={`photo photo-plate ${className}`}>
        <Plate suburb={suburb} postcode={postcode} fallback={fallback} />
      </figure>
    );
  }
  const slug = slugOf(suburb, postcode);
  const widths = credit?.sizes[crop] ?? [];
  const base = `${import.meta.env.BASE_URL}photos/${slug}/${crop}`;
  const set = (fmt: string) => widths.map((w) => `${base}-${w}.${fmt} ${w}w`).join(', ');
  const [rw, rh] = [3, 2];
  const largest = widths.at(-1) ?? 800;
  return (
    <figure className={`photo ${hero ? 'photo-hero' : ''} ${className}`}>
      <div className="photo-media" style={{ aspectRatio: `${rw} / ${rh}`, backgroundImage: credit ? `url(${credit.lqip})` : undefined }}>
        {credit && widths.length > 0 && (
          <picture>
            <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
            {/* One WebP 800w for browsers without AVIF. */}
            <img
              src={`${base}-800.webp`}
              width={largest}
              height={Math.round((largest * rh) / rw)}
              alt={`${suburb[0]}${suburb.slice(1).toLowerCase()}: ${credit.title.replace(/\.[a-z]+$/i, '')}`}
              loading={hero ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={hero ? 'high' : 'auto'}
            />
          </picture>
        )}
        {children}
      </div>
      <figcaption className="photo-caption code">
        {!creditOnly && name}
        {credit && (
          <>
            {!creditOnly && ' · '}
            <a href={credit.source} target="_blank" rel="noopener noreferrer">
              {creditLine(credit)}
            </a>
          </>
        )}
      </figcaption>
    </figure>
  );
}
