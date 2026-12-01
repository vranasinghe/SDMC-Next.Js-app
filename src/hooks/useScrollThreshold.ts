'use client';

import { useEffect, useState } from 'react';

interface Options {
  /** Compare with >= (sticky header) or > (back to top), as in sdmc.js. */
  inclusive: boolean;
  /** Throttle with requestAnimationFrame (stickyHeader) or update on every event (backToTop). */
  raf: boolean;
  /** Evaluate once on mount (stickyHeader calls update() on load; backToTop does not). */
  initial: boolean;
}

/**
 * True while window.scrollY passes `threshold`. Reads the scroll position only inside the
 * effect, so server and client render the same markup (false). The passive listener and any
 * pending animation frame are removed on unmount, so no listener survives a navigation.
 */
export function useScrollThreshold(threshold: number, { inclusive, raf, initial }: Options): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setPassed(inclusive ? window.scrollY >= threshold : window.scrollY > threshold);
    };
    const onScroll = () => {
      if (!raf) update();
      else if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    if (initial) update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [threshold, inclusive, raf, initial]);
  return passed;
}
