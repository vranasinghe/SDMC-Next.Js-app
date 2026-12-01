import { describe, expect, it } from 'vitest';
import { validateConfigObjects, readFixtureArticles } from '../../src/config/load.ts';
import { getPage, resolveArticlePage } from '../../src/config/pages.ts';
import { buildContent } from '../../src/config/repositories.ts';
import { absoluteUrl, pageMetadata, robotsFor } from '../../src/lib/seo/pageMetadata.ts';
import { production, rawConfig, stagingWithFixtures } from '../helpers/config.ts';

describe('robots rule (build.mjs pageContext)', () => {
  it('staging: always noindex,nofollow', () => {
    expect(robotsFor({ robots: 'noindex,follow', draftOnly: false }, false)).toBe('noindex,nofollow');
    expect(robotsFor({ robots: null, draftOnly: false }, false)).toBe('noindex,nofollow');
  });
  it('production: the page front-matter robots, else index,follow; drafts are never indexable', () => {
    expect(robotsFor({ robots: 'noindex,follow', draftOnly: false }, true)).toBe('noindex,follow');
    expect(robotsFor({ robots: null, draftOnly: false }, true)).toBe('index,follow');
    expect(robotsFor({ robots: null, draftOnly: true }, true)).toBe('noindex,nofollow');
  });
});

describe('pageMetadata (adapted canonicals)', () => {
  const config = validateConfigObjects(rawConfig()).config;
  const c = buildContent(config, production);
  it('home canonical is the bare domain with a slash; inner pages are extensionless', () => {
    expect(pageMetadata(getPage(c, 'index.html')!, c).alternates?.canonical).toBe('https://sdmc.lk/');
    expect(pageMetadata(getPage(c, 'about.html')!, c).alternates?.canonical).toBe('https://sdmc.lk/about');
    expect(pageMetadata(getPage(c, 'services/tax-advisory.html')!, c).alternates?.canonical).toBe('https://sdmc.lk/services/tax-advisory');
  });
  it('404: no canonical and no og:url (F-04), robots noindex,follow in production', () => {
    const m = pageMetadata(getPage(c, '404.html')!, c);
    expect(m.alternates).toBeUndefined();
    expect(m.openGraph).not.toHaveProperty('url');
    expect(m.robots).toBe('noindex,follow');
  });
  it('absoluteUrl', () => {
    expect(absoluteUrl('https://sdmc.lk', '/')).toBe('https://sdmc.lk/');
    expect(absoluteUrl('https://sdmc.lk', '/services#tax')).toBe('https://sdmc.lk/services#tax');
  });
});

describe('article pages (fixtures)', () => {
  it('use _article.html front-matter, the article title and a Knowledge Centre breadcrumb; fixtures are noindex and off the sitemap', () => {
    const config = validateConfigObjects(rawConfig()).config;
    const content = buildContent(config, stagingWithFixtures, readFixtureArticles(undefined, config.articles.categories));
    const article = content.articles[0]!;
    const meta = resolveArticlePage(content, article);
    expect(meta).toMatchObject({
      route: `/articles/${article.slug}`, nav: 'knowledge', pageClass: 'sdmc-article-page', heading: article.title, description: article.excerpt,
      robots: 'noindex,nofollow', sitemap: false,
      breadcrumb: [{ label: 'Home', href: '/' }, { label: 'Knowledge Centre', href: '/knowledge-centre' }, { label: article.title, href: null }],
    });
    expect(meta.title).toBe(`${article.title} | S&D Management Consultants`);
  });
});
