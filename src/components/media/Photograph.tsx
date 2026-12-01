import type { PhotoRef } from '@/config';
import photography from '../../../site/src/config/photography.json';

/** An image the Owner uploaded in the admin Media Library (served from /media/<id>/<name>). */
export const isUploadedPhoto = (photo: PhotoRef | null | undefined): photo is PhotoRef => !!photo && photo.src.startsWith('media/');

/**
 * Renders CMS-selected media or explicitly configured static photographs. Build-time WebP sources
 * keep responsive delivery server-rendered; focal styles use the existing CSP hash mechanism.
 */
export function Photograph({ photo, priority = false }: { photo: PhotoRef; priority?: boolean }) {
  const approved = Object.values(photography.assets).find(p => p.id === photo.id);
  const allowed = new Set(approved ? [approved.src, ...approved.sources.map(s => s.path), ...(approved.mobile ? [approved.mobile.path] : [])] : []);
  if (!photo.src.startsWith('media/') && (!allowed.has(photo.src) || photo.sources.some(s => !allowed.has(s.path)) || (photo.mobile && !allowed.has(photo.mobile.path)))) return null;
  return (
    <picture className="sdmc-photo">
      {photo.mobile && <source media="(max-width: 767px)" srcSet={`/${photo.mobile.path}`} width={photo.mobile.width} height={photo.mobile.height} />}
      <img
        src={`/${photo.src}`}
        srcSet={photo.sources.map((s) => `/${s.path} ${s.width}w`).join(', ')}
        sizes={photo.sizes}
        alt={photo.decorative ? "" : photo.alt}
        width={photo.width}
        height={photo.height}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        style={{ objectPosition: photo.focal }}
      />
    </picture>
  );
}
