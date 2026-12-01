import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import s from './page.module.css';

export function PageHeader({ title, description, back, actions }: { title: string; description?: ReactNode; back?: { href: string; label: string }; actions?: ReactNode }) {
  return (
    <header className={s.head}>
      <div className={s.headText}>
        {back && (
          <Link href={back.href} className={s.back}>
            <ArrowLeft aria-hidden="true" strokeWidth={1.75} />
            {back.label}
          </Link>
        )}
        <h1 className={s.title}>{title}</h1>
        {description && <p className={s.description}>{description}</p>}
      </div>
      {actions && <div className={s.actions}>{actions}</div>}
    </header>
  );
}

/** Section tabs (e.g. Services | Categories). */
export function Tabs({ items, current, label }: { items: Array<{ href: string; label: string }>; current: string; label: string }) {
  return (
    <nav aria-label={label}>
      <ul className={s.tabs}>
        {items.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className={s.tab} aria-current={t.href === current ? 'page' : undefined}>{t.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
