import { BookOpen, BriefcaseBusiness, CircleQuestionMark, Factory, Images, LayoutDashboard, ScrollText, UserRound, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

// The admin navigation (fixed by the brief). Hiding an item is never an authorisation mechanism:
// every page and Server Action checks the session on the server.

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  /** Also active for sub-routes (/admin/services/…); the dashboard matches exactly. */
  readonly exact?: boolean;
}

export const WORKSPACE_NAV: readonly NavItem[] = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/services', label: 'Services', icon: BriefcaseBusiness },
  { href: '/admin/industries', label: 'Industries', icon: Factory },
  { href: '/admin/consultants', label: 'Consultants', icon: Users },
  { href: '/admin/knowledge-centre', label: 'Knowledge Centre', icon: BookOpen },
  { href: '/admin/faqs', label: 'FAQs', icon: CircleQuestionMark },
  { href: '/admin/media', label: 'Media Library', icon: Images },
];

export const SYSTEM_NAV: readonly NavItem[] = [
  { href: '/admin/activity', label: 'Activity Log', icon: ScrollText },
  { href: '/admin/account', label: 'My Account', icon: UserRound },
];

export function isActive(item: NavItem, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
