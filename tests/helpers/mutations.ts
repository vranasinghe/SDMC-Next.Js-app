// One mutation per rule of sdmc/build/build.mjs validateConfig() (part A in src/config/rules.ts).
// Each is applied to a fresh copy of the real config; `expect` is the original error message
// (substring) or `warn` for rules that only warn. Shared by the unit and parity tests.

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- arbitrary JSON mutation

export interface Mutation {
  readonly name: string;
  readonly apply: (c: Raw) => void;
  readonly expect?: string;
  readonly warn?: string;
}

export const ORIGINAL_RULE_MUTATIONS: readonly Mutation[] = [
  { name: 'five categories', apply: (c) => { c.services.categories.pop(); }, expect: 'expected 6 categories, found 5' },
  { name: 'ten services', apply: (c) => { c.services.services.pop(); }, expect: 'expected 11 services, found 10' },
  { name: 'unknown category reference', apply: (c) => { c.services.services[0].categoryId = 'nope'; }, expect: 'tax-advisory has unknown category nope' },
  { name: 'duplicate service slug', apply: (c) => { c.services.services[1].slug = 'tax-advisory'; }, expect: 'duplicate slug tax-advisory' },
  { name: 'bad slug format', apply: (c) => { c.services.services[0].slug = 'Tax_Advisory'; c['service-details'].details.Tax_Advisory = c['service-details'].details['tax-advisory']; delete c['service-details'].details['tax-advisory']; }, expect: 'bad slug Tax_Advisory' },
  { name: 'service without details', apply: (c) => { delete c['service-details'].details.auditing; }, expect: 'no content for auditing' },
  { name: 'empty required detail list', apply: (c) => { c['service-details'].details.auditing.benefits = []; }, expect: 'auditing is missing "benefits"' },
  { name: 'empty SEO title', apply: (c) => { c['service-details'].details.auditing.seoTitle = ''; }, expect: 'auditing is missing "seoTitle"' },
  { name: 'three scope items', apply: (c) => { c['service-details'].details.auditing.scope.pop(); }, expect: 'auditing needs exactly 4 scope items' },
  { name: 'short SEO description', apply: (c) => { c['service-details'].details.auditing.seoDescription = 'Too short description.'; }, warn: 'auditing seoDescription is 22 chars' },
  { name: 'details for unknown slug', apply: (c) => { c['service-details'].details.ghost = c['service-details'].details.auditing; }, expect: 'service-details.json: unknown slug ghost' },
  { name: 'duplicate SEO descriptions', apply: (c) => { const d = c['service-details'].details; d.auditing.seoDescription = d['tax-advisory'].seoDescription; }, expect: 'duplicate SEO descriptions' },
  { name: 'category without services', apply: (c) => { for (const s of c.services.services) if (s.categoryId === 'training') s.categoryId = 'erp'; }, expect: 'category training has no services' },
  { name: 'excluded service present', apply: (c) => { c.services.services[0].title = c.services.excluded[0].title; }, expect: 'is present' },
  { name: 'article missing a field', apply: (c) => { c.articles.articles.push(article({ excerpt: undefined })); }, expect: 'is missing "excerpt"' },
  { name: 'article unknown category', apply: (c) => { c.articles.articles.push(article({ category: 'Astrology' })); }, expect: 'unknown category "Astrology"' },
  { name: 'unapproved article', apply: (c) => { c.articles.articles.push(article({ approved: false })); }, expect: 'is not marked approved:true' },
  { name: 'article non-https reference', apply: (c) => { c.articles.articles.push(article({ references: [{ label: 'x', url: 'http://www.ird.gov.lk/' }] })); }, expect: 'must be an https URL' },
  { name: 'external form endpoint', apply: (c) => { c.forms.consultation.endpoint = 'https://forms.invalid/submit'; }, expect: 'endpoint must be null or an approved same-origin /api/ path' },
  { name: 'empty denied field list', apply: (c) => { c.forms.consultation.deniedFieldNames = []; }, expect: 'deniedFieldNames must be a non-empty list' },
  { name: 'opening hours set', apply: (c) => { c.contact.openingHours = 'Mon–Fri 9–5'; }, warn: 'openingHours is set' },
  { name: 'future e-mail enabled', apply: (c) => { c.contact.futureEmail.enabled = true; }, warn: 'futureEmail is enabled' },
  { name: 'banned demo text', apply: (c) => { c.home.hero.text = 'Lorem ipsum dolor sit amet'; }, expect: 'banned demo/unsafe text matching /lorem ipsum/i' },
  { name: 'banned demo address', apply: (c) => { c.contact.address.short = 'Melborne'; }, expect: 'banned demo/unsafe text matching /melborne/i' },
  { name: 'required file missing', apply: (c) => { delete c.legal; }, expect: 'config/legal.json is missing' },
];

function article(overrides: Record<string, unknown>): Record<string, unknown> {
  const a: Record<string, unknown> = {
    slug: 'test-article', title: 'Test article', category: 'Accounting', excerpt: 'Excerpt text.',
    date: '2026-10-01', reviewedDate: '2026-11-01', approved: true, body: [{ text: 'Body.' }], references: [],
  };
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete a[k];
    else a[k] = v;
  }
  return a;
}
