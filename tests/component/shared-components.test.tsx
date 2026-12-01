import { fireEvent, render } from '@testing-library/react';
import { renderServer } from './server';
import { describe, expect, it } from 'vitest';
import { Photograph } from '@/components/media/Photograph';
import { Breadcrumb } from '@/components/navigation/Breadcrumb';
import { FaqList } from '@/components/sections/FaqList';
import { JsonLd, serializeJsonLd } from '@/components/seo/JsonLd';
import { getStaticContent, getFAQs, getSlotPhoto } from '@/config';

describe('JsonLd', () => {
  it('escapes "<" so content can never close the script element (as build.mjs jsonLd)', () => {
    const payload = { name: '</script><script>alert(1)</script>' };
    expect(serializeJsonLd(payload)).not.toContain('<');
    expect(JSON.parse(serializeJsonLd(payload))).toEqual(payload);
    const { container } = render(<JsonLd data={payload} />);
    expect(container.querySelectorAll('script')).toHaveLength(1);
    expect(container.querySelector('script')?.getAttribute('type')).toBe('application/ld+json');
  });
});

describe('Breadcrumb', () => {
  it('links every item except the last, which is the current page', () => {
    const { container } = render(<Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Our Services', href: '/services' }, { label: 'Auditing', href: null }]} />);
    expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/', '/services']);
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('Auditing');
    expect(container.querySelector('nav')?.getAttribute('aria-label')).toBe('Breadcrumb');
  });
});

describe('Photograph', () => {
  it('renders CMS-selected media and rejects unconfigured static paths', () => {
    const base = getSlotPhoto(getStaticContent(), 'about')!;
    const src = 'media/example/owner-photo.webp';
    const uploaded = { ...base, id: 'media-example', src, sources: [{ path: src, width: 800, height: 600, bytes: 1000 }], mobile: null };
    const { container, rerender } = render(<Photograph photo={uploaded} />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/' + src);
    rerender(<Photograph photo={{ ...base, src: 'assets/images/legacy/unapproved.webp' }} />);
    expect(container.querySelector('img')).toBeNull();
  });
  it('renders approved static sources with reserved dimensions and lazy loading', () => {
    const photo = getSlotPhoto(getStaticContent(), 'about');
    expect(photo).not.toBeNull();
    const { container } = render(<Photograph photo={photo!} />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/' + photo!.src);
    expect(container.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(container.querySelector('img')?.getAttribute('width')).toBe(String(photo!.width));
  });
});

describe('FaqList (server markup)', () => {
  it('first answer expanded, others marked data-collapsed, every answer present without JS', () => {
    const items = getFAQs(getStaticContent());
    const container = renderServer(<FaqList items={items} />);
    const buttons = [...container.querySelectorAll('.sdmc-acc-btn')];
    expect(buttons.map((b) => b.getAttribute('aria-expanded'))).toEqual(items.map((_, i) => (i === 0 ? 'true' : 'false')));
    const panels = [...container.querySelectorAll('.sdmc-acc-panel')];
    expect(panels.map((p) => p.hasAttribute('data-collapsed'))).toEqual(items.map((_, i) => i !== 0));
    expect(panels.every((p) => !p.hasAttribute('hidden') && (p.textContent ?? '').length > 0)).toBe(true);
  });

  it('after hydration: closed panels hidden, one open at a time, clicking the open one closes it (sdmc.js accordions)', () => {
    const items = getFAQs(getStaticContent());
    const { container } = render(<FaqList items={items} />);
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.sdmc-acc-btn')];
    const panels = [...container.querySelectorAll('.sdmc-acc-panel')];
    expect(panels.map((p) => p.hasAttribute('hidden'))).toEqual(items.map((_, i) => i !== 0));
    fireEvent.click(buttons[2]!);
    expect(buttons.map((b) => b.getAttribute('aria-expanded'))).toEqual(items.map((_, i) => (i === 2 ? 'true' : 'false')));
    expect(panels.map((p) => p.hasAttribute('hidden'))).toEqual(items.map((_, i) => i !== 2));
    fireEvent.click(buttons[2]!);
    expect(panels.every((p) => p.hasAttribute('hidden'))).toBe(true);
    // data-collapsed is server markup only and never changes (as in sdmc.js)
    expect(panels.map((p) => p.hasAttribute('data-collapsed'))).toEqual(items.map((_, i) => i !== 0));
  });
});
