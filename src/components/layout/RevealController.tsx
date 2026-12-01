'use client';

import { useEffect } from 'react';

/**
 * sdmc.js reveal() — the accessible replacement for WOW.js — as one effect per page.
 *
 *  • Does nothing under prefers-reduced-motion or without IntersectionObserver.
 *  • Defers only `.wow` blocks that start BELOW the fold at load (nothing visible is hidden), using
 *    the opacity-only `sdmc-reveal-pending` class, so they stay focusable and readable.
 *  • Reveals on intersection (rootMargin 0 0 -8% 0) with `.animated` + data-wow-delay → animationDelay.
 *  • Reveals instantly, without animation, when keyboard focus enters a pending block.
 *
 * Progressive enhancement of server-rendered markup: making every section a Client Component
 * just to observe it would ship far more JavaScript. The effect runs once per page (SiteShell
 * remounts per page) and removes its observer and listener on unmount, so nothing leaks across
 * client-side navigations.
 */
export function RevealController() {
  useEffect(() => {
    const blocks = Array.from(document.querySelectorAll<HTMLElement>('.wow'));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!blocks.length || reduceMotion || !('IntersectionObserver' in window)) return;

    const vh = window.innerHeight || document.documentElement.clientHeight;
    const show = (el: HTMLElement, animate: boolean) => {
      if (!el.classList.contains('sdmc-reveal-pending')) return;
      el.classList.remove('sdmc-reveal-pending');
      if (animate) {
        const delay = el.getAttribute('data-wow-delay');
        if (delay) el.style.animationDelay = delay;
        el.classList.add('animated');
      }
    };
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { show(en.target as HTMLElement, true); io.unobserve(en.target); }
      }
    }, { rootMargin: '0px 0px -8% 0px' });

    for (const el of blocks) {
      if (el.getBoundingClientRect().top < vh) continue; // already on screen: leave untouched
      el.classList.add('sdmc-reveal-pending');
      io.observe(el);
    }
    const onFocusIn = (e: FocusEvent) => {
      const pending = (e.target as Element | null)?.closest?.<HTMLElement>('.sdmc-reveal-pending');
      if (pending) { show(pending, false); io.unobserve(pending); }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => {
      io.disconnect();
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);
  return null;
}
