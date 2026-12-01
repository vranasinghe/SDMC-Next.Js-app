'use client';

import { ExternalLink, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SIDEBAR_COOKIE } from './constants';
import { SYSTEM_NAV, WORKSPACE_NAV, isActive } from './nav';
import type { NavItem } from './nav';
import s from './shell.module.css';

interface Props {
  user: { name: string; email: string };
  initials: string;
  children: ReactNode;
  initialCollapsed: boolean;
  /** Server Action from the route layout (shared components do not import routes). */
  signOutAction: () => Promise<void>;
}

const DRAWER_QUERY = '(max-width: 1023.98px)';

export function ShellFrame({ user, initials, children, initialCollapsed, signOutAction }: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  // The drawer belongs to the page it was opened on: navigating closes it.
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  const closeDrawer = useCallback((restoreFocus = true) => {
    setDrawerPath(null);
    if (restoreFocus) menuButton.current?.focus();
  }, []);

  // Drawer: Escape closes, focus moves inside, and it closes when the viewport grows to desktop.
  useEffect(() => {
    if (!drawerOpen) return;
    sidebar.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer(); };
    const media = window.matchMedia(DRAWER_QUERY);
    const onMedia = () => { if (!media.matches) closeDrawer(false); };
    document.addEventListener('keydown', onKey);
    media.addEventListener('change', onMedia);
    return () => { document.removeEventListener('keydown', onKey); media.removeEventListener('change', onMedia); };
  }, [drawerOpen, closeDrawer]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 'collapsed' : 'expanded'}; Path=/admin; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  };

  const navLink = (item: NavItem) => {
    const active = isActive(item, pathname);
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link href={item.href} className={s.navLink} aria-current={active ? 'page' : undefined} title={collapsed ? item.label : undefined}>
          <Icon className={s.navIcon} aria-hidden="true" strokeWidth={1.75} />
          <span className={s.navLabel}>{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <div className={s.shell} data-collapsed={collapsed ? 'true' : 'false'} data-drawer={drawerOpen ? 'open' : 'closed'}>
      <a className={s.skip} href="#admin-main">Skip to content</a>

      <header className={s.header}>
        <button
          ref={menuButton}
          type="button"
          className={s.menuButton}
          aria-label="Open navigation"
          aria-expanded={drawerOpen}
          aria-controls="admin-sidebar"
          onClick={() => setDrawerPath(pathname)}
        >
          <Menu aria-hidden="true" strokeWidth={1.75} />
        </button>

        <Link href="/admin" className={s.brand}>
          <span className={s.brandMark} aria-hidden="true">SD</span>
          <span className={s.brandText}>
            <span className={s.brandName}>SDMC Admin</span>
            <span className={s.brandSub}>Content Management System</span>
          </span>
        </Link>

        <div className={s.headerActions}>
          {/* Plain <a>: the public site is a different area with its own stylesheet. */}
          <a className={s.viewSite} href="/" target="_blank" rel="noopener">
            <ExternalLink aria-hidden="true" strokeWidth={1.75} />
            <span className={s.viewSiteLabel}>View site</span>
            <span className="a-sr-only"> (opens in a new tab)</span>
          </a>
          <Link href="/admin/account" className={s.profile} aria-label={`My account: ${user.name}`}>
            <span className={s.avatar} aria-hidden="true">{initials}</span>
            <span className={s.profileText}>
              <span className={s.profileName}>{user.name}</span>
              <span className={s.profileEmail}>{user.email}</span>
            </span>
          </Link>
        </div>
      </header>

      <div className={s.backdrop} aria-hidden="true" onClick={() => closeDrawer()} />

      <aside ref={sidebar} id="admin-sidebar" className={s.sidebar} aria-label="Admin navigation">
        <div className={s.drawerTop}>
          <span className={s.drawerTitle}>Menu</span>
          <button type="button" className={s.iconButton} aria-label="Close navigation" onClick={() => closeDrawer()}>
            <X aria-hidden="true" strokeWidth={1.75} />
          </button>
        </div>

        <nav className={s.nav} aria-label="Workspace">
          <p className={s.group} aria-hidden="true">Workspace</p>
          <ul className={s.navList}>{WORKSPACE_NAV.map(navLink)}</ul>
        </nav>

        <nav className={s.nav} aria-label="System">
          <p className={s.group} aria-hidden="true">System</p>
          <ul className={s.navList}>
            {SYSTEM_NAV.map(navLink)}
            <li>
              <form action={signOutAction}>
                <button type="submit" className={s.navLink} title={collapsed ? 'Sign out' : undefined}>
                  <LogOut className={s.navIcon} aria-hidden="true" strokeWidth={1.75} />
                  <span className={s.navLabel}>Sign out</span>
                </button>
              </form>
            </li>
          </ul>
        </nav>

        <button
          type="button"
          className={s.collapse}
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen aria-hidden="true" strokeWidth={1.75} /> : <PanelLeftClose aria-hidden="true" strokeWidth={1.75} />}
          <span className={s.navLabel}>Collapse</span>
        </button>
      </aside>

      <main id="admin-main" className={s.main} tabIndex={-1} inert={drawerOpen || undefined}>
        {children}
      </main>
    </div>
  );
}
