import { slugify } from '../../lib/content/slug.ts';

// Public address of an uploaded image: /media/<id>/<readable-name>.<ext>. The name is cosmetic;
// the route resolves by id and decides per request whether the image may be shown
// (src/app/media/[id]/[name]/route.ts). Returned WITHOUT a leading slash, like the static asset
// paths the public components prefix with "/".

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function mediaPath(asset: { id: string; originalFilename: string; mimeType: string }): string {
  const base = slugify(asset.originalFilename.replace(/\.[^.]+$/, '')) || 'image';
  return `media/${asset.id}/${base}.${EXT[asset.mimeType] ?? 'img'}`;
}
