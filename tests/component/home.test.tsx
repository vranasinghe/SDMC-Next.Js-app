import { render } from '@testing-library/react';
import { renderServer } from './server';
import { describe, expect, it } from 'vitest';
import { getStaticContent } from '@/config';
import { HomePage } from '@/modules/home';

const { container } = { container: document.createElement('div') };
function renderHome() {
  return render(<HomePage content={getStaticContent()} />).container;
}

describe('HomePage (M4)', () => {
  it('renders the 13 logical sections in the original order (FAQ and form share one container)', () => {
    const root = renderHome();
    const sections = [...root.children].map((el) => el.getAttribute('aria-labelledby') ?? el.getAttribute('aria-label'));
    expect(sections).toEqual([
      'hero-title', // 01
      'Core expertise', // 02
      'about-title', // 03
      'services-title', // 04
      'why-title', // 05
      'principles-title', // 06
      'industries-title', // 07
      'process-title', // 08
      'team-title', // 09
      'Frequently asked questions and consultation request', // 10 + 11
      'knowledge-title', // 12
      'cta-title', // 13
    ]);
    const shared = root.querySelector('section.faq-area')!;
    expect(shared.querySelector('#faq-title')).not.toBeNull();
    expect(shared.querySelector('#form-title')).not.toBeNull();
    expect(container).toBeDefined();
  });

  it('has exactly one H1 (the hero) and no fabricated testimonials or ratings', () => {
    const root = renderHome();
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent).toBe('Expert Guidance.Stronger Businesses.');
    expect(root.textContent).not.toMatch(/★|rating|testimonial from/i);
  });

  it('renders responsive photography and prioritizes only the hero', () => {
    const root = renderHome();
    expect(root.querySelector('.sdmc-hero-photo img')?.getAttribute('fetchpriority')).toBe('high');
    expect(root.querySelectorAll('picture.sdmc-photo').length).toBeGreaterThan(10);
    expect(root.querySelectorAll('img[loading="eager"]')).toHaveLength(1);
  });

  it('shows all 6 categories, 6 industries and every FAQ answer', () => {
    const root = renderHome();
    expect(root.querySelectorAll('.sdmc-service-card')).toHaveLength(6);
    expect(root.querySelectorAll('.sdmc-industry-card')).toHaveLength(6);
    expect(root.querySelectorAll('.sdmc-acc-panel')).toHaveLength(getStaticContent().faqs.length);
  });

  it('consultation form cannot submit anything: no action, disabled submit (no-JS HTML), empty endpoint', () => {
    const root = renderServer(<HomePage content={getStaticContent()} />);
    const form = root.querySelector('form#consultation-form')!;
    expect(form.hasAttribute('action')).toBe(false);
    expect(form.getAttribute('data-endpoint')).toBe('');
    expect(form.hasAttribute('novalidate')).toBe(true);
    expect(root.querySelector('button[type="submit"]')?.hasAttribute('disabled')).toBe(true);
    expect(root.querySelectorAll('#cf-service option')).toHaveLength(1 + 11 + 1);
    expect(root.querySelectorAll('#cf-service optgroup')).toHaveLength(6);
    expect(root.querySelector('option[selected]')).toBeNull();
  });

  it('Knowledge Centre shows the empty state with the planned topics (no demo articles)', () => {
    const root = renderHome();
    expect(root.querySelector('.single-blog-box')).toBeNull();
    expect(root.querySelector('.sdmc-knowledge-empty h3')?.textContent).toBe(getStaticContent().config.articles.emptyState.title);
    expect([...root.querySelectorAll('.sdmc-chips li')].map((li) => li.textContent)).toEqual(getStaticContent().config.articles.categories);
  });
});
