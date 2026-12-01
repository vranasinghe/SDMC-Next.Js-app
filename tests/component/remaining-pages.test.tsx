import { render } from '@testing-library/react';
import { renderServer } from './server';
import { describe, expect, it } from 'vitest';
import { NotFoundContent } from '@/components/sections/NotFoundContent';
import { getAllServices, getConsultants, getContact, getStaticContent, getFAQs, getIndustries, getServiceCategories, getSlotPhoto } from '@/config';
import type { PublishedArticle } from '@/config';
import { AboutPage } from '@/modules/about';
import { ConsultationFormFor, ConsultationPage } from '@/modules/consultation';
import { ContactPage } from '@/modules/contact';
import { IndustriesPage } from '@/modules/industries';
import { ArticleDetail, KnowledgeCentre } from '@/modules/knowledge-centre';
import { LegalDraft } from '@/modules/legal';

const c = getStaticContent();
const contact = getContact(c);
const form = <ConsultationFormFor forms={c.config.forms.consultation} contact={contact} categories={getServiceCategories(c)} services={getAllServices(c)} />;

describe('M6 page modules', () => {
  it('About: mission, vision, 4 approach steps, 6 expertise links, consultant card without photo (no invented facts)', () => {
    const root = render(<AboutPage about={c.config.about} home={c.config.home} categories={getServiceCategories(c)} consultants={getConsultants(c)} photo={getSlotPhoto(c, 'about')} />).container;
    expect([...root.querySelectorAll('.sdmc-mission__card h2')].map((h) => h.textContent)).toEqual(['Our Mission', 'Our Vision']);
    expect(root.querySelectorAll('.sdmc-approach__list > li')).toHaveLength(4);
    expect([...root.querySelectorAll('.sdmc-expertise-list a')].map((a) => a.getAttribute('href'))).toEqual(getServiceCategories(c).map((x) => x.href));
    expect(root.querySelector('.sdmc-consultant')).not.toBeNull();
    expect(root.querySelector('.sdmc-consultant img')).toBeNull();
    expect(root.textContent).not.toMatch(/years of experience|\d+\+ clients|certified/i);
  });

  it('Industries: one row per segment with its id as anchor and 3 related service links', () => {
    const root = render(<IndustriesPage intro={c.config.home.industries} industries={getIndustries(c)} photo={getSlotPhoto(c, 'industries')} />).container;
    const rows = [...root.querySelectorAll('article.sdmc-industry-row')];
    expect(rows.map((r) => r.id)).toEqual(getIndustries(c).map((i) => i.id));
    expect(rows.every((r) => r.querySelectorAll('.sdmc-industry-row__services a').length === 3)).toBe(true);
  });

  it('Contact: address lines, three contact boxes, no map link while the location is unverified, the form', () => {
    const root = render(<ContactPage contact={contact} formIntro={c.config.home.form} consultants={getConsultants(c)} form={form} />).container;
    expect(root.querySelector('address')?.innerHTML).toBe(contact.address.lines.join('<br>'));
    expect(root.querySelectorAll('.sdmc-contact-box')).toHaveLength(4);
    expect(contact.mapLink).toBeNull();
    expect(root.querySelector('a[target="_blank"]')).toBeNull();
    expect(renderServer(<ContactPage contact={contact} formIntro={c.config.home.form} consultants={getConsultants(c)} form={form} />)
      .querySelector('form#consultation-form button[type="submit"]')?.hasAttribute('disabled')).toBe(true);
  });

  it('Consultation: form, 3 next steps, direct contact with the address as plain text, FAQ band', () => {
    const root = render(<ConsultationPage home={c.config.home} contact={contact} faqs={getFAQs(c)} processPhoto={getSlotPhoto(c, 'process')} form={form} />).container;
    expect(root.querySelectorAll('.sdmc-next-steps li')).toHaveLength(3);
    const items = [...root.querySelectorAll('.sdmc-sidebar-contact li')];
    expect(items).toHaveLength(4);
    expect(items[3]?.querySelector('a')).toBeNull();
    expect(items[3]?.textContent?.trim()).toBe(contact.address.singleLine);
    expect(root.querySelectorAll('.sdmc-acc-panel')).toHaveLength(getFAQs(c).length);
  });

  it('Knowledge Centre without articles: empty state, planned topics, "Ask a question"; no search tools', () => {
    const root = render(<KnowledgeCentre heading={c.config.home.knowledge} articles={[]} categories={c.config.articles.categories} emptyState={c.config.articles.emptyState} ctaHref="/consultation" />).container;
    expect(root.querySelector('.sdmc-knowledge-empty h3')?.textContent).toBe(c.config.articles.emptyState.title);
    expect(root.querySelector('[data-sdmc-kc]')).toBeNull();
    expect(root.querySelector('.sdmc-section-actions a')?.getAttribute('href')).toBe('/consultation');
  });

  it('Knowledge Centre with articles: hidden tools, searchable data-text, hidden "no matching" state', () => {
    const article = { slug: 's', title: 'T', category: 'Accounting', excerpt: 'E', date: '2026-10-01', reviewedDate: '2026-11-01', body: [], image: null, references: [],
      href: '/articles/s', dateDisplay: '1 October 2026', reviewedDisplay: '1 November 2026', categorySlug: 'accounting', hasReferences: false, isFixture: true, related: [] } satisfies PublishedArticle;
    const root = renderServer(<KnowledgeCentre heading={c.config.home.knowledge} articles={[article]} categories={c.config.articles.categories} emptyState={c.config.articles.emptyState} ctaHref="/consultation" />);
    expect(root.querySelector('[data-sdmc-kc]')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('[data-kc-item]')?.getAttribute('data-text')).toBe('T E Accounting');
    expect(root.querySelector('[data-kc-empty]')?.hasAttribute('hidden')).toBe(true);
  });

  it('Article: fixture notice only for fixtures; references open in a new tab with a hint; disclaimer always present', () => {
    const base = { slug: 's', title: 'T', category: 'Accounting', excerpt: 'E', date: '2026-10-01', reviewedDate: '2026-11-01', body: [{ type: 'heading' as const, level: 2 as const, text: 'H' }, { type: 'paragraph' as const, text: 'P' }], image: null,
      references: [{ label: 'IRD', url: 'https://www.ird.gov.lk/' }], href: '/articles/s', dateDisplay: '1 October 2026', reviewedDisplay: '1 November 2026',
      categorySlug: 'accounting', hasReferences: true, related: [] };
    const fixture = render(<ArticleDetail article={{ ...base, isFixture: true }} contact={contact} cta={{ label: 'Book', href: '/consultation' }} />).container;
    expect(fixture.textContent).toContain('Test fixture.');
    const ref = fixture.querySelector('.sdmc-references a')!;
    expect([ref.getAttribute('target'), ref.getAttribute('rel')]).toEqual(['_blank', 'noopener']);
    expect(ref.textContent).toContain('(opens in a new tab)');
    expect(fixture.textContent).toContain('general information only');
    const approved = render(<ArticleDetail article={{ ...base, isFixture: false }} contact={contact} cta={{ label: 'Book', href: '/consultation' }} />).container;
    expect(approved.textContent).not.toContain('Test fixture.');
  });

  it('Legal draft: visible "Draft." notice and every section marked "To be completed after review"', () => {
    const root = render(<LegalDraft notice={c.config.legal.notice} sections={c.config.legal.privacy.sections} contact={contact} />).container;
    expect(root.querySelector('.sdmc-notice')?.textContent).toContain('Draft.');
    expect(root.querySelectorAll('.sdmc-legal__tag')).toHaveLength(c.config.legal.privacy.sections.length);
  });

  it('404: one H1 and links home, to services and to contact', () => {
    const root = render(<NotFoundContent />).container;
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect([...root.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/', '/services', '/contact']);
  });
});
