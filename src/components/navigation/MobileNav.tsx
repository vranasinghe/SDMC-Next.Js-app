'use client';

import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, ReactNode } from 'react';
import { SiteLink } from '@/components/navigation/SiteLink';

export interface MobileNavItem {
  id: string;
  label: string;
  href: string;
  active: boolean;
  children: ReadonlyArray<{ label: string; href: string }>;
}

interface Props {
  logo: ReactNode;
  items: readonly MobileNavItem[];
  cta: { label: string; href: string; active: boolean };
  phones: ReadonlyArray<{ icon: string; href: string; display: string }>;
}

const DESKTOP = '(min-width: 992px)';

/**
 * The mobile header (< 992px) from partials/header.html with sdmc.js mobileNav():
 * disclosure button[aria-expanded] → panel `hidden`; body.sdmc-menu-open while open; Escape
 * closes and returns focus to the toggle; focus leaving the mobile header closes it; reaching
 * the desktop breakpoint closes it; sub-menus are nested disclosures.
 * Server HTML is the closed state (panel hidden), identical to the static site without JS.
 */
export function MobileNav({ logo, items, cta, phones }: Props) {
  const [open, setOpen] = useState(false);
  const [subOpen, setSubOpen] = useState<Record<string, boolean>>({});
  const toggleRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.classList.toggle('sdmc-menu-open', open);
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); toggleRef.current?.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    const onChange = (ev: MediaQueryListEvent) => { if (ev.matches) setOpen(false); };
    mq.addEventListener('change', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
      document.body.classList.remove('sdmc-menu-open');
    };
  }, []);

  // WCAG 2.4.11: keyboard focus never lands on content hidden behind the open panel.
  function onBlur(e: FocusEvent<HTMLDivElement>) {
    const next = e.relatedTarget as Node | null;
    if (open && next && !headerRef.current?.contains(next)) setOpen(false);
  }

  return (
    <div className="sdmc-mobile-header" ref={headerRef} onBlur={onBlur}>
      <div className="container">
        <div className="sdmc-mobile-bar">
          {logo}
          <button ref={toggleRef} type="button" className="sdmc-menu-toggle" aria-expanded={open ? 'true' : 'false'} aria-controls="sdmc-mobile-panel" onClick={() => setOpen((o) => !o)}>
            <i className="bi bi-list" aria-hidden="true"></i><i className="bi bi-x-lg" aria-hidden="true"></i>
            <span className="sdmc-visually-hidden">Menu</span>
          </button>
        </div>
      </div>
      <div className="sdmc-mobile-panel" id="sdmc-mobile-panel" hidden={!open}>
        <div className="container">
          <nav aria-label="Main (mobile)">
            <ul className="sdmc-mobile-nav">
              {items.map((item) =>
                item.children.length > 0 ? (
                  <li key={item.id} className="sdmc-has-sub">
                    <SiteLink href={item.href} aria-current={item.active ? 'page' : undefined}>{item.label}</SiteLink>
                    <button type="button" className="sdmc-subnav-toggle" aria-expanded={subOpen[item.id] ? 'true' : 'false'} aria-controls={`sdmc-subnav-${item.id}`}
                      onClick={() => setSubOpen((s) => ({ ...s, [item.id]: !s[item.id] }))}>
                      <i className="bi bi-chevron-down" aria-hidden="true"></i><span className="sdmc-visually-hidden">{`Show ${item.label} submenu`}</span>
                    </button>
                    <ul className="sdmc-mobile-subnav" id={`sdmc-subnav-${item.id}`} hidden={!subOpen[item.id]}>
                      {item.children.map((c) => <li key={c.href}><SiteLink href={c.href}>{c.label}</SiteLink></li>)}
                    </ul>
                  </li>
                ) : (
                  <li key={item.id}><SiteLink href={item.href} aria-current={item.active ? 'page' : undefined}>{item.label}</SiteLink></li>
                ),
              )}
            </ul>
            <SiteLink className="sdmc-btn" href={cta.href} aria-current={cta.active ? 'page' : undefined}>{cta.label}</SiteLink>
            <ul className="sdmc-mobile-contact">
              {phones.map((p) => <li key={p.href}><i className={`bi ${p.icon}`} aria-hidden="true"></i><a href={p.href}>{p.display}</a></li>)}
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
}
