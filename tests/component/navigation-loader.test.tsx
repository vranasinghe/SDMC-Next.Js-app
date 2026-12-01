import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GIVE_UP_MS, NavigationLoader, SHOW_DELAY_MS } from '@/components/layout/NavigationLoader';

const nav = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

const logo = { src: '', light: '', icon: '', favicon: '', appleTouchIcon: '', width: 188, height: 150, alt: 'S&D Management Consultants', isPlaceholder: false } as Parameters<typeof NavigationLoader>[0]['logo'];

// next/link prevents the browser navigation and routes on the client; the test links do the same,
// so jsdom never tries to load a page.
function Page({ links }: { links: Array<{ href: string; target?: string }> }) {
  return (
    <>
      {links.map((l) => (
        <a key={l.href + (l.target ?? '')} href={l.href} target={l.target} onClick={(e) => e.preventDefault()}>{l.href}</a>
      ))}
      <NavigationLoader siteName="S&D Management Consultants" logo={logo} />
    </>
  );
}

const overlay = () => document.querySelector('[data-testid="page-loader"]');
const status = () => document.querySelector('[role="status"]')?.textContent;

describe('NavigationLoader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    nav.pathname = '/';
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => vi.useRealTimers());

  it('renders nothing visible while idle', () => {
    render(<Page links={[{ href: '/services' }]} />);
    expect(overlay()).toBeNull();
    expect(status()).toBe('');
  });

  it('shows the branded overlay after the delay for an internal page link', () => {
    const { getByText } = render(<Page links={[{ href: '/services' }]} />);
    fireEvent.click(getByText('/services'));
    act(() => vi.advanceTimersByTime(SHOW_DELAY_MS - 1));
    expect(overlay()).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(overlay()?.textContent).toContain('Loading S&D Management Consultants');
    expect(overlay()?.textContent).toContain('One moment…');
    expect(overlay()?.getAttribute('aria-hidden')).toBe('true');
    expect(overlay()?.querySelector('img')?.getAttribute('src')).toBe('/brand/sdmc-logo.png');
    expect(status()).toBe('Loading S&D Management Consultants. One moment…');
  });

  it('hides as soon as the new route commits', () => {
    const { getByText, rerender } = render(<Page links={[{ href: '/about' }]} />);
    fireEvent.click(getByText('/about'));
    act(() => vi.advanceTimersByTime(SHOW_DELAY_MS));
    expect(overlay()).not.toBeNull();
    nav.pathname = '/about';
    rerender(<Page links={[{ href: '/about' }]} />);
    expect(overlay()).toBeNull();
    expect(status()).toBe('');
  });

  it('gives up if a navigation never commits', () => {
    const { getByText } = render(<Page links={[{ href: '/contact' }]} />);
    fireEvent.click(getByText('/contact'));
    act(() => vi.advanceTimersByTime(SHOW_DELAY_MS));
    expect(overlay()).not.toBeNull();
    act(() => vi.advanceTimersByTime(GIVE_UP_MS));
    expect(overlay()).toBeNull();
  });

  it('ignores full page loads, the current page, new tabs and modified clicks', () => {
    const links = [{ href: '/services#tax' }, { href: 'https://example.com/' }, { href: '/' }, { href: '/admin' }, { href: '/industries', target: '_blank' }, { href: 'tel:+94112591559' }];
    const { getByText } = render(<Page links={[...links, { href: '/knowledge-centre' }]} />);
    for (const l of links) fireEvent.click(getByText(l.href));
    fireEvent.click(getByText('/knowledge-centre'), { ctrlKey: true });
    fireEvent.click(getByText('/knowledge-centre'), { button: 1 });
    act(() => vi.advanceTimersByTime(SHOW_DELAY_MS * 4));
    expect(overlay()).toBeNull();
    expect(status()).toBe('');
  });
});
