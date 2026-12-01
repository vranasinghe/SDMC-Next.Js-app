import type { PhotoRef } from '@/config';

/** An image the Owner uploaded in the admin Media Library (served from /media/<id>/<name>). */
export const isUploadedPhoto = (photo: PhotoRef | null | undefined): photo is PhotoRef => !!photo && photo.src.startsWith('media/');

/**
 * Renders images uploaded through the admin Media Library. The template's built-in photographs are
 * not shipped with this app, so for those nothing is rendered and nothing is requested.
 * Plain <picture>/<img> (not next/image); the focal point stays an inline style (allowed by the CSP).
 */
export function Photograph({ photo }: { photo: PhotoRef }) {
  if (!isUploadedPhoto(photo)) return null;
  return (
    // HTML allows no ARIA on <picture> (pre-existing finding R-24); kept as in the original markup.
    // eslint-disable-next-line jsx-a11y/aria-unsupported-elements
    <picture className="sdmc-photo" aria-hidden={photo.decorative ? 'true' : undefined}>
      <img
        src={`/${photo.src}`}
        srcSet={photo.sources.map((s) => `/${s.path} ${s.width}w`).join(', ')}
        sizes={photo.sizes}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        decoding="async"
        style={{ objectPosition: photo.focal }}
      />
    </picture>
  );
}
