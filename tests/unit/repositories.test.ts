import { describe, expect, it } from 'vitest';
import { readFixtureArticles, validateConfigObjects } from '../../src/config/load.ts';
import {
  buildContent, getAllServices, getArticleBySlug, getFAQs, getIndustries, getLegalPublication, getNavigation,
  getPublishedArticles, getRelatedServices, getServiceBySlug, getServiceCategories, getServicesByCategory, getSlotPhoto, interpolate,
} from '../../src/config/repositories.ts';
import type { SdmcConfig } from '../../src/config/schemas/index.ts';
import { production, rawConfig, staging, stagingWithFixtures } from '../helpers/config.ts';

const config = validateConfigObjects(rawConfig()).config;
const content = buildContent(config, staging);

const EXPECTED_SLUGS = [
  'tax-advisory', 'auditing', 'bookkeeping-accounting', 'company-secretarial', 'payroll-epf-etf', 'business-consulting',
  'investment-analysis', 'financial-restructuring', 'erp-consulting', 'project-management', 'employee-training',
];

describe('content repositories', () => {
  it('6 categories in display order with their services', () => {
    const cats = getServiceCategories(content);
    expect(cats.map((c) => c.id)).toEqual(['tax', 'accounting', 'corporate', 'consulting', 'erp', 'training']);
    expect(cats.map((c) => c.href)).toEqual(cats.map((c) => `/services#${c.id}`));
    expect(cats.flatMap((c) => c.serviceSlugs)).toEqual(EXPECTED_SLUGS);
    expect(getServicesByCategory(content, 'consulting').map((s) => s.slug)).toEqual(['business-consulting', 'investment-analysis', 'financial-restructuring']);
  });

  it('11 services in services.json order with extensionless routes', () => {
    const services = getAllServices(content);
    expect(services.map((s) => s.slug)).toEqual(EXPECTED_SLUGS);
    expect(services.every((s) => s.href === `/services/${s.slug}` && s.scope.length === 4)).toBe(true);
  });

  it('looks services up by slug; unknown slugs return undefined (→ 404 in M5)', () => {
    expect(getServiceBySlug(content, 'auditing')?.title).toBe('Auditing');
    expect(getServiceBySlug(content, 'does-not-exist')).toBeUndefined();
  });

  it('keeps the scope disclaimers', () => {
    expect(getServiceBySlug(content, 'auditing')?.scopeNote).toMatch(/confirmed scope/);
    expect(getServiceBySlug(content, 'investment-analysis')?.scopeNote).toMatch(/does not guarantee returns/);
  });

  it('related services: same category first, then rotated category leaders, max 3, never itself', () => {
    for (const slug of EXPECTED_SLUGS) {
      const rel = getRelatedServices(content, slug);
      expect(rel).toHaveLength(3);
      expect(rel.map((r) => r.slug)).not.toContain(slug);
    }
    expect(getRelatedServices(content, 'business-consulting').slice(0, 2).map((r) => r.slug)).toEqual(['investment-analysis', 'financial-restructuring']);
    expect(getRelatedServices(content, 'nope')).toEqual([]);
  });

  it('industries resolve their related services', () => {
    const ind = getIndustries(content);
    expect(ind).toHaveLength(6);
    expect(ind.every((i) => i.relatedServices.length === 3 && i.relatedServices.every((r) => r.href.startsWith('/services/')))).toBe(true);
  });

  it('FAQ answers have contact placeholders filled in', () => {
    const answers = getFAQs(content).map((f) => f.answer).join(' ');
    expect(answers).not.toContain('{{');
    expect(answers).toContain(config.contact.telephone.display);
    expect(() => interpolate('{{ contact.nope }}', config, 'x')).toThrow(/unknown placeholder/);
  });

  it('navigation uses routes; the services dropdown lists the 6 categories', () => {
    const nav = getNavigation(content);
    expect(nav.main.map((n) => n.href)).toEqual(['/', '/about', '/services', '/industries', '/knowledge-centre', '/contact']);
    expect(nav.main.find((n) => n.id === 'services')?.children).toHaveLength(6);
    expect(nav.cta.href).toBe('/consultation');
    expect(nav.legalLinks.map((l) => l.href)).toEqual(['/privacy-policy', '/terms']);
  });

  it('slot photographs resolve, absent ones are null', () => {
    expect(getSlotPhoto(content, 'hero')?.mobile).not.toBeNull();
    const without = structuredClone(config) as SdmcConfig;
    delete without.photography;
    expect(getSlotPhoto(buildContent(without, staging), 'hero')).toBeNull();
  });
});

describe('publication rules', () => {
  it('no articles are published today (empty state)', () => {
    expect(getPublishedArticles(content)).toEqual([]);
    expect(getArticleBySlug(content, 'anything')).toBeUndefined();
  });

  it('fixtures appear only when requested in staging, newest first, flagged as fixtures', () => {
    const fixtures = readFixtureArticles(undefined, config.articles.categories);
    const withFx = buildContent(config, stagingWithFixtures, fixtures);
    const list = getPublishedArticles(withFx);
    expect(list.length).toBe(fixtures.length);
    expect(list.every((a) => a.isFixture && a.href.startsWith('/articles/'))).toBe(true);
    expect([...list.map((a) => a.date)]).toEqual([...list.map((a) => a.date)].sort().reverse());
    expect(getArticleBySlug(withFx, list[0]?.slug ?? '')?.dateDisplay).toMatch(/^\d{1,2} [A-Z][a-z]+ \d{4}$/);
  });

  it('production refuses fixture articles', () => {
    const fixtures = readFixtureArticles(undefined, config.articles.categories);
    expect(() => buildContent(config, production, fixtures)).toThrow(/never be loaded in production/);
  });

  it('legal drafts: built in staging only; footer links follow legalPagesApproved (current behaviour)', () => {
    expect(getLegalPublication(content)).toEqual({ pagesPublished: true, footerLinksVisible: false });
    expect(getLegalPublication(buildContent(config, production))).toEqual({ pagesPublished: false, footerLinksVisible: false });
  });
});
