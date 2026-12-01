import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './admin.css';

// Everything under /admin: the admin stylesheet, never indexed (the proxy also sends
// X-Robots-Tag and Cache-Control: no-store). Authorisation lives in (panel)/layout.tsx and again
// in every Server Action; the sign-in page is the only admin route outside it.
export const metadata: Metadata = {
  title: { template: '%s · SDMC Admin', default: 'SDMC Admin' },
  description: 'SDMC content management',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = { themeColor: '#15346c', colorScheme: 'dark' };

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return children;
}
