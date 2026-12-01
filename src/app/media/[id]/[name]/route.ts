import { getAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { isPublicMedia } from '@/server/content/media';
import { storage } from '@/server/storage/driver';

// Uploaded images: /media/<id>/<readable-name>. Visitors get only images that live content uses;
// the signed-in Owner can see every image (previews, the Media Library). Anything else is a 404,
// so unpublished images cannot be discovered by guessing ids.

export const dynamic = 'force-dynamic';

const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' } });

export async function GET(request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{8,40}$/.test(id)) return notFound();
  const asset = await db().mediaAsset.findUnique({ where: { id }, select: { storageKey: true, mimeType: true, sha256: true, originalFilename: true } });
  if (!asset) return notFound();

  const visible = await isPublicMedia(db(), id);
  if (!visible && !(await getAdmin())) return notFound();

  const etag = `"${asset.sha256}"`;
  const headers = new Headers({
    'Content-Type': asset.mimeType,
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline',
    'Cross-Origin-Resource-Policy': 'same-origin',
    // Public images may be cached briefly (an unpublish takes effect within the hour); private ones never.
    'Cache-Control': visible ? 'public, max-age=3600' : 'private, no-store',
    ETag: etag,
  });
  if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });

  const bytes = await storage().get(asset.storageKey);
  if (!bytes) return notFound();
  return new Response(new Uint8Array(bytes), { status: 200, headers });
}
