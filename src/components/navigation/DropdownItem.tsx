'use client';

import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

/**
 * sdmc.js desktopDropdowns(): opening stays CSS-only (:hover / :focus-within). Escape inside the
 * item focuses its top-level link and hides the submenu until focus leaves the item or the
 * pointer leaves it. Ported 1:1, including the one-shot reset listeners, which are also removed
 * on unmount so nothing leaks across navigations.
 */
export function DropdownItem({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  function onKeyDown(e: KeyboardEvent<HTMLLIElement>) {
    const li = ref.current;
    const sub = li?.querySelector<HTMLElement>('.sub-menu');
    if (e.key !== 'Escape' || !li || !sub) return;
    li.querySelector('a')?.focus();
    sub.style.visibility = 'hidden';
    sub.style.opacity = '0';
    cleanup.current?.();
    const restore = () => { sub.style.visibility = ''; sub.style.opacity = ''; };
    const onFocusOut = () => { if (!li.contains(document.activeElement)) { restore(); li.removeEventListener('focusout', onFocusOut); } };
    const onMouseLeave = () => { restore(); li.removeEventListener('mouseleave', onMouseLeave); };
    li.addEventListener('focusout', onFocusOut);
    li.addEventListener('mouseleave', onMouseLeave);
    cleanup.current = () => { li.removeEventListener('focusout', onFocusOut); li.removeEventListener('mouseleave', onMouseLeave); };
  }

  return (
    <li ref={ref} className={className} onKeyDown={onKeyDown}>
      {children}
    </li>
  );
}
