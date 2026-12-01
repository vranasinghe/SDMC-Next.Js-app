import { describe, expect, it } from 'vitest';
import { draftKey, errorLabel } from '../../src/components/admin/editor/keys.ts';
import { moveInOrder } from '../../src/server/admin/order.ts';
import { imagePreview } from '../../src/server/admin/preview.ts';

describe('moveInOrder', () => {
  const rows = [
    { id: 'a', visible: true },
    { id: 'x', visible: false }, // archived: keeps its slot, never a swap partner
    { id: 'b', visible: true },
    { id: 'c', visible: true },
  ];

  it('swaps with the nearest visible neighbour, skipping archived records', () => {
    expect(moveInOrder(rows, 'b', 'up')).toEqual(['b', 'x', 'a', 'c']);
    expect(moveInOrder(rows, 'a', 'down')).toEqual(['b', 'x', 'a', 'c']);
    expect(moveInOrder(rows, 'b', 'down')).toEqual(['a', 'x', 'c', 'b']);
  });

  it('refuses impossible moves', () => {
    expect(moveInOrder(rows, 'a', 'up')).toBeNull();
    expect(moveInOrder(rows, 'c', 'down')).toBeNull();
    expect(moveInOrder(rows, 'x', 'up')).toBeNull();
    expect(moveInOrder(rows, 'missing', 'up')).toBeNull();
  });

  it('never loses or duplicates an id', () => {
    const out = moveInOrder(rows, 'c', 'up')!;
    expect([...out].sort()).toEqual(['a', 'b', 'c', 'x']);
  });
});

describe('draftKey', () => {
  it('maps publication snapshot keys to editor fields', () => {
    expect(draftKey('image.alt')).toBe('imageAlt');
    expect(draftKey('image')).toBe('imageMediaId');
    expect(draftKey('image.mediaId')).toBe('imageMediaId');
    expect(draftKey('portrait.alt')).toBe('portraitAlt');
    expect(draftKey('featuredImage.alt')).toBe('featuredImageAlt');
    expect(draftKey('_media')).toBe('_form');
  });
  it('leaves ordinary keys alone', () => {
    expect(draftKey('scope.2.title')).toBe('scope.2.title');
    expect(draftKey('seoDescription')).toBe('seoDescription');
    expect(draftKey('imageAlt')).toBe('imageAlt');
  });
});

describe('errorLabel', () => {
  it('uses the editor label and names list items from 1', () => {
    expect(errorLabel('scope.2.title', { scope: 'Scope' })).toBe('Scope, item 3 title');
    expect(errorLabel('introduction.0', { introduction: 'Introduction' })).toBe('Introduction, item 1');
    expect(errorLabel('seoTitle', { seoTitle: 'SEO page title' })).toBe('SEO page title');
  });
  it('falls back to a readable name', () => {
    expect(errorLabel('relatedServiceIds')).toBe('Related service');
    expect(errorLabel('seoDescription')).toBe('Seo description');
  });
});

describe('imagePreview', () => {
  it('prefers the Media Library image', () => {
    const p = imagePreview({ id: 'm1', originalFilename: 'Team Photo.JPG', mimeType: 'image/jpeg' }, { path: 'assets/x.svg', placeholder: true });
    expect(p).toEqual({ src: '/media/m1/team-photo.jpg', caption: 'Team Photo.JPG' });
  });
  it('falls back to the static website image, marked as not removable', () => {
    expect(imagePreview(null, { path: 'assets/images/a.svg', placeholder: true })).toMatchObject({ src: '/assets/images/a.svg', placeholder: true });
    expect(imagePreview(null, { path: '/assets/images/b.jpg', placeholder: false })?.caption).toContain('b.jpg');
    expect(imagePreview(null, null)).toBeNull();
  });
});

describe('article publication dates', () => {
  it('say a missing date is required, and a malformed one how to fix it', async () => {
    const { articleSnapshotSchema } = await import('../../src/server/content/schemas.ts');
    const shape = articleSnapshotSchema.shape;
    expect(shape.publishedDate.safeParse('').error?.issues[0]?.message).toBe('Published date is required');
    expect(shape.reviewedDate.safeParse('').error?.issues[0]?.message).toBe('Reviewed date is required');
    expect(shape.publishedDate.safeParse('03/12/2026').error?.issues[0]?.message).toMatch(/date picker/);
    expect(shape.publishedDate.safeParse('2026-12-03').success).toBe(true);
  });
});
