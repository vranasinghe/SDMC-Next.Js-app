import { describe, expect, it } from 'vitest';
import { readFixtureArticles } from '../../src/config/load.ts';
import { rawConfig, validate } from '../helpers/config.ts';
import { ORIGINAL_RULE_MUTATIONS } from '../helpers/mutations.ts';

describe('content validation', () => {
  it('accepts the real configuration with no warnings', () => {
    expect(validate(rawConfig())).toEqual({ errors: [], warnings: [] });
  });

  describe('every original build rule fails (or warns) with its original message', () => {
    for (const m of ORIGINAL_RULE_MUTATIONS) {
      it(m.name, () => {
        const raw = rawConfig();
        m.apply(raw);
        const r = validate(raw);
        if (m.expect) expect(r.errors.join('\n')).toContain(m.expect);
        else {
          expect(r.errors).toEqual([]);
          expect(r.warnings.join('\n')).toContain(m.warn);
        }
      });
    }
  });

  describe('schema: types and unknown keys are reported, never silently dropped', () => {
    it.each<[string, (c: Record<string, any>) => void, string]>([ // eslint-disable-line @typescript-eslint/no-explicit-any
      ['invalid colour', (c) => { c.brand.colors.navy = 'blue'; }, 'config/brand.json: colors.navy: must be a #RRGGBB colour'],
      ['misspelt key', (c) => { c.site.legalPagesAproved = true; }, 'config/site.json: Unrecognized key: "legalPagesAproved"'],
      ['wrong type', (c) => { c.services.categories[0].order = '1'; }, 'config/services.json: categories.0.order: Invalid input: expected number'],
      ['bad icon class', (c) => { c.industries.industries[0].icon = 'fa-user'; }, 'must be a Bootstrap Icons class'],
      ['non-https domain', (c) => { c.site.domain = 'http://sdmc.lk'; }, 'config/site.json: domain: must be an https origin'],
      ['unknown config file', (c) => { c.extra = {}; }, 'config/extra.json is not a known configuration file'],
      ['bad photo focal point', (c) => { c.photography.assets['banner-about'].focal = 'center'; }, 'focal: must be "<x>% <y>%"'],
    ])('%s', (_, apply, message) => {
      const raw = rawConfig();
      apply(raw);
      expect(validate(raw).errors.join('\n')).toContain(message);
    });
  });

  describe('cross-references the static build only caught while rendering (or not at all)', () => {
    it.each<[string, (c: Record<string, any>) => void, string]>([ // eslint-disable-line @typescript-eslint/no-explicit-any
      ['industry → unknown service', (c) => { c.industries.industries[0].serviceSlugs[0] = 'ghost'; }, 'industries.json: unknown service "ghost" for individuals'],
      ['navigation → missing page', (c) => { c.navigation.main[1].href = 'team.html'; }, 'navigation.json.main[1]: link "team.html" points to a page the site does not generate'],
      ['navigation → unknown service category', (c) => { c.navigation.footerQuickLinks[2].href = 'services.html#nope'; }, 'names an unknown service category'],
      ['home CTA → unknown service page', (c) => { c.home.about.cta.href = 'services/ghost.html'; }, 'home.json.about.cta: link "services/ghost.html"'],
      ['expertise card → unknown photo', (c) => { c.home.expertise[0].photoId = 'nope'; }, 'home.json: expertise[0].photoId "nope" is not in photography.json'],
      ['photo key ≠ id', (c) => { c.photography.assets['banner-about'].id = 'banner-other'; }, 'asset key "banner-about" does not match its id "banner-other"'],
      ['duplicate FAQ id', (c) => { c.faqs.faqs[1].id = c.faqs.faqs[0].id; }, 'faqs.json: duplicate id(s)'],
      ['duplicate article slug', (c) => {
        const a = { slug: 'same', title: 'T', category: 'Accounting', excerpt: 'E', date: '2026-10-01', reviewedDate: '2026-11-01', approved: true, body: [{ text: 'B' }] };
        c.articles.articles.push(a, { ...a });
      }, 'articles.json: duplicate slug same'],
    ])('%s', (_, apply, message) => {
      const raw = rawConfig();
      apply(raw);
      expect(validate(raw).errors.join('\n')).toContain(message);
    });

    it('a missing implicit photograph only warns (the page falls back to its placeholder)', () => {
      const raw = rawConfig();
      delete raw.photography.assets['banner-contact'];
      const r = validate(raw);
      expect(r.errors).toEqual([]);
      expect(r.warnings.join('\n')).toContain('no photograph "banner-contact"');
    });
  });

  it('reports every error at once, not only the first', () => {
    const raw = rawConfig();
    raw.services.categories.pop();
    raw.forms.consultation.deniedFieldNames = [];
    raw.home.hero.text = 'lorem ipsum';
    expect(validate(raw).errors.length).toBeGreaterThanOrEqual(3);
  });

  it('test fixture articles pass the same article rules', () => {
    const fixtures = readFixtureArticles(undefined, rawConfig().articles.categories);
    expect(fixtures.length).toBeGreaterThan(0);
    expect(fixtures.every((a) => a.approved === true)).toBe(true);
  });
});
