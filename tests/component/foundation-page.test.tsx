import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SiteShell } from '@/components/layout/SiteShell';
import { getPage, getStaticContent } from '@/config';
import { HomePage } from '@/modules/home';

// The "/" route composition: the shared shell around the homepage. Since the CMS, the route itself
// reads the published content from the database per request (async Server Component, covered by
// the e2e suite); here the same composition is rendered from the configuration content.
describe('"/" route composition', () => {
  it('renders the shell around the homepage: skip link first, one H1 (the hero), main#main with the page class', () => {
    const c = getStaticContent();
    const page = getPage(c, 'index.html')!;
    const { container } = render(<SiteShell page={page} content={c}><HomePage content={c} /></SiteShell>);
    expect(container.firstElementChild?.matches('a.sdmc-skip-link[href="#main"]')).toBe(true);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('h1')?.id).toBe('hero-title');
    const main = container.querySelector('main#main')!;
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(main.className).toBe('sdmc-home');
    expect(main.querySelector('section.breadcumb-area')).toBeNull();
    expect(container.querySelector('.consen_menu li.is-current a')?.getAttribute('aria-current')).toBe('page');
  });
});
