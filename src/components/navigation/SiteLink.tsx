import Link from 'next/link';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { isExternalHref } from '@/lib/routing/legacy';

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; children: ReactNode };

/**
 * Internal links use next/link (client-side navigation); tel:, mailto: and external links stay
 * plain <a>. Both render the same <a href> markup as the static site.
 *
 * Links with a #fragment (e.g. /services#tax from the navigation dropdown, footer, breadcrumbs)
 * are plain <a> as well (M7_REPORT E1): Next.js client navigation changes the hash with
 * history.pushState, which fires no `hashchange` event, so the services category filter could not
 * react when the link is used on the services page itself. Native links keep the static site's
 * behaviour exactly (same page: hashchange → filter; other page: normal load → pre-selection).
 *
 * prefetch is off: the static site makes no background requests. Revisited in M8.
 */
export function SiteLink({ href, children, ...rest }: Props) {
  if (isExternalHref(href) || href.includes('#')) return <a href={href} {...rest}>{children}</a>;
  return <Link href={href} prefetch={false} {...rest}>{children}</Link>;
}
