import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { processImage } from '../../src/server/media/process.ts';
import { assertKey, driverFromEnv, fsDriver, s3Driver } from '../../src/server/storage/driver.ts';
import { mediaPath } from '../../src/server/storage/media-url.ts';

const image = (format: 'jpeg' | 'png' | 'webp' | 'gif', w = 400, h = 300) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 20, g: 50, b: 110 } } }).toFormat(format).toBuffer();

describe('processImage', () => {
  it('re-encodes, keeps the format detected from the bytes and removes all metadata', async () => {
    const withGps = await sharp(await image('jpeg'))
      .withExif({ IFD0: { Make: 'TestCam', Artist: 'Private Person' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '6/1 54/1 0/1' } })
      .jpeg().toBuffer();
    expect((await sharp(withGps).metadata()).exif).toBeDefined();
    const r = await processImage(withGps);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.mimeType).toBe('image/jpeg');
    expect([r.width, r.height]).toEqual([400, 300]);
    expect(r.sha256).toMatch(/^[a-f0-9]{64}$/);
    const meta = await sharp(r.bytes).metadata();
    expect(meta.exif).toBeUndefined();
    expect(r.bytes.includes(Buffer.from('Private Person'))).toBe(false);
  });

  it('accepts PNG and WebP and shrinks very large images', async () => {
    expect(await processImage(await image('png'))).toMatchObject({ ok: true, mimeType: 'image/png' });
    expect(await processImage(await image('webp', 3000, 1500))).toMatchObject({ ok: true, mimeType: 'image/webp', width: 2400, height: 1200 });
  });

  it('refuses other formats, non-images, empty, tiny and oversized files', async () => {
    expect(await processImage(await image('gif'))).toMatchObject({ ok: false, message: expect.stringMatching(/JPEG, PNG and WebP/) });
    expect(await processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toMatchObject({ ok: false });
    expect(await processImage(Buffer.from('%PDF-1.7 not an image'))).toMatchObject({ ok: false, message: expect.stringMatching(/not a readable image/) });
    expect(await processImage(Buffer.alloc(0))).toMatchObject({ ok: false, message: 'The file is empty.' });
    expect(await processImage(await image('png', 20, 20))).toMatchObject({ ok: false, message: expect.stringMatching(/too small/) });
    expect(await processImage(Buffer.alloc(10 * 1024 * 1024 + 1))).toMatchObject({ ok: false, message: expect.stringMatching(/10 MB/) });
  });
});

describe('storage', () => {
  const key = `media/${'a'.repeat(32)}.jpg`;

  it('accepts only server-generated keys', () => {
    expect(() => assertKey(key)).not.toThrow();
    for (const bad of ['../etc/passwd', 'media/../../x.jpg', 'media/abc.jpg', `media/${'a'.repeat(32)}.svg`, `other/${'a'.repeat(32)}.jpg`]) expect(() => assertKey(bad)).toThrow();
  });

  it('filesystem driver stores, reads, refuses to overwrite and deletes', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sdmc-media-'));
    const d = fsDriver(root);
    await d.put(key, Buffer.from('one'), 'image/jpeg');
    expect((await d.get(key))?.toString()).toBe('one');
    await expect(d.put(key, Buffer.from('two'), 'image/jpeg')).rejects.toThrow();
    await d.delete(key);
    expect(await d.get(key)).toBeNull();
    await fs.rm(root, { recursive: true, force: true });
  });

  it('S3 driver sends the expected commands and maps a missing object to null', async () => {
    const sent: unknown[] = [];
    const client = {
      send: async (cmd: unknown) => {
        sent.push(cmd);
        if (cmd instanceof GetObjectCommand) {
          if (cmd.input.Key === key) return { Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) } };
          throw Object.assign(new Error('missing'), { name: 'NoSuchKey' });
        }
        return {};
      },
    };
    const d = s3Driver({ bucket: 'b', region: 'r' }, client as never);
    await d.put(key, Buffer.from('x'), 'image/jpeg');
    const put = sent[0] as PutObjectCommand;
    expect(put).toBeInstanceOf(PutObjectCommand);
    expect(put.input).toMatchObject({ Bucket: 'b', Key: key, ContentType: 'image/jpeg', IfNoneMatch: '*' });
    expect([...(await d.get(key))!]).toEqual([1, 2, 3]);
    expect(await d.get(`media/${'b'.repeat(32)}.png`)).toBeNull();
  });

  it('chooses the driver from the environment and never falls back in production', () => {
    expect(driverFromEnv({}).kind).toBe('fs');
    expect(driverFromEnv({ MEDIA_STORAGE: 's3', MEDIA_S3_BUCKET: 'b' }).kind).toBe('s3');
    expect(() => driverFromEnv({ MEDIA_STORAGE: 's3' })).toThrow(/MEDIA_S3_BUCKET/);
    expect(() => driverFromEnv({ SDMC_ENV: 'production' })).toThrow(/MEDIA_STORAGE/);
    expect(driverFromEnv({ SDMC_ENV: 'production', MEDIA_STORAGE: 'fs' }).kind).toBe('fs');
  });
});

describe('mediaPath', () => {
  it('builds a readable address from the id and file name', () => {
    expect(mediaPath({ id: 'abc123', originalFilename: 'Team Photo 2026.JPG', mimeType: 'image/jpeg' })).toBe('media/abc123/team-photo-2026.jpg');
    expect(mediaPath({ id: 'abc123', originalFilename: '###.png', mimeType: 'image/png' })).toBe('media/abc123/image.png');
  });
});
