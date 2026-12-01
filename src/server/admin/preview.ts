import { mediaPath } from '../storage/media-url.ts';

// What the editor's image field shows: the selected Media Library image, otherwise the static
// image the website currently uses (a migrated asset or a neutral placeholder).

export interface ImagePreview {
  src: string;
  caption: string;
  placeholder?: boolean;
}

export function imagePreview(
  media: { id: string; originalFilename: string; mimeType: string } | null,
  fallback?: { path: string | null; placeholder: boolean } | null,
): ImagePreview | null {
  if (media) return { src: `/${mediaPath(media)}`, caption: media.originalFilename };
  if (fallback?.path) {
    const src = fallback.path.startsWith('/') ? fallback.path : `/${fallback.path}`;
    return fallback.placeholder
      ? { src, caption: 'Neutral placeholder image. Choose an approved photograph from the Media Library to replace it.', placeholder: true }
      : { src, caption: `Current website image (${src.split('/').pop()})`, placeholder: true };
  }
  return null;
}
