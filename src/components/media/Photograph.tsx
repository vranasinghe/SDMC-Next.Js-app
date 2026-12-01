import type { PhotoRef } from '@/config';

/** Photographs are not shipped with this app. Callers keep the photo data; nothing is requested. */
export function Photograph({ photo: _photo }: { photo: PhotoRef }) {
  return null;
}
