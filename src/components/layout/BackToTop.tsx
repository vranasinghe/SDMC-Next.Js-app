'use client';

import { useScrollThreshold } from '@/hooks/useScrollThreshold';

/**
 * sdmc.js backToTop(): .is-visible once scrollY > 300 (updated on scroll only, as before);
 * click scrolls to the top (instant under reduced motion, smooth otherwise) and moves focus to
 * #main without scrolling.
 */
export function BackToTop() {
  const visible = useScrollThreshold(300, { inclusive: false, raf: false, initial: false });
  function onClick() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  }
  return (
    <button type="button" className={`sdmc-back-to-top${visible ? ' is-visible' : ''}`} aria-label="Back to top" onClick={onClick}>
      <i className="bi bi-arrow-up" aria-hidden="true"></i>
    </button>
  );
}
