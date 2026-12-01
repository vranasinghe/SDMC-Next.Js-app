import { describe, expect, it } from 'vitest';
import { knownLegacyPages, legacyPagePath, toRoute } from '../../src/lib/routing/legacy.ts';

describe('legacy .html → Next.js route', () => {
  it.each([
    ['index.html', '/'],
    ['about.html', '/about'],
    ['services.html', '/services'],
    ['services.html#tax', '/services#tax'],
    ['services/tax-advisory.html', '/services/tax-advisory'],
    ['../services.html#erp', '/services#erp'],
    ['/contact.html', '/contact'],
    ['articles/some-article.html', '/articles/some-article'],
    ['index.html#consultation-form', '/#consultation-form'],
  ])('%s → %s', (from, to) => {
    expect(toRoute(from)).toBe(to);
  });

  it('leaves external links and fragments unchanged', () => {
    for (const href of ['tel:+94112591359', 'mailto:a@b.lk', 'https://sdmc.lk/', '#main']) expect(toRoute(href)).toBe(href);
  });

  it('rejects hrefs that are not legacy pages', () => {
    expect(() => toRoute('about')).toThrow(/Not a legacy page href/);
  });

  it('knows every generated page path', () => {
    const known = knownLegacyPages(['tax-advisory'], ['a1']);
    for (const p of ['index.html', '404.html', 'terms.html', 'services/tax-advisory.html', 'articles/a1.html']) expect(known.has(p)).toBe(true);
    expect(known.has('services/unknown.html')).toBe(false);
    expect(legacyPagePath('services.html#tax')).toBe('services.html');
  });
});
