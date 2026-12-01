'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { SdmcConfig } from '@/config';

/** Navigations that finish sooner never show the overlay, so fast pages do not flash. */
export const SHOW_DELAY_MS = 250;
/** Safety net: hide again if a navigation never commits (network error, aborted request). */
export const GIVE_UP_MS = 15_000;

/**
 * Branded page-change loader: the logo inside a spinning ring, "Loading <site name>" and
 * "One moment…", shown over the page while a client-side navigation (next/link) is pending.
 *
 * Deliberately not a `loading.tsx` route file: a Suspense fallback starts the streamed response,
 * which fixes the HTTP status at 200, and unknown or unpublished service/article URLs must keep
 * answering 404 (tests/e2e/journeys.spec.ts). This overlay is client-only and leaves server
 * responses, status codes and the initial HTML untouched.
 *
 * It starts on a click on an internal link to another page (same rules as SiteLink: links with a
 * #fragment and external links are full page loads and are ignored), appears after
 * SHOW_DELAY_MS, and disappears as soon as the pathname changes. A page restored from the
 * back/forward cache resets it as well.
 *
 * The visual overlay is aria-hidden; screen readers get the same message from a polite status
 * region that stays mounted (empty while idle) so the announcement is reliable.
 */
export function NavigationLoader({ siteName, logo }: { siteName: string; logo: SdmcConfig['brand']['logo'] }) {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [shownFor, setShownFor] = useState(pathname);

  // The new route has committed: reset during render (React's documented pattern for state that
  // depends on a changing value), so the overlay never outlives the navigation that raised it.
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setActive(false);
  }

  useEffect(() => {
    let showTimer: number | undefined;
    let giveUpTimer: number | undefined;
    const stop = () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(giveUpTimer);
      setActive(false);
    };
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download')) return;
      if (link.target && link.target !== '_self') return;
      const href = link.getAttribute('href') ?? '';
      if (href.includes('#')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return; // separate area, full page load
      stop();
      showTimer = window.setTimeout(() => setActive(true), SHOW_DELAY_MS);
      giveUpTimer = window.setTimeout(stop, GIVE_UP_MS);
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) stop();
    }
    document.addEventListener('click', onClick);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(giveUpTimer);
      document.removeEventListener('click', onClick);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  const title = `Loading ${siteName}`;
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">{active ? `${title}. One moment…` : ''}</div>
      {active && (
        <div className="sdmc-page-loader" aria-hidden="true" data-testid="page-loader">
          <div className="sdmc-page-loader-ring">
            <svg className="sdmc-page-loader-spinner" viewBox="0 0 120 120" focusable="false">
              <circle className="sdmc-page-loader-track" cx="60" cy="60" r="56" />
              <circle className="sdmc-page-loader-arc" cx="60" cy="60" r="56" />
            </svg>
            <img className="sdmc-page-loader-logo" src="/brand/sdmc-logo.png" alt="" width={logo.width} height={logo.height} />
          </div>
          <p className="sdmc-page-loader-title">{title}</p>
          <p className="sdmc-page-loader-text">One moment…</p>
        </div>
      )}
    </>
  );
}
