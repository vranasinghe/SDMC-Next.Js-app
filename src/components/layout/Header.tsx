import { Fragment } from 'react';
import { Logo } from '@/components/layout/Logo';
import { DropdownItem } from '@/components/navigation/DropdownItem';
import { MobileNav } from '@/components/navigation/MobileNav';
import { SiteLink } from '@/components/navigation/SiteLink';
import { StickyHeaderBar } from '@/components/navigation/StickyHeaderBar';
import type { NavItem, SdmcConfig } from '@/config';

interface HeaderProps {
  logo: SdmcConfig['brand']['logo'];
  contact: SdmcConfig['contact'];
  nav: readonly NavItem[];
  cta: { id: string; label: string; href: string };
  /** front-matter `nav` of the current page (null on pages without an active item). */
  activeNav: string | null;
}

/** partials/header.html: desktop floating bar (sticky island) + mobile disclosure header. */
export function Header({ logo, contact, nav, cta, activeNav }: HeaderProps) {
  const ctaActive = activeNav === cta.id;
  return (
    <header className="sdmc-site-header">
      <StickyHeaderBar>
        <div className="container">
          <div className="row header-bg align-items-center">
            <div className="col-lg-3">
              <Logo logo={logo} />
            </div>
            <div className="col-lg-9 d-flex align-items-center justify-content-end">
              <nav className="consen_menu" aria-label="Main">
                <ul className="nav_scroll">
                  {nav.map((item) => {
                    const active = item.id === activeNav;
                    const link = (
                      <SiteLink href={item.href} aria-current={active ? 'page' : undefined}>
                        {item.label}{item.children.length > 0 && <> <i className="bi bi-chevron-down" aria-hidden="true"></i></>}
                      </SiteLink>
                    );
                    // The items are display:inline-block, so the whitespace between the static
                    // site's <li> tags renders as a gap. JSX drops it; this text node restores it
                    // (measured: without it every item shifts by a few pixels).
                    return (
                      <Fragment key={item.id}>
                        {'\n'}
                        {item.children.length === 0 ? (
                          <li className={active ? 'is-current' : undefined}>{link}</li>
                        ) : (
                          <DropdownItem className={active ? 'is-current' : undefined}>
                            {link}
                            <ul className="sub-menu">
                              {item.children.map((c) => <li key={c.href}><SiteLink href={c.href}>{c.label}</SiteLink></li>)}
                            </ul>
                          </DropdownItem>
                        )}
                      </Fragment>
                    );
                  })}
                </ul>
              </nav>
              <div className="header-button sdmc-header-cta">
                <SiteLink href={cta.href} aria-current={ctaActive ? 'page' : undefined}>{cta.label}</SiteLink>
              </div>
            </div>
          </div>
        </div>
      </StickyHeaderBar>

      <MobileNav
        logo={<Logo logo={logo} />}
        items={nav.map((i) => ({ id: i.id, label: i.label, href: i.href, active: i.id === activeNav, children: i.children }))}
        cta={{ label: cta.label, href: cta.href, active: ctaActive }}
        phones={[
          { icon: 'bi-telephone', href: contact.telephone.href, display: contact.telephone.display },
          { icon: 'bi-phone', href: contact.mobile.href, display: contact.mobile.display },
          { icon: 'bi-envelope', href: contact.email.href, display: contact.email.display },
        ]}
      />
    </header>
  );
}
