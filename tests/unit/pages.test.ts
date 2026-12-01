import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateConfigObjects } from '../../src/config/load.ts';
import { allPages } from '../../src/config/pages.ts';
import { buildContent } from '../../src/config/repositories.ts';
import { production, rawConfig, staging } from '../helpers/config.ts';

// Page metadata comes from sdmc/src/pages front-matter. Titles and descriptions are compared
// with what the static site actually rendered (M0 inventory, docs/nextjs/evidence/m0).
const config = validateConfigObjects(rawConfig()).config;
const inventory = (env: string) => JSON.parse(fs.readFileSync(path.resolve('tests', 'fixtures', 'm0', `inventory-${env}.json`), 'utf8')) as {
  pages: Array<{ path: string; title: string; description: string; robots: string; h1: string[] }>;
};

describe('page metadata from front-matter', () => {
  it('staging: the same 21 pages, titles and descriptions as the static build', () => {
    const pages = allPages(buildContent(config, staging));
    const original = inventory('staging').pages;
    expect(pages.map((p) => p.key).sort()).toEqual(original.map((p) => p.path).sort());
    for (const o of original) {
      const p = pages.find((x) => x.key === o.path);
      expect(p?.title, o.path).toBe(o.title);
      expect(p?.description, o.path).toBe(o.description);
    }
  });

  it('production: 19 pages (legal drafts excluded), same titles', () => {
    const pages = allPages(buildContent(config, production));
    expect(pages.map((p) => p.key).sort()).toEqual(inventory('production').pages.map((p) => p.path).sort());
    expect(pages.some((p) => p.draftOnly)).toBe(false);
  });

  it('inner-page headings match the rendered H1s', () => {
    const pages = allPages(buildContent(config, staging));
    for (const o of inventory('staging').pages) {
      const p = pages.find((x) => x.key === o.path);
      if (p && p.breadcrumb.length) expect(p.heading, o.path).toBe(o.h1[0]);
    }
  });

  it('nav, page class, breadcrumb routes and banners', () => {
    const pages = allPages(buildContent(config, staging));
    const by = (k: string) => pages.find((p) => p.key === k);
    expect(by('index.html')).toMatchObject({ nav: 'home', pageClass: 'sdmc-home', breadcrumb: [] });
    expect(by('about.html')).toMatchObject({ nav: 'about', pageClass: 'sdmc-about-page', breadcrumb: [{ label: 'Home', href: '/' }, { label: 'About Us', href: null }] });
    expect(by('services/auditing.html')).toMatchObject({
      nav: 'services', pageClass: 'sdmc-service-page', heading: 'Auditing',
      breadcrumb: [{ label: 'Home', href: '/' }, { label: 'Our Services', href: '/services' }, { label: 'Accounting & Auditing', href: '/services#accounting' }, { label: 'Auditing', href: null }],
    });
    expect(by('about.html')?.bannerPhoto?.id).toBe('banner-about');
    expect(by('industries.html')?.bannerPhoto).toBeNull();
    expect(by('contact.html')?.description).not.toContain('{{');
    expect(by('404.html')?.sitemap).toBe(false);
    expect(by('terms.html')).toMatchObject({ draftOnly: true, sitemap: false });
  });
});
