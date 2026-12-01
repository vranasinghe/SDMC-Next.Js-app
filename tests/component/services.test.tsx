import { render } from '@testing-library/react';
import { renderServer } from './server';
import { describe, expect, it } from 'vitest';
import { getAllServices, getContact, getStaticContent, getRelatedServices, getServiceCategories } from '@/config';
import { ServiceDetail, ServicesCatalogue } from '@/modules/services';

const c = getStaticContent();
const categories = getServiceCategories(c);
const services = getAllServices(c);

function renderDetail(slug: string) {
  const service = services.find((s) => s.slug === slug)!;
  const category = categories.find((x) => x.id === service.categoryId)!;
  return render(
    <ServiceDetail service={service} category={category} categories={categories} services={services} related={getRelatedServices(c, slug)}
      process={c.config.home.process} contact={getContact(c)} cta={{ label: 'Book a Consultation', href: '/consultation' }} />,
  ).container;
}

describe('ServicesCatalogue', () => {
  const renderCatalogue = () => render(<ServicesCatalogue intro={c.config.home.services} categories={categories} services={services} ctaHref="/consultation" />).container;

  it('one section per category, in order, with the category id as anchor (hash navigation)', () => {
    const root = renderCatalogue();
    const sections = [...root.querySelectorAll('section.sdmc-service-category')];
    expect(sections.map((s) => s.id)).toEqual(['tax', 'accounting', 'corporate', 'consulting', 'erp', 'training']);
    expect(sections.map((s) => s.getAttribute('data-category'))).toEqual(sections.map((s) => s.id));
    expect(sections[0]?.classList.contains('is-first')).toBe(true);
  });

  it('all 11 services as tiles linking to their route', () => {
    const root = renderCatalogue();
    const links = [...root.querySelectorAll('.sdmc-service-tile a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(services.map((s) => `/services/${s.slug}`));
  });

  it('no-JS HTML: filter hidden with "All services" pressed, every category visible', () => {
    const root = renderServer(<ServicesCatalogue intro={c.config.home.services} categories={categories} services={services} ctaHref="/consultation" />);
    expect([...root.querySelectorAll('section.sdmc-service-category')].some((s) => s.hasAttribute('hidden'))).toBe(false);
    const filter = root.querySelector('[data-sdmc-filter]')!;
    expect(filter.hasAttribute('hidden')).toBe(true);
    expect([...filter.querySelectorAll('button')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', ...categories.map(() => 'false')]);
  });

  it('intro counts services and areas', () => {
    const root = renderCatalogue();
    expect(root.textContent).toContain('We offer 11 services across 6 areas of expertise.');
  });
});

describe('ServiceDetail', () => {
  it('marks only the current service in the sidebar', () => {
    const root = renderDetail('payroll-epf-etf');
    const current = [...root.querySelectorAll('.sdmc-service-menu li.active a')];
    expect(current).toHaveLength(1);
    expect(current[0]?.getAttribute('href')).toBe('/services/payroll-epf-etf');
    expect(current[0]?.getAttribute('aria-current')).toBe('page');
    expect(root.querySelectorAll('.sdmc-service-menu li a')).toHaveLength(11);
  });

  it('keeps the scope disclaimer where configured, and only there', () => {
    expect(renderDetail('auditing').querySelector('.sdmc-service-scope-note')?.textContent).toMatch(/confirmed scope/);
    expect(renderDetail('investment-analysis').querySelector('.sdmc-service-scope-note')?.textContent).toMatch(/does not guarantee returns/);
    expect(renderDetail('tax-advisory').querySelector('.sdmc-service-scope-note')).toBeNull();
  });

  it('2×2 scope, service FAQs with service-scoped ids, 3 related services', () => {
    const root = renderDetail('business-consulting');
    expect(root.querySelectorAll('.sdmc-scope-box')).toHaveLength(4);
    expect([...root.querySelectorAll('.sdmc-acc-btn')].map((b) => b.id)).toEqual(['faq-btn-business-consulting-1', 'faq-btn-business-consulting-2']);
    const related = [...root.querySelectorAll('.sdmc-related .sdmc-card a')].map((a) => a.getAttribute('href'));
    expect(related).toEqual(getRelatedServices(c, 'business-consulting').map((r) => r.href));
    expect(related).toHaveLength(3);
    expect(related).not.toContain('/services/business-consulting');
  });
});
