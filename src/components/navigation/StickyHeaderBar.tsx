'use client';

import type { ReactNode } from 'react';
import { useScrollThreshold } from '@/hooks/useScrollThreshold';

/** sdmc.js stickyHeader(): adds .sticky to #sticky-header at scrollY >= 100 (rAF-throttled, checked on load). */
export function StickyHeaderBar({ children }: { children: ReactNode }) {
  const sticky = useScrollThreshold(100, { inclusive: true, raf: true, initial: true });
  return (
    <div id="sticky-header" className={`consen_nav_manu style-two landing${sticky ? ' sticky' : ''}`}>
      {children}
    </div>
  );
}
