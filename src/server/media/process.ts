import crypto from 'node:crypto';
import sharp from 'sharp';
import type { Metadata } from 'sharp';

// Every upload is decoded and re-encoded by sharp. The format is detected from the bytes (never
// from the file name or the browser's MIME type), animation and oversized images are refused,
// orientation is applied and ALL metadata (EXIF, GPS location, camera details) is removed.

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_PIXELS = 40_000_000;
export const MAX_EDGE = 2400;
export const MIN_EDGE = 32;

const FORMATS = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
type Format = keyof typeof FORMATS;
export const EXTENSIONS: Record<string, 'jpg' | 'png' | 'webp'> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export type Processed = { ok: true; bytes: Buffer; mimeType: string; width: number; height: number; sha256: string }
  | { ok: false; message: string };

export async function processImage(input: Buffer): Promise<Processed> {
  if (input.length === 0) return { ok: false, message: 'The file is empty.' };
  if (input.length > MAX_UPLOAD_BYTES) return { ok: false, message: 'The file is larger than 10 MB. Export a smaller version and try again.' };
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    return { ok: false, message: 'This file is not a readable image. Use a JPEG, PNG or WebP file.' };
  }
  const format = meta.format as string | undefined;
  if (!format || !(format in FORMATS)) return { ok: false, message: 'Only JPEG, PNG and WebP images can be uploaded.' };
  if ((meta.pages ?? 1) > 1) return { ok: false, message: 'Animated images cannot be uploaded.' };
  if (!meta.width || !meta.height || meta.width * meta.height > MAX_PIXELS) return { ok: false, message: 'The image is too large (more than 40 megapixels).' };
  if (Math.min(meta.width, meta.height) < MIN_EDGE) return { ok: false, message: `The image is too small (under ${MIN_EDGE} pixels).` };

  try {
    let pipeline = sharp(input, { limitInputPixels: MAX_PIXELS }).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });
    const f = format as Format;
    pipeline = f === 'jpeg' ? pipeline.jpeg({ quality: 82, mozjpeg: true }) : f === 'png' ? pipeline.png({ compressionLevel: 9 }) : pipeline.webp({ quality: 82 });
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    return { ok: true, bytes: data, mimeType: FORMATS[f], width: info.width, height: info.height, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  } catch {
    return { ok: false, message: 'The image could not be processed. Try exporting it again.' };
  }
}
